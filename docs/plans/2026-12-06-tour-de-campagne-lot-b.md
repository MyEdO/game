# Lot B du tour de campagne : les compagnies tenues par un siège humain

Ticket: #5221

Design jugé (deux rondes, 2026-12-06), mesuré à `eb7d4cbbec`. Plan daté : les `fichier:ligne` valent à cette révision.

Ticket : #5221 (lot B). Mesuré à `eb7d4cbbec` (`origin/main`). Évaluation d'ingénierie, révisable : aucun livre autorisé
ne décrit un tour à ordres secrets (relevé RAW de #5212, 2026-11-28) ; ce design ne tranche aucune règle de jeu. Il
prolonge `docs/plans/2026-12-03-tour-de-campagne.md` (lot A, § 3.10) et applique D1 à D4 de #5325. Les restes hors du
lot sont ouverts en tickets #6355 à #6360.

## Inventaire (mesuré, `fichier:ligne`)

| Point du lot B | Existe | Manque | Contredit |
|---|---|---|---|
| Route d'`ordonner` | route du siège du monde : classe `monde` (`src/noyau/classesDesActions.ts:135`), `ROUTE_DU_MONDE` (`src/noyau/netOwnership.ts:481`, `:716`, `:818`) ; refus d'une compagnie de l'IA (`compagnieTenueDeLIntention`, `:842-850`) | une classe `monde` ne peut pas porter de route propre : `buildRoutes` refuse une clé en double (`:462-470`), et toute la classe reçoit `ROUTE_DU_MONDE` (`:818`) | plan du lot A § 3.4 : « suit le repli universel » (faux, c'est la route du monde) |
| Siège d'une compagnie | `net.ownership` par héros, seul écrivain `attribuerLeHeros` (`src/noyau/sieges.ts:138-141`, verbe `src/noyau/reseau.ts:76-79`), domaine `party` (`sieges.ts:113-117`) | aucune attribution par compagnie : un membre de réserve, donc toute recrue, n'a jamais de siège | `siegeDuHeros` rend 0 pour un héros non attribué (`sieges.ts:50-52`), alors que `worldSeat` vaut `gmSeat ?? 0` (`:238-240`) : un membre non attribué n'est pas au siège du monde quand un MJ siège |
| Secret par siège | rien | `ordres` en clair (`src/noyau/tourDeCampagne.ts:83-91`) ; instantané identique pour tous (`src/noyau/coop.ts:35-44`, `src/hote/coop/session.ts:27`, `:54`, `:75`) ; aucune projection des ordres | — |
| Tenue par `kind` | sept sites que v1 listait (`sieges.ts:257`, `:288` ; `netOwnership.ts:242`, `:334`, `:351`, `:384`, `:425`), et neuf autres relevés par le juge : `combatAuto.ts:389`, `combat/triggeredTest.ts:801`, `combatFlow.ts:6425`, `:5748`, `:4601`, `:4616`, `visionState.ts:104`, `instructionDeDestinee.ts:39`, `successionDeDestinee.ts:61` | — | un camp `kind: 'ennemi'` est joué par le `gmSeat` ou l'IA, jamais par le siège de son héros (sonde du juge : `conduitParLeSiegeDuMonde` vrai pour un membre du siège 1 en `kind: 'ennemi'`) |
| Rencontre du groupe | `camps.groupe` de `lancerLeCombat` (`src/noyau/combatSlice.ts:1863-1869`) | partie dérivée : groupe vidé et mis hors carte (`tourDeCampagne.ts:829-830`) ; verdict des membres sur la seule `reserve` (`src/noyau/combatEffects.ts:1931`) ; possessions et rapport sur la seule `reserve` (`tourDeCampagne.ts:825`, `:845`, `:877`, `:970`) ; `engagees` prend `membresDebout`, qui compte `party` pour la compagnie du groupe (`src/hote/tour.ts:43-46`, `src/noyau/compagnies.ts:51-61`) | garde `groupeSurLaCarte` (`tourDeCampagne.ts:290-291`) ; `refusAutreLieu` refuse une compagnie à position nulle face à une posée (`compagnies.ts:83-87`) ; `party` non vide refusé avec `camps.groupe` (`combatEffects.ts:1921`) |
| Départ et arrivée du groupe | l'op `deplacerCompagnie` et son état après (`apresLeDeplacement`, `src/noyau/lieuFlow.ts:68-73`) ferme l'écran du lieu au départ du groupe | l'arrivée n'ouvre pas l'écran du lieu, ni le départ ne remet `enSceneDepuis` (`quitterLeLieu`, `arriverAuLieu` le font à part, `lieuFlow.ts`) | — |
| Échéance | minuterie des ports de la session coop (`src/hote/coop/salon.ts:238-242`) | aucune échéance du tour | — |
| Rattrapage | ordres de l'IA aux seules compagnies pilotées (`tourDeCampagne.ts:632-641`) ; tenue par l'IA lue par `compagnieTenante` (`compagnies.ts:209-213`) | aucune couture qui confie une compagnie de siège à l'IA ; aucun rattrapage à la rencontre | le pilote donne PX, recrues et achats à toute compagnie pilotée (`src/noyau/piloteDesCompagnies.ts:170-184`) |
| Rencontre d'un siège distant | — | la session coop est liée au store du monde (`salon.ts:206-220`) ; la partie dérivée est un autre store (`tour.ts:53-54`) : un invité ne peut pas la jouer | — |
| Passage de main | `net.mySeat`, « le joueur devant l'écran » (`netOwnership.ts:131`) | aucun écrivain d'un réseau `hote` sans room : `salon.ts:244` est le seul, et il pose une room | `refusDeSauvegarde` refuse tout siège autre que 0 (`src/noyau/persistance/save.ts:441-444`), lu par quatre appelants : `src/hote/sauvegardes.ts:147`, `save.ts:450`, `hotes/godot/pont/pont.ts:1223`, `:1440` |
| Partie dérivée et réseau | — | `lireSave` remet `net` à `initialNet` (`save.ts:425`) : la partie dérivée n'a aucun siège | — |
| DoD | suites du lot A (`src/noyau/tour-de-campagne.hors-store.test.ts`, `src/hote/tour.hors-store.test.ts`, `hotes/texte/tour.hors-store.test.ts`) | aucune suite à sièges | le test de la garde du lot A (`tour-de-campagne.hors-store.test.ts:262`) verrouille ce que B3 retire |

