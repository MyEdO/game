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
- Le verbe `creerLaCompagnie` reste au lieu du groupe ; une compagnie se pose ailleurs par l'op. Un projet déclare
  ses compagnies de départ dans son paquet, au lieu qui les porte (§ 3.12).

### 3.3 La configuration du jeu

`JeuOuvert.reglageDuTour: ReglageDuTour | null` (clé distincte de l'état du tour, `EtatDeJeu.reglageDuTour`), posé par l'hôte à chaque ouverture comme `profilsDeCompagnie`, local
au client (`LOCALES_AU_CLIENT`). `ReglageDuTour = { duree: number /* minutes */; rencontre: string }` : la durée d'un
tour, et l'id de la rencontre, à ancre `adversaire`, que porte la scène de chaque lieu (`MapPlace.scene`). Le verdict
d'ouverture refuse une durée non entière ou nulle, et un lieu de la carte dont la scène manque ou ne porte pas cette
rencontre. Le noyau ne porte aucune valeur du projet : durée, rencontre, compagnies, factions et profils sont à lui.

### 3.4 Qui tient une compagnie

Une compagnie pilotée (`Compagnie.pilotage`) est tenue par l'IA : un siège qui joue `ordonner` sur elle est refusé par
la couture existante (`compagnieTenueDeLIntention`, `src/noyau/netOwnership.ts:850`), la route d'`ordonner` nommant
la compagnie en sujet. Toute autre compagnie est tenue par un siège, `siegeDeLaCompagnie` (`src/noyau/sieges.ts:176`) :
celui de son participant (`Compagnie.participant`, `attribuerLaCompagnie`, verbe `affecterLaCompagnieAuSiege`), sinon
le siège du monde (`worldSeat`). La compagnie du groupe n'est jamais attribuée : elle est au siège du monde. `ordonner`
est un verbe de classe `invité`, dont la route (`src/noyau/netOwnership.ts:752`) n'admet que ce siège. Le tour ne se
résout pas tant qu'un siège autre que celui du monde doit l'ordre d'une compagnie qu'il tient (`siegesEnAttente`,
`src/noyau/tourDeCampagne.ts:293`). MyEdO/game#5221

**Garde du lot** : `resoudreLeTour` est refusé tant que la compagnie du groupe est sur la carte avec un membre vivant :
son groupe engagé vit dans `party` (`etat.ts:509-527`), et sa rencontre est le lot B. Le seul jeu à tour aujourd'hui,
Chroniques, n'a pas de groupe.

### 3.5 Les ordres (phase 1)

- `OrdreDeCampagne = { verbe: 'tenir' } | { verbe: 'deplacer'; route: Id; vers: RefDeLieu }`.
- Verbe `ordonner(compagnie, ordre)`, classe `invité`, au siège qui tient la compagnie (§ 3.4). Ordres possibles
  (`ordresPossibles`) : `tenir`, et `deplacer` par chaque route du lieu ouverte au mode `pied` (`routesFrom`). Refusé :
  aucun tour déclaré, compagnie en route (son trajet la mène), sans membre vivant, hors carte, ou tour révélé. Un ordre
  se change jusqu'à la révélation. Amendé le 2026-12-06 par le § 3.18 : l'ordre porte son mode, et l'offre compte un
  ordre par route et par mode que le verdict du trajet admet.
- **Le voyage du groupe** (`partirEnVoyage`) est refusé dans une partie à tour : se déplacer est un ordre du tour
  (D1 de #5325). Un seul trajet de compagnie survit, celui du tour.
- **La marche à pied** est une valeur maison du tour (aucun livre ne décrit ce tour) : une compagnie marche ; les
  barges et diligences ont leurs passages payants, qu'un ordre n'achète pas.

### 3.6 L'IA donne ses ordres (#5695)

À la révélation, avant tout calcul, chaque compagnie pilotée sans ordre donne le sien par `jouerPourLIA` et le verbe
`ordonner`, comme un siège. Le choix suit les buts pesés du profil (`ProfilDeCompagnie.ordres`, déclaré par le
projet : `conquerir`, `defendre`, `chasser`, chacun son poids, et une portée en km) : chaque lieu candidat d'un but vaut
son poids divisé par un plus ses km (Dijkstra sur les routes ouvertes) sur la portée, et la compagnie marche, par la
route du premier pas, vers la meilleure cible, ou y tient ; le but et la cible vont au fait `ordre` (#5956). Sans
`ordres` : tenir. Le choix ne tire aucun dé : il se lit sur l'état, donc la même graine rejoue les mêmes ordres.

- **Le travail (L4, #5906, #6083, valeur maison)** : une compagnie pilotée qui tient dans une agglomération (`taille`),
  dont les bourses des membres vivants ne couvrent pas un jour de leur note au logement du lieu (`sansLeSou`,
  `logementDuLieu` : l'auberge, sinon le gîte et le couvert au coût de la vie), se met au travail à la révélation de ce
  `tenir`, dès la semaine courante (`Compagnie.travail`, `seMettreAuTravail`), et chaque membre vivant à la semaine de
  son entrée (`travail.depuis`, fixe ; une recrue y entre à la semaine de son engagement). Chaque semaine complète au travail,
  chaque membre qui y travaille fait ses Revenus par la porte des jets, crédités à sa bourse (`payerLeTravail`, à
  l'entretien) ; l'entretien ne débite ni nuit ni pitance d'une semaine où le membre travaille. Au travail, elle tient jusqu'au premier jour d'une semaine qui suit au moins une semaine travaillée et payée
  (`retenueAuTravail`), où l'IA lui rend son ordre ;
  sans le sou, une compagnie qui a une cible marche, ses membres insolvables dorment dehors (L2). Tout déplacement
  retire le travail (`avecLaPosition`). Hors d'une agglomération, pas de travail. LDB 08 l.105-112 ; CRB 048 l.143-153

### 3.7 La révélation et la résolution (phase 2)

Verbe `resoudreLeTour()`, classe `monde`. Refusé sans tour déclaré, en combat, sous une fenêtre qui tient la main, tour déjà révélé, et
sous la garde du lot (§ 3.4). Une compagnie non pilotée sans ordre tient. Il joue, dans l'ordre de `compagnies` :

1. Les ordres de l'IA (§ 3.6).
2. Les départs : `deplacer` pose `trajets[c]` (arrivée = `debut` + durée de marche lue sur `devisDeTrajet`, qui
   reçoit l'effectif de marche en paramètre au lieu de lire `s.party`, en mode `pied`, chaque jour comptant 24 h) et
   joue `deplacerCompagnie { compagnie: c, vers: null }`.
3. Le temps avance de `duree` (`avancerLeTemps`). La suite (arrivées et collisions) est une clôture de la table
   `clotures`, `reprendreLeTour` : si l'entretien ouvre une séquence, elle se joue après sa fermeture.
4. Les arrivées, à chaque pas du temps (§ 3.17) : tout trajet dont `arrivee` ≤ `gameTime` joue
   `deplacerCompagnie { compagnie, vers }`, loge sa compagnie à son lieu dès cette minute et s'efface
   (`arriverALaMinute`, #6083).
5. Les collisions, lieu par lieu dans l'ordre de `worldMap.places` : les compagnies présentes en lice
   (`enLice` : un membre debout, `membresDebout`, ni mort ni hors de combat, et pas vaincue à son lieu, #6081) qui en ont une hostile se partagent en deux camps cohérents
   (attitude `hostile` dans un sens ou l'autre, `attitudeEnvers` entre leurs factions ; sans faction : neutre). Au
   premier, la première et chaque suivante hostile à aucune du premier ; au second, chaque suivante hostile à toutes
   celles du premier et à aucune du second. Un second camp non vide fait une `RencontreDuTour` ; une compagnie que ni
   l'un ni l'autre n'admet (la tierce de trois factions mutuellement hostiles) attend une rencontre suivante ; #5210
   fera un camp par faction (courrier « Prérequis partagé » posé sur #5210). Seuls les membres debout entrent au
   plateau.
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
  `changerDeTenant`). Le repli du vaincu, valeur maison du tour, § 3.13 étendu au lieu (#6081) : chaque compagnie du
  camp vaincu qui garde un membre vivant y est vaincue (`Compagnie.vaincue`, retiré à son départ) : hors de lice, elle
  n'y combat plus, n'y menace plus et n'y tient plus le lieu ; dès qu'elle a un membre debout, l'IA lui retire ce
  lieu de ses candidats et la replie vers un refuge de sa faction, sinon vers l'abri le plus proche que ne tient pas
  un hostile, sinon selon ses buts. Un repli, du vaincu comme de la compagnie sous son seuil de repli, n'entre dans
  aucun lieu où se tient, ou vers lequel marche, une compagnie hostile en lice, ni en chemin ni au bout.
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
  qui tient la compagnie (une seule source, `siegeDeLaCompagnie` ; plan du lot B
  `docs/plans/2026-12-06-tour-de-campagne-lot-b.md`), le secret par siège de la projection, la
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

### 3.12 Ce que le monde de Chroniques exige encore du noyau (lot P2, #5585)

Mesure du 2026-12-03 à `7ae6913d2d` : aucun Flow ne se joue à l'ouverture d'une partie neuve (le narratif d'un paquet
n'a pas d'ouverture jouable, `ouvertureSchema`, `src/data/schemas/grammaire/campagne.ts:123-129` ;
`jouerLeFlowDeScene` exige une scène, `src/noyau/partie.ts:357`) ; et une compagnie de l'IA ne bouge jamais sur une
carte sans tenant : son lieu de départ est déjà à conquérir et l'IA y tient (`src/noyau/tourDeCampagne.ts:181`,
`:193-195`), tandis que la prise ne suit qu'une rencontre (§ 3.8).

- **Compagnies de départ** : `MapPlace.compagnies?: { label; profil; faction }[]`, donnée d'auteur du paquet à côté de
  `tenant` (la faction jugée à la frontière du paquet par `ref('faction')`). Une fonction du noyau, exportée à côté de
  `premierTour`, crée chacune par `creerLaCompagnie(label, profil)` puis la pose et la rallie par les ops
  `deplacerCompagnie` et `changerDeFaction` (`jouerLesOpsDuMonde`), dans l'ordre de `worldMap.places` puis de la
  liste. Ses deux appelants sont les deux naissances d'une partie : `ouvrirAuGroupe` d'une partie neuve (aucune
  compagnie remise par l'appelant ; la réouverture d'une save et la partie dérivée en remettent,
  `src/hote/partie.ts:186`, `src/hote/tour.ts:42`) et `chargerLeProjet` après la pose de sa carte
  (`src/noyau/entreeEnScene.ts:110-113`). Verdict d'ouverture : le profil est déclaré par le jeu (`creerLaCompagnie`
  le refuserait en silence). Les ids forgés suivent cet ordre fixe, donc le rejeu forge les mêmes. Chacune naît à son
  effectif : à sa pose, toutes les recrues manquantes de son profil sont engagées dans l'ordre du profil, par la porte du
  pilote (`engagerLEffectifDeDepart`, `piloteDesCompagnies.ts`, #5906) ; le pilote remplace ensuite les pertes, une
  recrue par période.
- **Prise sans combat**, valeur maison du tour (lacune du système, révisable), sœur de la prise après rencontre : à la
  clôture `reprendreLeTour`, après les arrivées et les collisions, chaque lieu (ordre de `worldMap.places`) où ne se
  tiennent que des compagnies en lice d'une seule faction, et que cette faction doit conquérir (le prédicat
  `aConquerir` de l'IA, § 3.6), passe à elle (op `changerDeTenant`, fait `prise` au journal). Écart assumé avec § 3.8
  sous trois factions (un lieu tenu par une faction neutre absente se prend sans combat, pas après une victoire) :
  il se tranche avec les camps par faction de #5210.
- **Le temps ne passe qu'au tour** : sous un tour déclaré, `laisserPasserLeTemps` est refusé comme le voyage
  (`src/noyau/horloge.ts:70-74`, `src/noyau/travelFlow.ts:424`) ; sinon une arrivée échue reste en route et la date
  d'arrivée suivante part d'un `debut` périmé.
- **La page** joue le tour (`jouerLeTourDeCampagne`) à la place de son pas du temps (`laisserPasser` et ses lecteurs
  partent), montre la chronique (les faits du tour rédigés par `src/hote/journal.ts`) et rejoue un combat du tour
  (`hotes/pions/rejeu.ts`, sur les pas et l'issue que l'hôte rend). Son contenu choisit une durée de tour au moins
  égale à la période du pilote et des départs assez proches pour qu'une collision tombe en dix tours.

### 3.13 Les compagnies qui se croisent en chemin (lot P2, #5585)

Demande de l'utilisateur au fil du 2026-12-03 : « si team 1 va de A à B et team 2 va de B a À, en toute logique ils
devraient se rencontrer au milieu ». Mesure à `7ae6913d2d` : une collision ne se lit qu'aux lieux, à la clôture
(`rencontresDuMonde`, `src/noyau/tourDeCampagne.ts`) ; deux compagnies hostiles qui suivent la même route en sens
inverse échangent leurs lieux sans se voir.

- **La marche** : `TrajetDuTour` reçoit sa minute de départ (`depart`), ses heures de marche pour la route entière
  (`heures`) et ses heures de route par jour (`H`), lues au devis du départ (l'effectif, donc la vitesse, peut changer
  en route). La marche suit la loi qui
  calcule l'arrivée (`travelPlanCalc`, `src/engine/travel.ts`) : `H` heures de marche au début de chaque tranche de
  24 h. Heures marchées au bout de τ minutes : `h(τ) = ⌊τ/1440⌋·H + min(τ mod 1440, 60H)/60` ; part de route faite
  depuis `depuis` à la minute `t` : `1 − (h(arrivee − depart) − h(t − depart)) / heures`.
- **Le croisement** : au pas du tour (`reprendreLeTour`, § 3.17), deux trajets de compagnies en lice (`enLice`)
  hostiles (`attitudeEnvers`) sur la même route en sens inverse se croisent à la première minute où leurs deux parts
  font la route entière (`croisementsEntre`). Il compte s'il tombe après la minute d'où les deux trajets restent à
  confronter, au plus à `debut + duree`, et avant chacune des deux arrivées. Le pas s'arrête au plus proche croisement
  strictement après `gameTime`, comme aux fins de tranche et aux arrivées. Chaque trajet porte la minute d'où il reste à
  confronter (`aConfronterDepuis`) : son départ, puis la minute `m` de la dernière rencontre en chemin où il est
  engagé, vainqueur, vaincu ou en impasse. Le même croisement ne se rejoue donc pas (après la retraite, vainqueur et
  vaincu partent du même lieu ; en impasse, ils sont déjà croisés à `m`), et chacun croise encore les autres compagnies
  hostiles du tour. Un croisement qui naît d'une retraite (le vaincu qui rebrousse croise une compagnie hostile qui le
  suivait) se joue à sa minute, dans le même tour. Deux trajets vont en sens inverse quand leurs lieux de départ
  (`depuis.lieu`, l'établissement ignoré) diffèrent. Tout trajet part au seul `debut` d'un tour et s'efface à son
  arrivée (`arriverALaMinute`) : un croisement ne tombe que pendant que les deux marchent.
- **Une rencontre par route et par croisement** : à la minute d'un croisement, les compagnies en marche sur la route
  dont un croisement à confronter avec une compagnie hostile tombe au plus à `gameTime` se partagent en deux camps comme
  à un lieu (§ 3.7, `rencontresDuMonde`), route par route (`rencontresEnChemin`). Trois compagnies dont deux
  croisements tombent à des minutes différentes font deux rencontres successives, la seconde si les trajets la laissent
  à confronter après la première. La rencontre porte la minute de son croisement (`RencontreDuTour.minute`), qui date
  son fait au journal. Sa révélation (`poserLesRencontres`) suspend le pas ; le rendu de la dernière rencontre en
  attente (`rendreLaRencontre`) le reprend, et ce qui la suit (retraite du vaincu, tranches qu'elle fait naître,
  arrivées) se joue au pas, à sa minute, avant toute aube qui suit. Une compagnie qui se bat en chemin arrive à sa
  minute, après la rencontre, que son croisement précède. Un vaincu tout entier hors de combat, hors de lice, ne croise
  personne.
- **La rencontre en chemin** : `RencontreDuTour` dit où elle a lieu, `{ lieu }` ou `{ route }`, l'id de route jugé
  contre `worldMap.routes` au chargement. Elle se joue comme une rencontre de lieu (§ 3.8), dans sa partie dérivée, sur
  le plateau de sa route : `MapRoute.ambush` (scène et rencontre à ancre `adversaire`), obligatoire sur chaque route,
  jugé par `refusDuReglageDuTour` et lu par `plateauDeLaRencontre`, comme une rencontre de lieu lit `MapPlace.scene`
  (MyEdO/game#6082 : le plateau dit l’endroit, rue, route, forêt, fleuve, jamais l’effectif). Graine : `fluxDerive(graine, numero, 'en-chemin', route, minute)` (le lieu
  garde la sienne, qu'un id de route ne peut plus rejoindre ; deux rencontres d'une route dans un tour ont chacune la
  sienne). Les rencontres de route d'une minute se révèlent au pas, dans l'ordre de `worldMap.routes` ; celles de lieu,
  à la clôture (`cloreLeTempsDuTour`) : une révélation ne mêle jamais route et lieu. Le rendu de la dernière reprend le
  pas après une rencontre de route, et clôt le tour après une rencontre de lieu.
- **Après**, valeur maison révisable : aucune prise. Le camp vainqueur poursuit sa marche, son arrivée inchangée. Les
  survivants du camp vaincu rebroussent chemin : chaque trajet vaincu garde `depart` et `heures`, échange `depuis` et
  `vers`, et arrive à la minute où `h` atteint `2w`, `w = h(m − depart)` les heures marchées jusqu'à la minute `m` de
  la rencontre (même formule que l'arrivée d'un départ). Vainqueur et vaincu finissent donc au même lieu, celui d'où
  venait le vaincu : quand ils y sont tous deux, la collision de lieu (§ 3.7) les remet face à face, le vaincu rangé
  dans le même camp que toute compagnie de sa faction ou alliée postée à ce lieu (les compagnies de départ de § 3.12
  comprises), sauf si le vaincu en est reparti : le vainqueur le poursuit, voulu. Sans issue (impasse), chacun poursuit
  sa marche.
- **Journal** : la rencontre et son issue désignent la route (ses deux lieux) au lieu d'un lieu ; la rencontre de route
  porte sa minute, que la phrase date du jour impérial (`jourImperial`).
- **Lecteurs de `{ lieu } | { route }`** (inventaire du juge à `7a1633dd22`) : `src/noyau/tourDeCampagne.ts` (journal
  de la rencontre et de l'issue, `RapportDeRencontre.lieu`, `sceneLabel`, graine, `memeLieu`, prise sautée sur une
  route), `src/hote/tour.ts` (choix de la scène), `src/engine/journal.ts` et `src/hote/journal.ts` (`FaitDuTour`),
  `src/noyau/persistance/save.ts` (jugement de la rencontre en attente, la minute requise sur une route).

### 3.14 Les compagnies sur les fleuves (lot P2, #5585)

Mesure du 2026-12-03 sur `projets/chroniques/chroniques-projet.json` : 44 routes sur 134 n'offrent que
`barge-fluviale` ; le graphe des routes à pied a 26 composantes, la plus grande de 48 lieux sur 97 (Carroburg, Achern,
Midfurt n'ont aucune route à pied). Une compagnie qui ne marche qu'à pied (`routesAPied`, `planDeMarche` en `'pied'`)
laisse la moitié de la carte hors d'atteinte.

- **Le mode d'une route pour une compagnie** : `'pied'` quand la route l'offre, sinon `'barge-fluviale'` quand elle
  l'offre ; une route qui n'offre ni l'un ni l'autre (mer, monture, diligence seule) n'est pas ouverte à la compagnie.
  Les ordres possibles, le refus d'`ordonner`, le plan de marche et le Dijkstra de l'IA lisent le même prédicat ; le
  Dijkstra garde sa distance en km.
- **Le devis** : `devisDeTrajet` au mode retenu, sur les membres debout de la compagnie (`membresDebout`), qui portent
  ceux qui sont hors de combat (valeur maison, #6081), son seul calcul de vitesse et de plan. Une compagnie voyage en passagère
  (vitesse du véhicule, `vitesseSurLaRoute`) : la coque du groupe (`coqueDeDescente`, qui lit `vessel` et le batelier
  du groupe) ne lui sert jamais.
- **Le passage**, valeur d'adaptation maison révisable : aucun tarif n'est prélevé sur une compagnie ; l'achat d'un
  billet et ses classes restent au voyage du groupe. Amendé le 2026-12-06 par le § 3.18 : la gratuité tombe (LDB 51
  l.177-190), et le mode d'une route n'est plus un prédicat de la route seule.
- **La marche du § 3.13** vaut pour la barge : `H` est les heures de route du devis (`DevisDeTrajet.hours`, la cadence
  standard pour un véhicule), portées par le trajet avec ses `heures` ; une rencontre en chemin sur une route fluviale
  se joue sur la même scène de route.

### 3.15 Le temps passe sur les compagnies au monde (lot P2, #5585)

Mesure du 2026-12-03 (dix tours de Chroniques à la graine 1, sonde du lecteur) : un membre d'une compagnie de l'IA ne
regagne jamais une Blessure ni ne perd un État entre deux tours. `reserveSoumiseALEntretien`
(`src/noyau/compagnies.ts:99`) n'en retient que les membres logés (`lieu`, `sejoursPasses`), et rien ne loge une
compagnie de l'IA. Au tour 5, les trois membres de `compagnie-3` entrent Inconscients à Tahme et perdent en un round ;
le même combat se rejoue ensuite à chaque tour.

- **La classe** : un membre vivant d'une compagnie au monde, c'est-à-dire posée (`position`) ou en route (un trajet du
  tour, `position` nulle), celle du groupe comprise. Il est soumis à l'entretien (`reserveSoumiseALEntretien`), logé ou
  non : la source s'étend, et chacun de ses lecteurs le voit, `porteurParId` compris (porteur d'un Test différé ou d'un
  jet). Un membre non logé est à la position de sa compagnie (`MembreDeLaReserve.lieu`, `src/noyau/etat.ts:507`) : il
  n'est jamais écarté de la journée (filtre de `upkeep.ts:384-386`). Seule une compagnie hors carte reste hors de la
  classe, comme aujourd'hui.
- **Les Rounds écoulés hors combat** (`jouerLEntretienDesRoundsEcoules`) jouent, avec le groupe et les fiches gardées,
  toute la réserve soumise à l'entretien : l'Hémorragique, l'agonie et la mort (AA 07 l.5-7 ; LDB 18 l.15, l.34) ne
  sautent plus un réserviste. `porteurDesRounds` le lit par `porteurParId`.
- **Le jour** est celui d'un réserviste (`journeeDuHeros`) : son garde-manger, l'eau du pays, maladies et
  convalescence ; ses Tests différés sont ceux d'un héros de réserve, joués d'office dans l'appel
  (`estMembreHorsGroupe`, `src/noyau/sieges.ts:287`). Le déclencheur `onDayStart` se tire pour toute la réserve du
  jour, donc pour ces membres.
- **Le garde-manger d'une compagnie tenue par l'IA**, règle optionnelle maison `compagnies-vivent-sur-le-pays`
  (`src/data/reglesOptionnelles.json`, `kind: flag`, `default: true`, `maison`, lue par `regle(id, cat)` comme
  `penurie-d-eau`) : le jour d'un membre non logé d'une compagnie au monde que tient l'IA (`compagnieTenante`,
  `src/noyau/compagnies.ts:152`) lui donne un repas (`feedFromMeal`, comme la pitance d'un logement) au lieu de son sac
  (`rationsDuSac`, `upkeep.ts:420`). L'axe est celui de qui ravitaille : la compagnie du groupe est ravitaillée par ses
  joueurs, qui achètent ses rations ; une compagnie de l'IA n'a ni achat de vivres ni cueillette. Le RAW définit la Faim
  (LDB 18 l.336-342) et la cueillette (LDB 09 l.558-560) : la règle tombe avec la logistique des compagnies (#5803).
  Désactivée, la compagnie de l'IA mange son sac.
- **La nuit** : une compagnie au monde dort où elle est ; une compagnie pilotée posée est logée à l'établissement
  d'hébergement de son lieu, sinon, dans une agglomération, au lieu même, où chaque membre paie le jour au coût de la
  vie de son Standing et y mange (`NUIT_AU_TRAIN_DE_VIE`, LDB 57 l.36, #6083), dès sa pose ou la minute de son arrivée,
  et le quitte à son départ (#5906). Chaque aube franchie, un
  membre non logé d'une compagnie au monde, celle du groupe comprise, passe la nuit d'un dormeur (`nuitDuDormeur`, LDB
  18 l.296), sans Exposition : le monde ne porte pas de météo au lieu d'une compagnie. Le membre logé garde la nuit de
  son logement (`couchage`).

### 3.16 Le rejeu et la chronique d'un tour joué par l'hôte (lot P2, #5585)

- **Sans héros au groupe, la vision ne cache rien** : la loi de vision du noyau (`combattantEnVue`,
  `src/noyau/visionDuGroupe.ts`), que lisent la projection, le pont et l'ASCII, montre tous les combattants quand
  `party` est vide (la compagnie du groupe vide et hors carte du § 3.11, donc la partie dérivée d'une rencontre, § 3.8).
  Sans cela, au tour 5, le camp `groupe` entier hors d'action (`visibleFrom`, `src/noyau/visionState.ts:100`) n'a plus
  d'observateur : les pas du rejeu ne montrent plus les adversaires. Un combat ne s'ouvre à `party` vide que sous un camp du
  groupe nommé (`refusDeLancerLeCombat`, `src/noyau/combatEffects.ts:1902`), que seule la partie dérivée nomme
  (`src/hote/tour.ts`) : aucun brouillard existant ne change. Le lot B (#5221), où un siège tient le camp nommé, reprend
  cette loi.
- **La chronique lit les lignes des appels** : `jouerLeTourDeCampagne` rend, avec les rencontres jouées, les lignes de
  journal de chaque appel du monde (`ResultatDeLAppel.journal`), dans l'ordre : l'appel du tour, chaque
  `rendreLaRencontre`, et les gestes attendus que `jouerJusquAuRepos` joue, recueillis par son écoute. Les faits du tour
  (`sorte: 'tour'`) y sont tous, écrits par le monde ; la page les garde. Le journal de l'état, plafonné à 40 lignes
  (`src/noyau/journal.ts:15`) et rempli par les pilotes, n'est pas une source de chronique.

### 3.17 L'allure, la fatigue et le camp des compagnies (#5803)

Arbitrages de Clem du 2026-12-03 au ticket : allure et fatigue de voyage pour les compagnies, « par les fonctions du
groupe ». Mesure du 2026-12-04 (lecteur, à `30ef239def`) : `devisDeMarche` appelle `devisDeTrajet` sans
`OptionsDeDepart`, donc à `base` heures par jour ; aucune marche forcée, aucune Fatigue d'Encombrement, aucune recherche
de nourriture ne touche une compagnie ; une compagnie tenue par l'IA mange par la règle maison
`compagnies-vivent-sur-le-pays` (§ 3.15).

- **L'allure** est le nombre d'heures de route par jour (`OptionsDeDepart.hoursPerDay`, LDB 51 l.195), que `devisDeTrajet`
  borne déjà pour des `Combatant[]` à pied et ignore en barge. L'ordre `deplacer` la porte (`heuresParJour`, absent :
  `base`) ; `devisDeMarche` la passe au devis, `TrajetDuTour.H` la garde. L'offre (`ordresPossibles`) juge la route et
  la laisse absente ; l'égalité d'ordres (`memeOrdre`, lue par `refusDOrdonner`) ne la compare pas ; le refus de l'ordre
  juge un entier dans les bornes du devis (`maxHoursPerDay`). L'IA la lit au profil (`ProfilDeCompagnie.ordres.heuresParJour`, absent : `base`) ; Chroniques la donne à ses
  profils en valeur d'adaptation tracée au ticket. Montures, diligences et allures en selle restent hors de l'offre
  (`modeDeLaCompagnie`), comme l'a dit Clem. Amendé le 2026-12-06 par le § 3.18 : la selle et la diligence entrent
  dans l'offre, et la fatigue de marche se lit au mode du trajet.
- **La fatigue de marche**, à pied seulement (`modeDeLaCompagnie` vaut `'pied'`, comme `plan.mode === 'pied'` du groupe,
  `src/noyau/travelFlow.ts:737`), se juge par tranche de 24 heures du trajet, la loi de `travelPlanCalc` que suivent
  `heuresMarchees` et `minuteDeMarche`, aux deux seuils du groupe (`travelFlow.ts:741-742`) : une tranche dont les heures
  marchées atteignent `base` donne à chaque membre debout, qui marche, la Fatigue d'Encombrement (`applyTravelFatigue`, LDB 61
  l.35-48) ; une tranche qui passe `base` lui fait aussi passer le Test de marche forcée (`forcedMarchTarget`,
  `applyForcedMarch`, LDB 51 l.195). Le Test est une étape `'marche-forcee'` (genre de `NIGHT_TEST_KINDS`, appliqué par
  `bandeDeNuit`, qui résout son porteur par `porteurParId`), jamais `forcedMarchTest`, qui roule hors de la porte.
- **Où et quand la fatigue se juge** : une tranche se juge une fois, sur le trajet tel qu'il est marché. Dans
  `reprendreLeTour`, avant les arrivées, chaque trajet juge ses tranches dont la marche finit dans la fenêtre du tour
  (fin des heures de la tranche, ou arrivée). Les étapes de marche se jouent d'office : leurs porteurs sont des
  réservistes hors du groupe (`estMembreHorsGroupe`, `src/noyau/sieges.ts:287`), jamais surfacés. Le groupe, lui,
  peut l'être pendant un tour quand il est vivant hors de la carte (`refusDeResoudreLeTour` ne refuse qu'un groupe au
  monde) : un Test surfacé que l'avance du temps ouvre suspend le pas, qui reprend par sa continuation. Valeur maison : les tranches se
  comptent par trajet, si bien qu'avec un tour plus court qu'un jour, deux trajets d'une même journée ne cumulent pas
  leurs heures.
- **La fatigue tombe à la fin de la marche, avant la nuit qui la suit** (2026-12-04, grief A1 de la ronde 2 du juge de
  diff ; amende la puce précédente). LDB 61 l.48 : « Des États *Exténué* sont accumulés à la fin d'une journée de
  voyage et peuvent seulement être annulés grâce à un long repos. » Le groupe la prend en fin de journée, avant sa
  halte (`travelFlow.ts:730-749`). Sous un tour qui franchit une aube (Chroniques : 24 heures), juger à la clôture
  plaçait la nuit (`applyRecoveryDay`) avant la fatigue de la veille, qui survivait au long repos.
- **Le pas** : `resoudreLeTour` n'avance plus le temps d'un bloc. Il l'avance jusqu'à la prochaine fin de tranche à pied
  non jugée de la fenêtre, la prochaine arrivée ou le prochain croisement en chemin (§ 3.13), strictement après
  `gameTime` (minute de fin d'une tranche que rend `tranchesFinissantEntre`, `arrivee` d'un trajet, ou minute d'un
  croisement, toutes compagnies confondues ; sans eux, la fin du tour), y juge les tranches, y fait arriver les trajets
  échus, y révèle les rencontres en chemin, et recommence jusqu'à la fin du tour, où vient le reste de la clôture
  (rencontres de lieu, prises, § 3.9). La clôture `reprendreLeTour` devient ce pas : à
  chaque entrée, elle juge, puis avance au pas suivant ou clôt ; une séquence ouverte par l'entretien d'un pas la rend
  comme continuation (`confierLaSuite`), dont la reprise juge à son tour. Une tranche qui finit à la minute d'une aube
  se juge après la nuit de cette aube, nuit qu'elle a marchée.
- **Une tranche se juge une fois, par son rang** : la tranche `k` d'un trajet est son `k`-ième jour de marche depuis
  `depart`. Le trajet porte le nombre de ses tranches jugées (`TrajetDuTour.tranchesJugees`, sauvegardé, requis, posé à 0 au
  départ par `revelerEtPartir`). `tranchesFinissantEntre` rend, par tranche, son rang, ses heures et sa minute de fin
  (`finDeMarche`).
  Juger, c'est juger dans l'ordre chaque tranche de rang au moins ce nombre dont la marche finit dans la fenêtre du
  tour et au plus tard à `gameTime`, puis porter le nombre au rang suivant. Le jugement est donc idempotent à la
  reprise, et la borne basse de la fenêtre écarte les jours d'un trajet antérieurs au tour.
- **Toute tranche se juge à sa fin, sur le trajet tel qu'il est posé au pas** : la rencontre en chemin se joue à la
  minute de son croisement (§ 3.13), si bien que la retraite d'un vaincu, qui garde `depart`, `H` et `tranchesJugees`,
  réécrit son trajet avant que sa tranche chevauchante finisse. Cette tranche se juge à sa fin, au pas repris, sur les
  heures réellement marchées, avant toute aube qui la suit (LDB 61 l.48) ; les suivantes se jugent aux pas des tours
  suivants.
- **La fatigue s'écrit en fait, pas en texte** : `applyTravelFatigue` (`src/engine/travel.ts`) rend les faits d'État
  qu'elle pose (`faitsDesPoses`, `src/engine/conditions.ts`) au lieu d'une phrase composée (`trv.fatigue`), pour le
  groupe (`travelFlow.ts`) comme pour la compagnie ; le stock de `ligneDeTexte` ne grandit pas
  (`src/ligne-de-texte-counter.test.ts`).
- **Le camp** : une compagnie au monde, dont des membres vivants ne sont pas logés, campe à chaque aube franchie. Celui
  de la compagnie du groupe est surfacé (`estMembreHorsGroupe` faux) : `runDailyUpkeep` le remet à `onCamp`, et il
  s'ouvre à ses sièges avec les Tests différés du pas d'horloge ; sa nuit réglée (`restFlow`) le joue elle-même, le
  groupe qui dort dehors et ses réservistes non logés en un seul camp (#5859, ci-dessous). C'est la règle de base de Survie en extérieur à chaque camp (LDB 09
  l.554), et non l'option « Trouver de la nourriture » (l.558-564) que cite le ticket : le rendement est le même, mais
  la compagnie campe chaque nuit, et l'option demande deux heures prises sur la marche. Chaque campeur qui peut tenter
  et que le DR d'un autre n'a pas pourvu fait son propre Test (MyEdO/game#6112) : une étape d'un genre propre au camp,
  dont l'applicateur pourvoit, au succès, son testeur et un campeur non pourvu de plus par DR (une ration chacun), et
  insère, à l'échec, le Test de Résistance Intermédiaire du testeur, sinon l'État Exténué (enjeu `abri-de-fortune`) ;
  puis l'étape du suivant. La chaîne vit dans le `meta` des étapes (`day`, `campeurs`, `pourvus`, `testes`), comme la
  vague d'Exposition. La primitive de distribution (`donnerLesRations`) est extraite du bilan d'Étape (`bilanDeLEtape`,
  `src/noyau/travelPostes.ts`), que les deux appellent. Le camp de l'aube d nourrit le repas
  du minuit d+1 : l'étape se joue d'office dans l'itération de son aube (surface `'I'`, `runCascadeImmediate`), pas après
  la boucle de `runDailyUpkeep`.
- **Les valeurs maison du camp**. Deux que le RAW laisse au MJ (« modifié par la rudesse des conditions », « déterminé
  par le MJ »), dans une règle optionnelle taguée `maison` : sans météo au lieu d'une compagnie, la difficulté est
  Accessible (+20), plus douce que la pluie qu'illustre l'Intermédiaire de LDB 09 l.554 ; l'Échec Stupéfiant n'a pas
  d'autre effet que l'échec. Cinq lacunes du RAW, tranchées au plus juste et révisables (MyEdO/game#6112) : V1, pas de
  Soutien au camp (LDB 12 l.189), chaque campeur ayant déjà son Test ; V2, le campeur pourvu par le DR d'un autre ne
  teste pas ; V3, le surplus de DR au-delà des campeurs non pourvus se perd ; V4, le suivant à tester est le meilleur
  des non pourvus non testés (`partyBest`), et le DR pourvoit d'abord les campeurs qui ne peuvent pas tenter (hors de
  combat), puis les plus faibles valeurs de Survie en extérieur, l'ordre de l'effectif à égalité ;
  V5 (MyEdO/game#7616), sous une tente de la compagnie, qui a de quoi manger est déjà pourvu et ne teste pas : le Test
  procure « de la nourriture et un abri pour la nuit » (LDB 09 l.554), et la nuit du groupe l'épargne déjà sous sa tente.
- **La règle maison `compagnies-vivent-sur-le-pays` tombe** avec son lecteur (`vitSurLePays`) : la compagnie tenue par
  l'IA, comme celle du groupe, vit de son sac et de son camp.
- **Le camp du groupe** (#5859) : la même chaîne, à chaque camp, par beau temps comme sous la pluie, avec ou sans Tente.
  Sa difficulté suit le temps de son lieu (`meteoDuLieu`) : Intermédiaire sous une température difficile (pluie, neige),
  Difficile sous une extrême (pluie diluvienne, blizzard), LDB 09 l.554 ; sans rudesse, la valeur maison. Un « Plein
  air » réussi dispense de l'Exposition (EDOC 08 l.141), pas de la rudesse du Test. Le succès abrite ceux qu'il nourrit :
  à la fin de la chaîne, l'Exposition de la nuit se joue par campeur, abrité (Test du camp ou Tente) ou non
  (`expositionDuCamp`). Le camp vient après la récupération de la nuit, comme pour la réserve : un Exténué du camp manqué
  n'est pas guéri par le sommeil qu'il a gâché. En péril mortel d'Exposition, le camp se joue au coucher (CRB 037 l.57-59)
  et la Résistance de ses échecs attend l'aube. À bord, personne ne campe.
  Une attente de plusieurs jours s'arrête à chaque aube où la compagnie du groupe campe (`prochaineAubeDuCamp`), si bien
  que son camp nourrit le minuit suivant ; elle reprend à la clôture. En route (`travelPlan`), la compagnie du groupe est
  au monde : ses réservistes sans logement campent et dorment à la halte avec le groupe. L'Exposition de la nuit réglée
  ne touche que le groupe engagé, comme à toute aube d'une compagnie : sa Tente et son péril ne se lisent que sur lui
  (`expositionDeLaNuit`, `protegerAuCoucher`). Au cœur 5e, la cueillette et le camp distincts du CRB (CRB 030 l.25, l.31)
  sont à #6362.

### 3.18 Les modes de voyage des compagnies (#5894)

Arbitrage de Clem du 2026-12-03, au ticket #5803 : « Vivement qu ils puissent utiliser aussi des cheveux, des navires
fluviaux et autres. Chaque chose en son temps j imagine ». Design jugé en deux rondes (2026-12-06). Amende les § 3.5,
§ 3.14 et § 3.17.

- **Un seul verdict, celui du groupe** : `refusDuTrajet` (`src/noyau/travelFlow.ts`) juge la selle (`voyage-allures`,
  chaque marcheur monté), le mode que la route dessert (`modeDesservi`, `src/noyau/worldMap.ts`), la mer, la vitesse, le
  tarif et le montant. `refusDeDepart` du groupe le lit, comme l'offre (`modesDeLaCompagnie`), l'ordre (`refusDOrdonner`)
  et la résolution du tour (`refusDeResoudreLeTour`, clé `tour.refus.ordreRefuse`), qui refuse un ordre devenu impayable
  entre l'ordre et le tour.
- **L'ordre et le trajet portent leur mode** (`OrdreDeCampagne.mode`, `TrajetDuTour.mode`) ; la save refuse un mode que
  la route ne dessert pas. Le fait `depart` du journal nomme le mode.
- **Le passage se paie** par `devisDeTrajet` au départ (`revelerEtPartir`) : la classe la moins chère, une place par
  vivant de l'effectif, porté compris (valeur maison du tour) ; la cotisation de la compagnie paie (`payFromGroup`), un
  fait d'argent par porteur débité. Amendé le 2026-12-30 (#6406) : le billet d'auteur et l'issue de son Marchandage sont à
  la compagnie qui part, celle du groupe comprise (`Compagnie.billet`, `prendreLePassage`), et sa suite se parcourt tour
  après tour sans payer. Une compagnie marchande au lieu où elle se tient (`marchanderLeBillet`, EDO 01 l.142) ; l'IA
  prend le billet à son prix, comme elle achète à l'étal.
- **Passage contre travail** (LDB 51 l.172), règle optionnelle maison `passage-contre-travail`, pour le groupe comme pour
  la compagnie : sur un bateau fluvial, le passager qui a augmenté Voile ou Ramer selon la propulsion du bateau
  (`competencesDuPilote`, `aAugmente`) paie la part `passage-contre-travail-part` (défaut 0), les autres le plein tarif.
- **La fatigue de marche** se lit au mode du trajet (`tranchesAJuger`) : à pied seulement, comme le groupe.
- **L'IA** (`modeDeLIA`, ingénierie révisable) prend le mode qui arrive le plus tôt, puis le passage le moins cher, puis
  l'ordre des modes de la route.

## 4. Lots (un chantier, `chantier/5753`)

| Lot | Contenu | Preuve |
|---|---|---|
| T1 | Ops `deplacerCompagnie` et `changerDeFaction` sur toute compagnie ; `fluxDerive` à graine | suite des ops : une compagnie quelconque déplacée et ralliée, une inconnue refusée |
| T2 | État, réglage, premier tour à l'ouverture, `ordonner`, `resoudreLeTour`, `devisDeTrajet` à effectif, départs, arrivées par clôture, collisions, clôture ; voyage refusé sous tour ; save | suite du tour (sans combat) |
| T3 | `lancerLeCombat` à camps ; partie dérivée, entrée par `Partie.entrer`, rapport, `rendreLaRencontre`, prise ; `jouerLeTourDeCampagne` ; malepierre migré | `src/hote/tour.hors-store.test.ts` : trois tours à zéro siège et trois compagnies de l'IA, une collision résolue et rendue, une save prise rencontre en attente rechargée et rejouée à l'identique ; `npm test -- projets/malepierre` |
| T4 (#5695) | `ProfilDeCompagnie.ordres`, ordres de l'IA, refus d'un siège humain ; hôte texte | même suite : trois tours où le siège de l'hôte ordonne une compagnie non pilotée à côté d'une compagnie de l'IA, la même graine rejouant les mêmes ordres ; refus d'un siège sur la compagnie pilotée ; l'hôte texte joue un tour où l'IA ordonne |
| P2 (#5585) | Noyau : compagnies de départ du paquet, prise sans combat (§ 3.12), rencontres en chemin (§ 3.13) ; Chroniques : factions, compagnies de départ, profils, rencontre de chaque scène, page qui joue le tour, chronique | recette : dix tours à la graine 1, identiques au rechargement ; un combat rejoué |

## 5. Pistes écartées

- **Une boucle de monde dans le projet** : verbatims 7 et 15 de #5197.
- **Jouer la rencontre dans la partie du monde** : la scène et le butin du groupe humain en seraient changés (jugement
  v1, point 3) ; D1 de #5325 l'écarte.
- **Jouer chaque compagnie en la rendant compagnie du groupe** (`jouerLaCompagnie`) : refusé hors de l'écran du lieu,
  et refusé pour une compagnie pilotée (`lieuFlow.ts:132-139`) ; un faux joueur.
- **Résoudre les collisions par la Puissance de bataille** (`src/engine/massBattle.ts`) : H4 de l'épique retient le
  combat tactique automatique, rejouable.
- **Attendre #5210** : deux camps couvrent deux factions rivales et leurs alliés ; #5210 ne change que le partage.
- **Une retraite automatique du vaincu d'une rencontre de lieu** : aucun lecteur ne l'exige ; l'ordre du tour suivant
  décide.
- **Le dépassement** (même route, même sens) : la demande ne vise que le sens inverse ; après une rencontre en chemin,
  vainqueur et vaincu marchant dans le même sens à des rythmes jour/nuit décalés, une règle de dépassement les
  recroiserait en revanches fausses.
- **`MapRoute.ambush.scene` comme scène de route** (`src/data/schemas/defs-scenes/worldmap.ts`) : optionnelle, elle
  porte le péril « Attaqués ! » du voyage du groupe et sa propre rencontre ; la scène d'un des deux lieux serait
  arbitraire (quel bout ?).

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

Ronde 1 du § 3.12 (juge neuf, 2026-12-03) : CORRIGER, porteur `MapPlace.compagnies` confirmé ; trois à corriger (couture
du noyau et critère de partie neuve, champ ignoré par `chargerLeProjet`, temps qui passe hors du tour) et trois mineurs
(mesure du figement, verdict de faction en double, prédicat de la prise), tous de forme locale, intégrés sans nouvelle
ronde.

Ronde 1 du § 3.13 (juge neuf, 2026-12-03) : CORRIGER, trois bloquants (marche lue linéaire contre la loi de
`travelPlanCalc`, trajet du vaincu sans départ, deux rencontres d'un tour à même graine), deux à corriger (croisement
sauté perdu, pistes écartées démenties) et trois mineurs (lecteurs de l'union, porteur de la scène de route, ordre des
rencontres), intégrés par la correction que le juge préférait (une rencontre par route et par tour) sans nouvelle
ronde.

Ronde 1 du diff de P2b (juge neuf, 2026-12-03) : CORRIGER. Un trou du § 3.13 (un croisement né d'une retraite était
perdu), corrigé au design par la minute `aConfronterDepuis` de chaque trajet ; deux à corriger (deux compagnies parties
du même lieu, l'une d'un établissement, prises pour un croisement ; le réglage jamais jugé au lancement d'un projet) et
trois mineurs (trajets incohérents admis par la save, affirmations non testées, duplication de `ouDe`).

Ronde 1 des § 3.15 et § 3.16 (juge neuf, 2026-12-03) : CORRIGER. La classe oubliait `porteurParId` (un Test différé
d'un membre non logé perdu en silence) et les compagnies en route (`position` nulle tout le temps du tour) ; les Rounds
écoulés sautaient tout réserviste, logé compris ; l'exemption de vivres, présentée en lacune, contournait la Faim du
RAW sans règle taguée ; « partie sans siège » n'avait aucun prédicat (`net` d'une partie solo identique), d'où
`party` vide dans la loi de vision ; la chronique devait recueillir les gestes attendus. Réécrits ci-dessus.

Ronde 2 des § 3.15 et § 3.16 (juge neuf, 2026-12-03) : CORRIGER, griefs 1a, 1b, 1c, 2, 6, 7 soldés. Le 5 l'était à
moitié : la nuit et les vivres changeaient selon que la compagnie posée était celle du groupe (même membre non logé,
même lieu). Corrigé ci-dessus : la nuit vaut pour toute compagnie au monde, la règle des vivres suit qui ravitaille
(l'IA) ; trois mineurs intégrés (Exposition, prédicat `party` vide, canal de la règle). Ticket de la logistique : #5803.

Ronde 1 du § 3.17 (juge neuf, 2026-12-04) : CORRIGER. La Fatigue d'Encombrement prenait le seuil du Test (une
compagnie surchargée à l'allure de base n'en recevait jamais) ; la difficulté du camp sans météo et son Échec
Stupéfiant n'étaient pas arbitrés ; le plafond d'une ration par membre du bilan d'Étape affamait une compagnie un jour
sur deux sur un appel de plusieurs aubes ; l'invariant de fatigue jugeait le vaincu sur une marche qu'il n'avait pas
faite ; le camp n'avait ni genre d'étape ni applicateur. Réécrits ci-dessus.

Ronde 2 du § 3.17 (juge neuf, 2026-12-04) : CORRIGER, griefs 1a à 1d, 2 et 4 soldés. `memeOrdre` comparant l'allure
aurait refusé toute marche forcée ; la suspension de la clôture visait un porteur que le moteur ne surface jamais ; le
camp de la compagnie du groupe ne pouvait se jouer dans l'itération de l'aube. Corrigés ci-dessus : l'égalité d'ordres
ignore l'allure, les étapes de fatigue se jouent d'office, la compagnie du groupe ne campe pas (#5859). Un mineur
intégré : les tranches se comptent par trajet sous un tour plus court qu'un jour.

Ronde 1 de « La fatigue tombe à la fin de la marche » (§ 3.17, juge neuf, 2026-12-04, grief A1 du juge de diff) :
CORRIGER. Renvoyer les trajets retenus à `apresLaRencontreEnChemin` laissait le défaut entier pour toute rencontre en
chemin de Chroniques ; relire les rencontres à chaque pas rendait le jugement double ou absent, la vivacité d'une
compagnie changeant dans la fenêtre ; une minute par trajet était ambiguë. Réécrits ci-dessus : toute tranche se juge à
sa fin sans lire les rencontres, par son rang et un compteur porté par le trajet.

Ronde 2 (juge neuf, 2026-12-04) : CORRIGER. Une tranche que seule la retraite d'un vaincu fait naître se juge encore
après une aube tombée avant la clôture ; la cause est la rétroactivité du § 3.13, et la fermer exige de jouer la
rencontre à sa minute : le lot se recadre, ce reste est nommé et porté à #5898. `tranchesFinissantEntre` rendra rang,
heures et minute de fin ; `tranchesJugees` est requis, posé à 0 au départ.