Mesure de durée : voir Preuves.

## Invariant

1. **Qui ordonne, qui voit.** Corps de #5221 (2026-11-28) : « chaque siège humain et chaque IA (#5214) donne un ordre
   secret, pris parmi les verbes que le tour offre ». **Question** : quel siège ordonne une compagnie, et qui voit son
   ordre avant la révélation ?
2. **Une seule source du siège d'une compagnie.** `src/noyau/sieges.ts:50-52` : « `return net.ownership[heros.patron ??
   heros.id] ?? 0;` » ; seul écrivain `sieges.ts:140`, sur `party`. **Question** : quel siège tient une compagnie de
   réserve, et ses recrues ?
3. **La tenue ne suit pas le camp.** `sieges.ts:257` : « `return !!c && c.kind === 'ennemi' && s.net.gmSeat != null;` ».
   **Question** : un camp tenu par un siège peut-il être rangé en `kind: 'ennemi'` ?
4. **Le groupe engagé vit dans `party`.** `src/noyau/compagnies.ts:54` : « `return id === s.compagnieDuGroupe ?
   [...s.party, ...reserve] : reserve;` ». **Question** : comment le groupe entre-t-il dans une rencontre du tour, et en
   revient-il ?
5. **Le rattrapage.** #5325, D2.4 (design jugé, 2026-11-29) : « Une bande absente à l'échéance est jouée par l'IA des
   compagnies (#5214), ordres, bataille et après-bataille compris ». Verbatim de l'utilisateur au même ticket, 2026-11-29 :
   « Dans la V2 », d'où le commentaire de #5221 du même jour : « L'échéance, le rattrapage d'une bande absente par l'IA et
   le passage de main au même écran restent donc dans le design de ce ticket ». **Question** : par quelle couture une
   compagnie d'un siège passe-t-elle à l'IA, pour quoi, et jusqu'à quand ?
6. **Une partie ne se rend que hors scène.** #5325, D1, famille « transitoire de scène » : « vide : une partie ne se rend
   que hors scène ». **Question** : le tour se résout-il quand le groupe est en scène ?

## Cas canonique

- **Tenue par l'IA** : `Compagnie.pilotage` (`src/noyau/etat.ts:534`), lu par `compagnieTenante` (`compagnies.ts:209-213`),
  donc par `aiDriven` (`netOwnership.ts:333-336`), `jetSurfaced` (`sieges.ts:286-290`) et le refus de tout geste de siège
  (`netOwnership.ts:842-850`). Le rattrapage est une forme de ce pilotage, pas une seconde tenue.
- **Tenue par un siège** : `NetState` (`etat.ts:463-483`) et ses écrivains purs de `sieges.ts` (`attribuerLeHeros`,
  `poserLeSiegeMJ`, `fermerLeSiege`), branchés en verbes de classe `hôte` par `src/noyau/reseau.ts:60-90` ;
  `siegeDe` (`sieges.ts:263-269`), lu par `seatOwns`, `ownsLocal`, toute route.
- **Route d'un verbe** : `Route` (`netOwnership.ts:444-451`) ; un verbe de classe `invité` porte sa route manuscrite dans
  `ROUTES` (`:728-812`).
- **Rencontre d'une compagnie** : `lancerLeCombat` et ses camps (`combatSlice.ts:1863-1872`), verdict
  `refusDeLancerLeCombat` (`combatEffects.ts:1910-1944`), qui refuse déjà la compagnie du groupe au camp adverse
  (`:1932`) ; partie dérivée et rapport (`tourDeCampagne.ts:818-850`, `:964-985`).
- **Déplacement d'une compagnie** : l'op `deplacerCompagnie` et `apresLeDeplacement` (`lieuFlow.ts:58-79`), seul
  écrivain de la position.

## Choix de G2 : ranger le camp tenu par un siège, laisser le combat entre sièges hors du lot

V1 migrait sept sites ; le juge en compte seize. Classés :

| Site | Classe | Sort en v2 |
|---|---|---|
| `sieges.ts:257` `conduitParLeSiegeDuMonde`, `:288` `jetSurfaced` ; `netOwnership.ts:242` `pilotedByHuman`, `:334` `aiDriven`, `:351` `controlsCombatant`, `:384` `seatInfluences`, `:425` `controlsActive` | tenue | restent : par construction, aucun combattant d'un siège n'est rangé en `kind: 'ennemi'` (ci-dessous) |
| `combatAuto.ts:389` (auto-combat d'un héros), `combat/triggeredTest.ts:801` (Test subi surfacé), `combatFlow.ts:6425` (aperçu de ZdE de l'actif), `:5748` (conséquence d'incantation affichée) | tenue (affordance ou surfaçage d'un héros) | restent, même raison |
| `combatFlow.ts:4601`, `:4616` (postures réservées aux héros) | camp | restent : le camp `groupe` est `kind: 'heros'` |
| `visionState.ts:104` (yeux du groupe) | camp | reste ; la vision d'un camp de siège sans `party` est un reste (ticket R3) |
| `instructionDeDestinee.ts:39`, `successionDeDestinee.ts:61` (personnage joueur) | camp | restent : les membres d'un siège sont au camp `groupe` |

**Le choix** : c'est la seconde voie du juge. Toute compagnie tenue par un siège autre que le monde, et la compagnie du
groupe, va au premier camp (`groupe`, `kind: 'heros'`). Le verdict de combat refuse une telle compagnie au camp
`adverses`. Il étend le refus qui existe pour la compagnie du groupe (`combatEffects.ts:1932`) : c'est une impossibilité
de structure, pas une garde. Deux compagnies de sièges hostiles au même lieu ne se combattent donc pas dans ce lot. La
seconde n'est admise à aucun camp et attend, comme la tierce faction du lot A (`campsDe`, `tourDeCampagne.ts:433-442`).

**Pourquoi** :
- #5325 D3 range le combat entre sièges dans une partie partagée où « chacune y tient un camp (#5210), et chaque siège
  tient le sien (la généralisation de `gmSeat` de l'option « Multijoueur ») ». Ce combat est donc le lot 3 de #5325, et il
  dépend de #5210 (« un camp porté par le combattant remplace kind »). Migrer seize sites par `kind` ici, puis les
  remigrer par camp à #5210, serait la demi-migration que le credo refuse.
- Le DoD de #5221 n'exige qu'« une collision résolue en rencontre » ; une collision siège contre IA la donne.

Le combat entre sièges est donc hors du périmètre, et nommé au ticket R4.

## Changements

### G1 — Une seule source du siège d'une compagnie (`src/noyau/etat.ts`, `src/noyau/sieges.ts`, `src/noyau/reseau.ts`)

- `NetState.siegesDesCompagnies: Partial<Record<IdDeCompagnie, number>>`, `{}` dans `initialNet` (`etat.ts:484-487`).
  C'est la seule source du siège d'une compagnie.
- `siegeDeLaCompagnie(s, id): number` (PUR) : `net.siegesDesCompagnies[id] ?? worldSeat(s)`. Une compagnie non
  attribuée vaut explicitement le siège du monde.
- `siegeDe` (`sieges.ts:263-269`) : un membre placé dans la réserve d'une compagnie autre que celle du groupe, ou une
  possession en jeu dont il est le propriétaire, est au siège de sa compagnie (`siegeDeLaCompagnie`). Une recrue en
  hérite donc par construction, sans écriture. Un héros de la compagnie du groupe, engagé ou en réserve, garde son
  attribution par héros (`siegeDuHeros`, coop existante, défaut 0). Aucune autre source ne change.
- Écrivain pur `attribuerLaCompagnie(net, s, id, siege | null)` à côté d'`attribuerLeHeros`. Il est décidé par l'hôte
  seul. Il refuse une compagnie inconnue, une compagnie tenue par l'IA (`compagnieTenante`) et un siège hors de la table
  (`refusDuSiegeInconnu`). `null` retire l'entrée, et la compagnie revient au siège du monde.
- Verbe `affecterLaCompagnieAuSiege(compagnie, siege | null)`, classe `hôte` (`classesDesActions.ts:143`), branché dans
  `reseau.ts` comme `affecterLeHerosAuSiege`. `siegesOfferts` (`sieges.ts:197-231`) offre `compagnie/${id}` pour chaque
  compagnie non tenue par l'IA.
- `fermerLeSiege` (`sieges.ts:18-25`) retire les entrées du siège fermé : ses compagnies reviennent au siège du monde.
- Lisent cette source : la route d'`ordonner`, `siegesEnAttente`, la tenue au combat (`siegeDe`), et la cadence de la
  partie dérivée (`ouvrirLaRencontre`).

### Route d'`ordonner` (`classesDesActions.ts:135`, `netOwnership.ts:716`, `:728-812`)

- `ordonner` passe de la classe `monde` à `invité` et sort de `SUJETS_DU_MONDE`. Sa route manuscrite dans `ROUTES` :
  `{ rule: (s, seat, [c]) => seat === siegeDeLaCompagnie(s, idArg(c)), sujets: (_s, [c]) => [idArg(c)] }`.
- Le refus d'une compagnie de l'IA reste celui de `compagnieTenueDeLIntention`.

### Le tour (`src/noyau/tourDeCampagne.ts`)

- `siegesEnAttente(s): number[]` (PUR, exporté) : les sièges autres que `worldSeat` qui tiennent
  (`siegeDeLaCompagnie`) une compagnie dont l'offre (`ordresPossibles`, `:237`) est non vide, sans ordre et non
  pilotée. `refusDeResoudreLeTour` (`:284-299`) refuse tant qu'il est non vide, en nommant les sièges (`nomDuSiege`) par
  la clé `tour.refus.ordresAttendus`. Une compagnie non attribuée est au siège du monde : elle ne bloque jamais, avec
  ou sans `gmSeat`, et tient sans ordre comme au lot A.
- `ordresDuSiege(s, siege)` (PUR, exporté, lu par la projection) : pour chaque compagnie que tient `siege`, son offre
  et son ordre donné. Une vue ne lit que les ordres de son siège avant la révélation.
- `campsDe` (`:433-442`) prend `estTenueParUnSiege(s, c)` : `c.id === compagnieDuGroupe` ou
  `siegeDeLaCompagnie(s, c.id) !== worldSeat(s)`. Une compagnie tenue par un siège n'entre qu'au premier camp. Si elle
  serait au second, elle n'est admise nulle part et attend.

### Rencontre du groupe (G3)

- **Garde levée** : la garde du lot A (`tourDeCampagne.ts:290-291`) devient `tour.refus.groupeEnScene`. Le tour est
  refusé tant que la compagnie du groupe est sur la carte avec un membre vivant et que l'écran de son lieu ne tient pas
  la main (`lieuOuvert`, `etat.ts:948`) : la résolution se joue hors scène (invariant 6). Un ordre, lui, se donne en
  scène comme hors scène : il ne change rien avant la résolution.
- **Départ et arrivée** : `apresLeDeplacement` (`lieuFlow.ts:68-73`) devient le seul état après d'un déplacement de la
  compagnie du groupe. Au départ (`vers: null`), il ferme l'écran du lieu, comme aujourd'hui, et remet
  `enSceneDepuis` à `null`. À l'arrivée d'une compagnie du groupe en route, il ouvre l'écran du lieu. `quitterLeLieu`
  et `arriverAuLieu` (`lieuFlow.ts`) deviennent des appels de cette fonction pure : plus aucune duplication. Le tour
  continue de passer par l'op (`deplacer`, `tourDeCampagne.ts:622-625`).
- **Qui combat** : tous les membres debout de la compagnie du groupe, engagés comme en réserve. Ce sont ceux que
  `engagees` prend déjà (`membresDebout`, `src/hote/tour.ts:43-46`) ; c'est aussi la règle des compagnies de l'IA, et
  une rencontre de bandes engage la bande. `engages` (`combatSlice.ts:1863-1866`) prend les membres de la compagnie du
  groupe à `party` et à sa réserve. Le verdict (`combatEffects.ts:1921`, `:1931`) admet les ids de `party` pour elle,
  et ne refuse `party` non vide que si la compagnie du groupe n'est pas nommée au camp `groupe`.
- **Dérivation** : `partieDeLaRencontre` (`tourDeCampagne.ts:818-838`), quand la compagnie du groupe est d'un camp,
  garde `party`, sa compagnie entière (réserve et position) et les possessions de tous ses membres (`:825`). Sinon, rien
  ne change par rapport au lot A. `refusAutreLieu` (`compagnies.ts:83-87`) voit alors la même position.
- **Rapport** : `membresDe` (`tourDeCampagne.ts:800`) lit l'effectif (`effectifDeLaCompagnie`), `party` compris.
  `RapportDeRencontre` gagne `party: Combatant[]` (vide hors groupe). Le rapport (`:845`), le refus (`:875-877`, mêmes
  ids que `party` du monde) et le rendu (`:970-975`, `party` remplacé) portent `party` et ses possessions. Une monture
  de `party` (`finalizeBattle` écrit bêtes et montures, `combatFlow.ts:8133-8155`) fait ainsi l'aller-retour.

### Rattrapage (G4, G5)

- **La marque va dans `pilotage`** : `Compagnie.pilotage` gagne `confiee?: true` (`etat.ts:534`) ; `confiees` n'existe
  pas. La save juge la forme (`persistance/save.ts`).
- **Profil du rattrapage** : `ReglageDuTour.rattrapage?: IdDeProfil`, dont l'IA lit les `ordres`. `refusDuReglageDuTour`
  (`tourDeCampagne.ts:119`) refuse un profil non déclaré.
- **Verbe `confierALIA(compagnie)`** : classe `monde`, route du monde seule (`ROUTE_DU_MONDE`, `SUJETS_DU_MONDE` à
  `null`). Il est refusé sans tour, sans `rattrapage` au réglage, sur une compagnie inconnue ou déjà pilotée, ou au
  siège du monde lui-même. Sinon, il pose `pilotage: { profil: rattrapage, dernierTour: gameTime, confiee: true }`.
  Il s'admet avant la révélation comme après.
- **Ce que la marque donne, et seulement cela** :
  - les ordres de l'IA (`donnerLesOrdresDeLIA`, `:632-641` ; `ordreDeLIA`, `:376`) ;
  - la bataille (`aiDriven` et `jetSurfaced` par `compagnieTenante`) ;
  - l'après-bataille, ses fenêtres résolues d'office ;
  - le refus des gestes de siège.
- **Ce que la marque exclut** : une confiée ne reçoit pas les tours du pilote, donc ni PX de période, ni recrutement,
  ni plan d'achats (`jouerLesToursDesCompagnies`, `piloteDesCompagnies.ts:170-184`). Elle n'a pas non plus le logement
  de l'IA (`lieuDeLaReserve.ts:186`, `tourDeCampagne.ts:617`), ni le travail (`travailDesCompagnies.ts:35`, `:74`), ni
  la dissolution (`tourDeCampagne.ts:733`). Ces six lecteurs lisent le prédicat unique
  `piloteeEnPropre(c) = !!c.pilotage && !c.pilotage.confiee`, exporté de `compagnies.ts`. Les lecteurs de la tenue
  gardent `pilotage`.
- **Restitution** : `cloreLeTour` (`:779-785`) retire le `pilotage` de toute compagnie confiée. Le siège reprend la main
  au tour suivant.
- **Rattrapage à l'échéance (ordres)** : `rattraperLesOrdres(o)` dans `src/hote/tour.ts` envoie `confierALIA` au siège du
  monde pour chaque compagnie des sièges de `siegesEnAttente`. La session coop l'appelle quand la minuterie des ports
  (`salon.ts`) atteint `ReglageDuTour.echeance` (secondes réelles, lue par l'hôte seul, refusée non entière ou nulle,
  et sans `rattrapage`).
- **Rattrapage à la rencontre (bataille et après-bataille)** : il n'existe qu'après la révélation. `ouvrirLaRencontre`
  (ci-dessous) envoie d'abord, dans la partie du monde, `confierALIA` pour chaque compagnie de la rencontre dont le
  siège est absent (`net.presence[siege] === 'absent'`). La dérivation copie `pilotage`, donc le camp de ce siège est
  joué par l'IA dans la partie dérivée. Le rapport ne remplace que `reserve` et `party` : la marque reste au monde
  jusqu'à la clôture, et la restitution la retire.

### Hôte du tour (`src/hote/tour.ts`)

- `jouerLaPremiereRencontre` (`:51-74`) se scinde en `ouvrirLaRencontre(o, jeu) → PartieAuGroupe` et
  `rendreLaRencontreJouee(o, derivee, issue)`. `jouerLeTourDeCampagne` les compose en `auto`.
- `ouvrirLaRencontre` fait trois choses :
  - rattrapage des absents, ci-dessus ;
  - dérivation ;
  - pose, par `poserLeReseau`, du réseau du monde dans la partie dérivée, sièges et `siegesDesCompagnies` compris,
    puisque `lireSave` le remet à `initialNet` (`save.ts:425`).
- Le pilotage de la partie dérivée lit la source unique. Il est `auto` aux dés du monde quand aucune de ses compagnies
  n'est tenue par un siège présent, autre que le monde, ou par la compagnie du groupe à membre vivant : c'est le lot A,
  verrouillé. Sinon, c'est la cadence de la table.

### Siège distant (G6)

- Une partie dérivée est un autre store que celui que la session coop sert (`salon.ts:206-220`, `tour.ts:53-54`) : un
  invité ne peut pas la jouer. Ce lot n'ajoute pas de couture de session vers elle. C'est le lot 3 de #5325 (partie
  partagée, coop ramenée à une partie), ticket R5.
- `ouvrirLaRencontre` refuse donc, par une erreur de règle et la clé `tour.refus.siegeDistant`, une rencontre dont une
  compagnie est tenue par un siège présent d'une table à room (`net.roomCode !== null`), autre que le siège 0 local.
  L'hôte la débloque par `confierALIA`. Le refus le dit.

### Secret (`src/noyau/coop.ts`, `src/hote/coop/session.ts`, `src/hote/coop/salon.ts`)

- `instantaneDeLaCoop(etat, siege)` retire de `tourDeCampagne.ordres` et `motifs` les compagnies que `siege` ne tient
  pas tant que le tour n'est pas révélé.
- `getSnapshot(seat)` est envoyé siège par siège, à l'arrivée (`session.ts:54`) comme à la diffusion (`:75`).

### Table au même écran et passage de main (B5)

- **Écrivain** : `ouvrirLaTableAuMemeEcran(get, noms)` dans `src/hote/coop/salon.ts`, à côté de l'écrivain de la table
  en ligne (`:244`). Il pose `{ ...initialNet(), mode: 'hote', roomCode: null, seatNames }`, sans room, sans
  `HostSession` et sans abonnement de diffusion (`ports.abonner`, `:245`). Le salon existant attribue ensuite
  compagnies et héros.
- **`passerLaMain(get, siege)`** (même fichier) pose `net.mySeat` au siège donné. Il est refusé hors d'une table sans
  room, et pour un siège hors de la table. L'hôte le joue au siège suivant de `siegesEnAttente`. `ownsLocal` et toute
  projection suivent `mySeat` sans autre changement.
- **`refusDeSauvegarde`** (`save.ts:441-444`) prend l'état et refuse sur `net.mode === 'invite'`, au lieu du numéro de
  siège. Ses quatre appelants migrent : `sauvegardes.ts:147`, `save.ts:450`, `pont.ts:1223`, `:1440`.
- **Écran visuel** de passage de main (`pions`, Godot) : il attend sa maquette (ticket R6).

## Découpage

Chaque sous-lot se livre vert, dans cet ordre.

| Lot | Contenu | Livrable vert |
|---|---|---|
| B1 | G1 : `siegesDesCompagnies`, `siegeDeLaCompagnie`, `siegeDe`, `attribuerLaCompagnie` et son verbe, offre, `fermerLeSiege` ; route d'`ordonner` en classe `invité` ; `siegesEnAttente` et son refus ; `ordresDuSiege` ; correction du § 3.4 du plan du lot A dans le même commit | matrice de tenue, tests 1 à 4 ci-dessous |
| B2 | Camp d'un siège : `campsDe` par `estTenueParUnSiege`, refus au camp adverse | tests 5 et 6 |
| B3 | Rencontre du groupe : garde changée, départ et arrivée par l'op, qui combat, dérivation, rapport, rendu ; `ouvrirLaRencontre` et `rendreLaRencontreJouee` avec réseau et pilotage ; refus du siège distant | tests 7 à 10 ; malepierre vert |
| B4 | Rattrapage : `pilotage.confiee`, `piloteeEnPropre` et ses six lecteurs, `confierALIA`, réglage `rattrapage` et `echeance`, restitution ; `rattraperLesOrdres`, rattrapage à la rencontre | tests 11 à 13 |
| B5 | Secret et main : instantané par siège, table au même écran, `passerLaMain`, `refusDeSauvegarde` par mode ; hôte texte ; DoD | tests 14 à 16 et DoD |

**DoD de #5221** (B5) : une suite du noyau et de l'hôte joue trois tours.
- La table est au même écran, avec deux sièges : le siège 0 tient la compagnie du groupe, le siège 1 une compagnie de
  réserve attribuée. Une compagnie de l'IA complète la partie.
- Une collision oppose le groupe à l'IA et se résout en rencontre, jouée par le siège 0.
- Chaque siège ne lit que ses ordres avant la révélation, par la projection comme par l'instantané.
- La partie est sauvée en plein tour, rencontre en attente, puis rechargée, les compagnies réattribuées, et rejouée à
  l'identique pour la même graine.
- L'hôte texte joue un tour où un siège ordonne.
- La mesure de durée est collée au ticket.

## Preuves

**Tests**, sur les fixtures du lot A. Chaque fixture dit `gmSeat` nul ou posé, selon la mutation qu'elle garde.

1. **Matrice de tenue** sur les sites migrés (`siegeDe`, donc `seatOwns`, `ownsLocal`, `jetSurfaced`, `aiDriven`,
   `seatInfluences` des combattants du camp `groupe`). Les axes sont croisés au complet :
   - `kind` : `heros` ou `ennemi` ;
   - attribution de la compagnie : aucune ou siège 1 ;
   - `gmSeat` : nul ou 2 ;
   - porteur : le membre lui-même, ou une possession en jeu dont il est le propriétaire.

   Valeurs attendues : le siège 1 quand la compagnie est attribuée, sinon le siège du monde (0 ou 2). La ligne
   `ennemi` × attribué attend le refus du verdict (test 6).
2. Avec `gmSeat` posé, une compagnie non attribuée ne bloque pas la résolution, tient, et seul le siège 2 l'ordonne.
3. Une recrue engagée par `recruterLeHeros` dans une compagnie du siège 1 est tenue par le siège 1, sans aucune
   attribution de héros.
4. Le siège 1 ordonne sa compagnie et se voit refuser celle du siège 0 ; une compagnie non attribuée est au siège du
   monde ; le tour est refusé tant que le siège 1 attend, en le nommant.
5. Une compagnie du siège 1 et une de l'IA hostiles au même lieu : le siège est au premier camp, même s'il vient après
   dans `compagnies`.
6. Deux compagnies de sièges hostiles au même lieu : aucune rencontre, la seconde attend. `lancerLeCombat` refuse une
   compagnie de siège au camp `adverses`.
7. Le groupe en scène : `resoudreLeTour` est refusé ; à l'écran de son lieu, il se résout. Le groupe part par l'ordre
   (écran du lieu fermé) et arrive (écran ouvert).
8. Le groupe, réserve comprise, rencontre une compagnie de l'IA. La partie dérivée garde sa position et `party`. Ses
   Blessures reviennent à `party` et à sa réserve, et la scène du monde ne bouge pas.
9. Une monture de `party` fait l'aller-retour par la partie dérivée : possession présente, État et Blessures rendus.
10. Une rencontre à zéro siège reste en `auto` : cadence `auto` de la partie dérivée verrouillée dans
    `src/hote/tour.hors-store.test.ts`.
11. Une compagnie confiée reçoit l'ordre de l'IA, ne reçoit ni PX ni recrue ni achat à une période échue, et la main
    revient au siège à la clôture.
12. Un siège absent au moment de la rencontre est joué par l'IA : sa compagnie, attribuée, combat en `auto` dans la
    partie dérivée, et ses fenêtres d'après-bataille se résolvent d'office.
13. Le siège 1 qui n'a pas ordonné, rattrapé par `rattraperLesOrdres`, reçoit l'ordre de l'IA. `confierALIA` est refusé
    au siège 1.
14. L'instantané du siège 1 ne porte pas l'ordre du siège 0 avant la révélation, puis le porte au journal après.
15. Au même écran, `passerLaMain` fait suivre `ownsLocal` et la projection des ordres ; la save s'écrit au siège 1.
16. Une table à room refuse la rencontre d'un siège distant, puis la joue après `confierALIA`.

**Mutations** (chacune doit faire rougir au moins un test) :

1. La route d'`ordonner` remise à `ROUTE_DU_MONDE` : rougit le test 4.
2. `siegeDeLaCompagnie` remis à 0 au lieu de `worldSeat` : rougissent les tests 1 et 2.
3. `siegeDe` qui oublie la compagnie d'une possession : rougit le test 1.
4. `campsDe` sans `estTenueParUnSiege` : rougit le test 5.
5. Verdict sans refus au camp adverse : rougit le test 6.
6. Dérivation qui vide `party` : rougissent les tests 8 et 9.
7. Rendu qui oublie les possessions de `party` : rougit le test 9.
8. `piloteeEnPropre` remplacé par `pilotage` dans le pilote : rougit le test 11.
9. `cloreLeTour` qui garde la marque : rougit le test 11.
10. `ouvrirLaRencontre` en `auto` toujours, ou jamais : rougissent les tests 10 et 12.
11. Instantané sans filtre : rougit le test 14.
12. `refusDeSauvegarde` par siège : rougit le test 15.

**Mesure de durée** (routée de #5212, 2026-12-06). Sonde vitest temporaire, supprimée ensuite. Quatre compagnies de
l'IA, au profil sans `ordres` (elles tiennent), sont posées guilde et ligue deux à deux en B et en D. Il en sort deux
collisions jouées en `auto` par `jouerLeTourDeCampagne`. Le chrono `performance.now()` entoure l'appel. Conteneur de
4 cœurs et 15 Go.

```
npx vitest run src/hote/sonde-5221-duree.hors-store.test.ts
SONDE5221 [{"graine":5753,"n":5,"ms":2444,"issues":["victoire","victoire"],"pas":[76,60]},{"graine":5221,"n":5,"ms":1632,"issues":["defaite","defaite"],"pas":[49,40]},{"graine":5212,"n":5,"ms":2051,"issues":["victoire","victoire"],"pas":[36,62]},{"graine":5753,"n":15,"ms":7372,"issues":["victoire","victoire"],"pas":[115,80]},{"graine":5221,"n":15,"ms":9696,"issues":["victoire","victoire"],"pas":[188,119]},{"graine":5212,"n":15,"ms":10764,"issues":["victoire","victoire"],"pas":[170,138]}]
 ✓ src/hote/sonde-5221-duree.hors-store.test.ts (1 test) 39197ms
```

Un tour dure de 1,6 à 2,4 s avec des compagnies de 5 membres, et de 7,4 à 10,8 s avec 15 membres, le haut de #5199.

## Restes

Tous sont ouverts en tickets, #6355 à #6360. Le § 3.4 du plan du lot A, qui ment, n'en est pas : B1 le corrige dans le commit de la route.

- **R1** (#6355) : `net` hors de la save.
- **R2** (#6356) : les Tests hors combat d'une compagnie de siège, joués d'office ; c'est une dette RAW.
- **R3** (#6357) : la vision d'un camp de siège sans `party`.
- **R4** (#6358) : le combat entre compagnies de sièges.
- **R5** (#6359) : la rencontre d'un siège distant.
- **R6** (#6360) : l'écran de passage de main.

## Hypothèses

- Toute la compagnie du groupe debout combat à sa rencontre, réserve comprise, comme une compagnie de l'IA.
- La table au même écran est un réseau `hote` sans room ; `mySeat` y change de main.
- Une compagnie confiée l'est jusqu'à la clôture du tour où elle l'a été.

## Ronde 2 du juge (CORRIGER, G10-G11), intégrée par l'orchestrateur — design final

- **G10 (B1)** : une seule source par compagnie, sans basculement. `refusDeJouerLaCompagnie` (`lieuFlow.ts:135-141`) refuse une compagnie dont le siège n'est pas celui du monde ; `attribuerLaCompagnie` refuse la compagnie du groupe et refuse `worldSeat` (`null` rend une compagnie au monde). Test : jouer une compagnie du siège 1 est refusé, le siège de ses membres reste inchangé ; mutation : le refus retiré rougit ce test.
- **G11 (avant B3)** : `refusDeResoudreLeTour` et `refusDOrdonner` jugent `mainTenue` sur les surfaces autres que `ecranDuLieu` ; `groupeEnScene` devient le refus quand l'écran du lieu ne tient pas la main. Le test 7 le verrouille. Le refus `siegeDistant` est testé seul dès B3.
- Les deux choix révisables (sièges hostiles qui attendent jusqu'au lot 3 de #5325 ; toute la compagnie du groupe combat) sont jugés de l'ingénierie, sans remontée à l'utilisateur.
