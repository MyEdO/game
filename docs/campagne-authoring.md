# Authoring de campagne — la carte des coutures d'auteur

Référence VIVANTE (maintenue au fil du code). Une **campagne** = un projet multi-scènes relié par une
carte du monde (`{ <identité>, scenes, worldMap, narratif }`), COMMITÉ et manuscrit (§1). Pour le
pas-à-pas « par où commencer », voir le skill `creer-une-campagne`. Ce document cartographie CHAQUE
système qu'un auteur mobilise. Règle d'or transverse : **on n'authore que des IDS stables** (le libellé
est de l'affichage multilangue — AGENTS.md, encadré « id STABLE ») ; **personne ne lit le journal**
(tout dénouement doit être VISIBLE au moment) ; **aucun texte technique dans un texte joueur**.

## 1. Pipeline

- **Paquet MANUSCRIT** `projets/jeu-de-role/campagnes/<campagne>/<campagne>-projet.json`, commité (fiche
  `user-doctrine-campagne-jamais-generee-par-script`), édité à l'éditeur ou comme document JSON. Un paquet est
  manuscrit quand aucun `generate.mjs` n'est son voisin (`estManuscrit`, `scripts/guards/lib/projetsLivres.mjs` ;
  volet couverture de `projets/jeu-de-role/suites/generateurs-byte-stables.test.ts`). Modèle :
  `projets/jeu-de-role/campagnes/diligence/`.
- **Chargement et validation** : `parseProject()` (`src/noyau/documentDeProjet.ts`) est la porte UNIQUE — relit
  le JSON, résout les réfs sparse (ports, cf. §5), refuse un document mal formé. `validateScene()`
  (`src/noyau/validateScene.ts`) et `projets/jeu-de-role/suites/bundled-projects.test.ts` (tout `*-projet.json` au glob)
  confrontent le contenu. Un changement de forme réécrit les paquets commités dans le MÊME commit, par
  leur générateur ou, pour un paquet manuscrit, par un script one-shot non commité (#2404).
- **Générateurs (dette)** `projets/jeu-de-role/campagnes/<dossier>/generate.mjs` + lib `projets/jeu-de-role/campagnes/lib.mjs` : contrat byte-stable
  (`projets/jeu-de-role/suites/generateurs-byte-stables.test.ts`, #1522 — `build()` PUR et chemin `OUT`, artefact comparé
  à l'octet) qui fait du script le propriétaire exclusif de son paquet ; leur `scene()` compile un `MapSpec` par
  `buildScene()` (`src/noyau/mapSpec.ts`), comme les scénarios de test décrits dans `docs/test-scenarios.md`.
  Une option que `scene()` ne lit pas LÈVE en se nommant. Régime réservé au contenu CALCULÉ
  non authorable à la main, jamais à un projet de campagne : `barge-du-sel`, `loup-et-saumure` et `arene`
  sont une dette dont la migration vers le manuscrit relève de l'épique #665. Les validateurs id-only de la lib (`creatureId`/`skillId`/`spellId`/`speciesId`/
  `tenueId`/`inventaire`) FAIL-FAST pour ses seuls consommateurs.

## 2. Navire de campagne (`state.vessel`)

Câblé par des **Effects** (`src/data/schemas/defs-scenes/effets.ts`), jamais en dur :

- `setVessel` — POSE/REMPLACE le navire de campagne (`vehicleId`, `name`, `morale`, `hullCurrent`/
  `hullMax`, `saboteurDR`, `crew`). REMPLACE tout `state.vessel` : un second `setVessel` efface Humeur de
  Manann, dégâts de coque et Moral accumulés — pour un patch, utiliser `adjustVessel`.
- `adjustVessel` — patch INCRÉMENTAL (`name`/`morale`/`hullCurrent`/`saboteurDR`…) sans réinitialiser le
  reste (ex. `saboteurDR` remis à 0 quand un sabotage est levé, sans toucher la coque).
- `leaveVessel` — ÔTE le navire au groupe, équipage débarqué : `perdu` (brûlé, vendu) avec sa cale, ou `a-quai`, au registre
  des possessions, d'où il se réarme.
- `ops` sur `on: 'navire'` — les ops de NAVIRE (`shipCritical`…, `FAMILLES_DU_NAVIRE`,
  `src/engine/famillesDOps.ts`), l'op `jauge` d'une jauge dont le `porteur` est `navire` et les ops de coque (`wounds`) sur le navire de campagne (`src/noyau/navireOps.ts`).
  L'Humeur de Manann d'une campagne se décale par `{ op: 'jauge', jauge: { id: 'humeur-de-manann' }, facteur: { id } }`,
  un facteur RÉEL de cette jauge (`src/data/jauges.json`), jamais un delta brut anonyme ; celui du Moral
  (`moral-d-equipage`, jauge à `cadence`) se note et se tire au recalcul de la semaine. Une jauge dont le `porteur` est `personnage` se
  déplace par la même op sur un héros (`on: 'heros'`).
- Une jauge dont le `porteur` est `campagne` (#7486) est un score de la compagnie : son départ est sa `base`, ses paliers nommés
  portent les passifs de ses membres. `{ op: 'jaugeDeCampagne', jauge: { id }, delta | score | facteur }`, sur `on: 'heros'`, la
  déplace pour la compagnie du héros qui porte le Flow ; la Condition `{ kind: 'jaugeDeCampagne', jauge: { id }, paliers: [id] }`
  se lit partout où une Condition se lit. Un passif `testMod` à `groupes`, ou sous `interlocuteur`, dépend de la personne en face. Le carnet
  montre, sous « Compagnie », la jauge déplacée dont le palier porte des effets. Deux scores se comparent par une seule jauge, les
  points d’un camp en plus, ceux de l’autre en moins : `siege-de-diesdorf`.
- `saboteurDR` (dans `[-5,0]`) — malus discret aux Tests d'équipage de COMBAT ; s'authore SUR le
  `setVessel`. Effet de combat SEULEMENT : le pipeline de voyage ne lit aucun `GameOp`.
- `crew` — roster SALARIÉ (`{ role, count }`, barème `wage`). `role` ∈ ids RÉELS de
  `src/data/crew-roles.json` : `capitaine` · `timonier` · `vigie` · `mousse` · `navigateur` · `artilleur` ·
  `cuisinier` · `chirurgien` · `chansonnier`. **Aucun id `matelot`** : le rang-et-fichier (marin de base) est
  le `mousse` — ne pas inventer de rôle générique, prendre l'id existant.

**Bridge campagne ⇄ combat** : au DÉBUT du combat, toute coque spawnée dont `creatureId === vessel.vehicleId`
repart de l'état persisté (`src/noyau/combat/ouverture.ts`) ; à la FIN, ses dégâts sont réécrits dans le navire
de campagne (`src/noyau/combat/`). Sans `setVessel` (ou avec un autre `vehicleId`), aucune
persistance — chaque combat spawn une coque fraîche.

## 3. Routes et voyage (`worldMap.routes`, `MapRoute`)

- `points` : les points par où passe la route, au cadre où ses deux lieux se séparent. À l'éditeur, l'outil Chemin
  en pose un sur la route touchée et le glisse ; la sélection le glisse ; glissé sur un bout ou un point voisin, il
  se retire.
- `km` : absent, il se mesure le long du tracé à l'`echelle` de la carte (`WorldMap.echelle`, kilomètres par
  centième de sa largeur) ; posé, il l'emporte (`kmDeLaRoute`). Une route de mer, une route du plan d'une ville et
  une carte sans échelle l'exigent.
- `a`/`b` bidirectionnels, `km` (MILLES par la mer), `modes`, `perils` (péripéties d'auteur `chance`),
  `perilDie` (seuil d10 RAW). `a`, `b`, `from` et le `depuis` d'un billet désignent un lieu de
  `worldMap.places` par `{ id }`, la `suite` d'un billet des routes par leurs ids (`ref(portee)`, portée
  ouverte par `worldMapSchema`). DEUX routes entre les mêmes lieux sont OK (seul `id` est une clé) ;
  `from` les rend à sens unique, offerte depuis ce seul lieu (`routesFrom`).
- `ambush: { scene, encounter, at? }` — cible du « Attaqués ! ». `scene`, comme la `scene` d'un lieu, le
  `sceneId` de son point d'intérêt et celle d'un effet `transition`, désigne une scène du projet par
  `{ id }` (`ref(portee)`, portée ouverte par la racine du projet). En MER, `at` (fraction 0-1, défaut 0.5)
  ANCRE l'embuscade de façon DÉTERMINISTE : elle se déclenche quand la distance franchit `at × km`, une
  fois par traversée, hors RNG (#212). Une rencontre à
  `adversaire` (un point d'entrée de la scène, sans participant) attend une bande : au tour de campagne, celle qui guette la route, sur terre comme en mer (#7467, #8024) ;
  hors du tour, rien ne s'ouvre en mer (`embuscadeDuLarge`), et sur terre la bande est tirée au hasard : les agresseurs du profil de voyage qui se trouvent dans les milieux
  de la route ou dans ceux que ce profil donne à toute route (`milieuxDesRoutes`), d'un même peuple, sous la `valeurDesRencontres` de la région (`src/noyau/bandeDeRencontre.ts`, #7502).
- `voie: { id: 'maritime' }` (`voies-de-deplacement.json`) → voyage joué sur le navire de campagne (`src/noyau/voyageEnMer/`, cap `seaHeading`) ;
  `voie: { id: 'fluvial' }` → descente jouée jour par jour (`src/noyau/riverVoyageFlow.ts`, `riverPerils`/
  `riverExposure`), et la route dit où va son eau : `aval: { id }`, celle de ses extrémités où elle descend, ou `sansCourant: true`
  (canal, lac), avec `provenances.courant` ; `courantNegligeable: true` s'ajoute à l'`aval` d'une eau trop lente pour changer la vitesse. Terrestre = table de péripéties + `inns` (relais d'auberge).
- `region: { id }` d'une route désigne la région la plus interne qu'elle traverse, déclarée dans `worldMap.regions`
  (voir « Régions » plus bas) : ses haltes s'y tiennent (tarif d'un repas au relais, `src/noyau/opsDIntermede.ts`) et
  son jet de météo d'étape prend le décalage de cette région. Sans région, la halte n'en a pas.
- `billets[véhicule]` (`RouteBillet`) — BILLET d'auteur d'un passage payant, posé sur la PREMIÈRE route du
  trajet : `price` par classe du véhicule (sous par place, forfait du trajet), `suite` (routes suivantes
  couvertes, contiguës, dans le mode), `depuis` (exigé si la route n'a pas de `from`), `marchandage`
  (`presetId` du vendeur au narratif, `paliers` `{ seuil, price }` (`palierSchema`) du Test gagné), provenance `source` ∨
  `maison`. Payé une fois au départ (`src/noyau/billetFlow.ts`), il couvre sa suite sans débit et
  s'abandonne si le groupe part ailleurs ou autrement. Sans billet d'auteur, le passage se paie au km
  de la classe (`billetImplicite`, LDB 51 l.178). Validation au chargement : `worldmap.ts`.
- Une route dont la voie joue la procédure `mer` REQUIERT un `seaHeading` explicite d'auteur — aucun défaut silencieux :
  `buildSeaPlan` jette si absent (#416). L'éditeur pose `'est'` (neutre) à l'activation du toggle
  « mer » ; à l'auteur de régler le vrai cap. Rappel RAW : la dominante de la Mer des Griffes souffle
  DE l'OUEST (MDG 63 l.92) — poser `'ouest'` en cap plein donne un vent de face ~60 % des jours
  (pit #408, traversées interminables).
- `when` (`Condition`) — PRATICABILITÉ du trajet, axe ARÊTE du gating narratif (anti-backtracking) :
  absent = toujours praticable ; faux = le trajet reste À L'ÉCRAN (le lieu déjà visité ne disparaît pas)
  mais le départ est REFUSÉ — `partirEnVoyage` (`src/noyau/travelFlow.ts`) le revérifie au départ, au même
  niveau que `from` : la vue n'est pas le verrou.
- `refus` — raison JOUEUR de l'indisponibilité, rendue en infobulle par `GatedAction`. **EXIGÉE dès que
  `when` est posé** (`mapRouteSchema`, `src/data/schemas/defs-scenes/worldmap.ts`) : un trajet fermé MUET
  est un cul-de-sac inexplicable. Plusieurs causes : `cas`, une liste de `{ when, texte }` ; la première dont la Condition est
  vraie donne sa raison à la place de `texte` (`refusDAcces`, `src/engine/flowCore.ts`).
- `when` d'un LIEU (`MapPlace`, `worldMap.places`) — EXISTENCE du lieu, axe NŒUD (anti-spoiler) : absent =
  toujours visible ; faux = le lieu n'entre NI dans le rendu, NI dans le cadrage de la carte, NI dans le
  balayage du rivage d'un naufrage. Les deux axes sont INDÉPENDANTS : un tronçon se ferme sans effacer
  le lieu, un lieu se cache sans fermer les routes de ses voisins.
  Un lieu à `site` que son `when` cache s'apprend aussi par une rumeur (`src/noyau/rumeurs.ts`), pour la seule compagnie
  qui la tient : `when` toujours faux en fait un site que seules les rumeurs révèlent.
- `rapporte` d'un LIEU — un Flow de scène, sans référence locale d'une scène : ce que le lieu rapporte à la bande qui le
  tient, joué une fois à chaque clôture du tour de campagne (`rapporterLeLieu`, `src/noyau/tourDeCampagne/deroule.ts`), présente
  ou non, sous son membre debout de moindre Corruption (`on: 'heros'`), les Expositions qu'il doit encore comptées. L'op
  `giveTrapping` sous `on: 'heros'` donne l'objet à ce porteur ; l'Effet `giveTrapping` en fait, au groupe, du butin à répartir.
- SORTIES d'une scène (`sortiesDeLaScene`, `src/noyau/sortiesDeLaScene.ts`) — aucune ne s'écrit : la scène d'un lieu en a une
  par voisin qu'une route connue du groupe relie, à la case atteinte à pied la plus avancée vers la position du voisin sur la carte
  (nord vers `y` 0, ouest vers `x` 0). Une scène sans `zoneJouable` n'en a pas. Qui arrive d'un voisin entre du côté de sa
  sortie ; l'`entry` du lieu (`MapPlace.entry`) l'emporte.
- INTÉRIEUR d'un établissement (`PlaceService.scene`) — une scène sans `zoneJouable`, qui porte ses gens, son mobilier et son
  `heroStart`, d'où l'on ressort dans la rue. On y entre par l'entité de la scène du lieu qui porte son `etablissement: { id }`
  (enseigne, porte, étal), et l'on ressort devant elle. Sans intérieur, la même entité ouvre ce que l'établissement propose ;
  portée par une personne, c'est elle qui le dit.
- OFFRE dite dans une conversation (`DialogueChoice.offre: { etablissement: { id }, offre }`) — la réplique prend l'offre
  de l'établissement (`offres[].id`, ou `entrer`, `dormir`, `informations` de sa sorte) : prix, refus et Flow s'y lisent, donc ne
  s'écrivent pas au choix. `validateScene` refuse une sorte qui vend dans un lieu sans `taille` ni `port`.
- Les deux `when` s'écrivent dans l'algèbre `Condition` (§ 9 : `setFlag` pose le drapeau, `evalCondition`
  — `src/engine/conditionsDuFlux.ts` — l'évalue). Le contexte de la carte ne porte que drapeaux, horloge, groupe
  et bourse : les kinds qui lisent une cible, un lanceur ou un état de combat sont REFUSÉS à l'authoring
  (ils seraient FAUX en silence, et le lieu disparaîtrait sans qu'aucune donnée ne soit fautive).

### 3bis. Régions (`worldMap.regions`, `Region`, #5490)

- Une région est un nœud de la carte au-dessus des lieux : `{ id, label, parent?, tenant?, chefLieu?, presences?, decalageMeteo?,
  provenanceDuDecalage?, merChaude?, nouveauMonde?, milieux?, provenanceDesMilieux?, valeurDesRencontres?,
  provenanceDeLaValeurDesRencontres?, maladiesALArrivee?, provenanceDesMaladiesALArrivee?, contour? }`, imbriquée par `parent` (province, domaine, fief ; EDOC 011 l.13-22, EDOC 012 l.3-31, EDOC 013 l.3-7, EDOC 014 l.3-5). Un lieu et
  une route s'y rattachent par `region: { id }`, la plus interne ; le schéma refuse une région qui se contient.
- Une région prend sur la carte la couleur (`Faction.couleur`) de la faction qui la tient : `tenant` la fixe ; `chefLieu: { id }`,
  à sa place (le schéma refuse les deux), la donne à qui tient ce lieu en jeu (`factionQuiTient`, `src/noyau/carteEnVue.ts`),
  et prendre le chef-lieu la repeint (#7563). La même couleur teint l'écu des lieux de la faction et le pion de ses
  compagnies (`teintesDesFactions`, `src/hote/pionsDeLaCarte.ts`) ; une faction sans couleur y prend une teinte du kit, et sa région reste au trait.
- La région où se tient le groupe se lit à sa position (`ouSeTient`, `regionDe`, `src/noyau/worldMap.ts`) : son lieu,
  ou la route de son trajet. Une sous-scène (zone, intérieur, épilogue) n'a pas de région propre : le groupe garde celle
  de son lieu. `worldMap.depart` pose le lieu du groupe à l'ouverture d'une partie sur la carte, et au lancement quand
  la scène d'entrée n'est la scène d'aucun lieu ; les compagnies de départ s'y posent une fois (`poserLeDepart`).
- La faction d'une compagnie de départ (`places[].compagnies`) dit qui elle engage : `races`, ses races, et `effectifMax`,
  ses vivants au plus (`refusDeLaBande`, `src/engine/factions.ts`), jugés à toute porte d'entrée et à l'ouverture ; `sex`, celui
  de ses recrues (`withFaction`), et `tenues`, leur tenue par carrière (`porteeDuCombattant`), qu'une recrue de son profil
  remplace par son `appearance` (`RecrueDeCarriere`). Un joueur
  qui prend cette faction y remplace l'IA (`humaines`, `ouvrirAuGroupe`), et le groupe part de ce lieu. La Condition
  `factionDuGroupe` réserve une offre au groupe d'une faction.
- Une portée régionale (un modificateur du marché tiré « dans la région », LDB 22 l.64) touche la région du tirage et
  ses sous-régions (`dansLaRegion`).
- `decalageMeteo` (0, de +10 à +30 au nord, de −30 à −10 au sud, EDOC 052 l.17-21) décale le jet de météo d'étape des
  routes de la région ; la plus interne qui en déclare un l'emporte. C'est une valeur d'adaptation : `provenanceDuDecalage`
  la trace. `merChaude` (MDG 63 l.7) adoucit la météo des routes maritimes de la région. `nouveauMonde` (Lustria 88 l.9) ferme
  l'Investissement bancaire et son retrait aux lieux de la région, et lui applique la règle optionnelle `nouveau-monde-prix`.
- `maladiesALArrivee` (Lustria 79 l.111, l.126) liste les maladies que la compagnie éprouve quand elle arrive dans la région ou ses
  sous-régions (`eprouverLaRegion`, `src/noyau/maladiesDeRegion.ts`), jamais celle qui y commence ; la quitter lève l'accoutumance.
  `provenanceDesMaladiesALArrivee` la trace.
- `valeurDesRencontres` (en PX, valeur d'adaptation que trace `provenanceDeLaValeurDesRencontres`) dit ce que valent ensemble
  les agresseurs qu'une embuscade y oppose au groupe ; la région la plus interne qui en déclare une l'emporte. Elle se règle
  sur le lieu, jamais sur la force du groupe (#7502). Dans une telle région, toute route de terre que ses tables de rencontre
  peuvent mener à une embuscade déclare son `ambush` (§ 3) : la validation le refuse sinon.
- Le terrain d'un lieu ou d'une route (`milieuxAuSite`, `src/noyau/milieuxDeLaCarte.ts`) se lit au dessin de la carte :
  les zones du décor qui le contiennent ou que la route touche, chacune par le milieu de son motif (`milieux.json`) ou
  son `milieu`, et le `milieu` du décor là où aucune zone ne couvre. `milieux` d'une région, avec `provenanceDesMilieux`,
  surcharge le dessin pour ses lieux et ses routes ; une carte sans dessin ne tient son terrain que de ses régions.
  Une route fluviale (`river`) ou de mer (`sea`), et les lieux où elle finit, portent en plus le milieu de cette `voie`.
  `milieux` d'une scène, avec `provenanceDesMilieux`, remplace ce terrain pour qui s'y tient ; le sol d'une case y ajoute
  les siens (`terrains.json`). Le terrain d'élection d'un Trait s'y lit (CRB 115 l.292).
- À l'éditeur de la carte, une région s'ajoute à la zone Logique, ou se trace à l'outil Région : le contour esquissé,
  fermé sur son premier sommet, la crée (`regionNeuve`). Son inspecteur écrit ses champs, sa parente parmi les régions
  qui ne la contiennent pas, retire son contour ; ses sommets se glissent à la sélection. Son renommage se propage aux
  lieux, aux routes et aux sous-régions ; son retrait les en détache, ses sous-régions passant à sa parente
  (`supprimerRegion`, `src/noyau/worldMapEdit.ts`). Le lieu de départ s'écrit à l'inspecteur de la carte.

## 4. Catalogues navals (data-driven, éditables)

- `src/data/naval-traits.json` — catalogue UNIQUE des Traits de coque (blindage, bélier…) ET des
  améliorations d'INSTANCE (ex. `proue-idole-de-stromfels`). `upgrades: NavalTraitRef[]` sur l'entité-coque
  accepte l'id de l'un OU l'autre kind : `findNavalTrait()`/`navalPassiveOps()` sont KIND-AGNOSTIQUES (ils
  résolvent tout id du catalogue et lisent son `passive` — un Trait intrinsèque posé en amélioration
  d'instance est licite, ex. `renforce` — MDG 55 l.71 — sur la coque pirate de la Barge du Sel).
- `src/data/naval-ports.json` — Index des ports (Taille/Richesse/Production/Surplus/Demande RAW).
- `src/data/crew-roles.json` — rôles d'équipage salarié (`wage` hebdomadaire) ; `src/data/crew-test-types.json`
  — types de Tests d'équipage (`progression`, `manoeuvre`, `perception`, `orientation`…).

## 5. Ports par référence (`place.port`)

`place.port = { ref }` où `ref` est un id de `naval-ports.json` (#217). L'authoring JSON est SPARSE :
`resolvePortRef()` (`src/noyau/worldMap.ts`, appelé par `parseProject()`) fait couler Taille/Richesse/
surplus depuis le catalogue. Des champs locaux surchargent le catalogue port par port.

### 5bis. Biens des héros (`place.services[].bienDeHeros`, MyEdO/game#5484)

Une mention de carrière de nature `immeuble` désigne la sorte d'établissement dont elle remplit la fonction
(`sorte`, `ref('serviceDeLieu')`, `src/data/schemas/grammaire/reference.ts`). Le lieu où ce bien existe est une valeur
d'adaptation de la campagne : l'auteur réserve, dans `place.services`, un établissement de cette sorte au bien d'un
héros par `bienDeHeros: true` (inspecteur du lieu, sans `tenant` d'auteur, refusé sinon). À l'ouverture du projet, à
chaque recrutement et à chaque remplacement, chaque mention à `sorte` d'un héros tient, par bien qu'elle compte, le premier établissement réservé de sa
sorte encore sans tenant, dans l'ordre des lieux (`poserLesBiensDuHeros`, `src/noyau/tenueFlow.ts`) ; sans lui, elle reste une
mention de la fiche. Démonstration : scénario de test `tenue-d-une-maison`.

## 6. Postes d'artillerie par référence (`poste`, #222)

`poste(trappingId, side)` de la lib émet la forme de RÉFÉRENCE `{ engin: { id }, side }` ; l'uid de la pièce se dérive de sa place sur son porteur au spawn (#2907). La base (Dégâts/Qualités/Enc/Portée) N'est PAS matérialisée : elle est HYDRATÉE au spawn
depuis `engin` par `hydratePoste()` (`src/engine/items/postes.ts`). `engin` désigne une pièce
posable de `siege-engines.json`, le même catalogue que le corps `engin` (§ 7). Le coffre `munitions` contient
des munitions de `trappings.json` compatibles avec la pièce. `selectedAmmo` désigne une munition de ce coffre.
Un poste nomme ses `servants`, le premier chef de pièce, en acteurs de scène (`ActeurDeScene`) : un personnage de la scène par son id, un héros par son rang dans le groupe. Sans `servants`, un héros adjacent peut servir le poste (`serveAtPoste()`, `src/noyau/monde/shipPostes.ts`).
Garde-fou : les projets ne portent AUCUN poste en forme ancienne (base copiée), cf. la garde #222 de
`src/data/refs-migrated.test.ts`.
Formation des servants (#210) : un servant posé SUR la case de l'engin (ou sans position propre) est
AUTO-FORMÉ au spawn en anneau autour de l'empreinte (`autoFormCrews` — jamais l'avant, face qui
frappe : formation d'interface (#210)) ; une position de scène DISTINCTE prime toujours (placement d'auteur respecté).

## 7. Entités-coque (`vehicule`)

Le corps d'une entité nomme son type (#2968) : `decor` (`props.json`), et d'un personnage au plus un de
`creature` (bestiaire), `vehicule` (`vehicles.json`, #218) et `engin` (engin de siège), chacun `{ id }`. Un `vehicule`
(`cogue`/`langskip`/`loup-imperial`) passe en `encounters[].enemies[]` terse comme en `entities` BRUTES ; le générateur
le valide dans son catalogue (`corpsValide`, `projets/jeu-de-role/campagnes/lib.mjs`).
Une coque RICHE (équipage exposé `equipage`, artillerie `postes`, améliorations `upgrades`) se pose en
`entities` + s'enrôle via `encounters[].members` (plus expressif que le terse).
Un membre qui ouvre la rencontre blessé, *Surpris* ou sous un autre État le porte à ses `ops` (`encounterMember.ops`), jouées à
l'ouverture, sans dé ni DR. Exemple : `edo-ch2-mutants` (`projets/jeu-de-role/campagnes/diligence/diligence-projet.json`).
La bête qui tire un navire est une entité `creature` à la `station` `{ id: 'attelage' }`, nommée à l'`equipage` de la coque et enrôlée
comme elle : posée sur sa case, elle prend place à l'eau devant la proue (`autoFormCrews`).

**Échelle & modèle de combat naval — `metresPerTile` toggle `isMerScene`.** `metresPerTile≥4`
(`isMerScene`, `src/noyau/monde/scene.ts`) bascule le combat naval en modèle NAVIRE-UNITÉ (équipage passager hors
`order`, tour de coque, action Bordée/Manœuvre — `combatOrder`/`isPassengerInBattle`). En dessous (défaut
2 m/case, PERSON-scale) : l'équipage combat individuellement, les héros SERVENT les pièces (`Servir <pièce>`)
et l'abordage se joue à la case. Tout SUIT l'échelle de la
scène (`echelleDe`, LDB 15 l.12) : l'Allonge, les bandes de portée, la géométrie des recettes de décor, les ancres
de place, les rayons de lumière (#1507). `deplacement: 'libre'` retire la grille : une distance de règle y garde ses
mètres, sans arrondi en cases, et la scène ne porte ni mur, ni corps d'architecture, ni zone d'effet, ni étage, ni navire. Échelle de la Diligence : l’utilisateur a retenu le 2 m/case du livre (#1507) — rien ne bouge à l’écran, l’option « auberge deux fois plus petite » est écartée.
Les grilles d'ABORDAGE restent à 2 m/case : le modèle MER exige une IA de manœuvre de coque ENNEMIE qui
n'existe pas encore (`runEnemyAI` ne pilote aucun `bodyShape:'vehicule'` → la coque adverse ne s'avance ni ne
vire), et la bordée (portée en mètres) tombe hors d'atteinte sans manœuvre d'approche. L'échelle mer vaut
pour les scènes de TRAVERSÉE ; réserver le modèle navire-unité au jour où l'IA navale existe.

## 8. Objectifs de victoire (`EncounterDef.victoryCondition`)

Huit formes (`VictoryCondition`, `src/noyau/monde/scene.ts`), défaut `allEnemiesDead` :
`allEnemiesDead` · `destroyStructure` (arête) · `surviveRounds` · `reachZone` (`arrivees` : par camp, un rect et le
`count` de ses membres debout qui le gagnent, borné à la moitié de son effectif ; sous `avecLObjet`, porteurs d'un objet
du scénario de la rencontre, `ScenarioDeBataille.objets` ; sous `avecLaPersonne`, menant sa personne,
`ScenarioDeBataille.personne`) · `tenirLesZones` (`zones` : des
`effectZones` nommées de la scène ; à la fin du Round `auRound`, le camp qui en tient le plus gagne, `egalite` à
égalité) · `tenirLesObjets` (à la fin du Round `auRound`, le camp dont les combattants debout portent le plus d'objets du scénario
gagne, `egalite` à égalité) · `woundsThreshold`
(une cible à `atOrBelowPercent` % de ses Blessures ou moins sort du combat ; avec `targetId`, la victoire vient à son seuil
ou quand aucun adversaire ne reste ; sans `targetId`, chaque adversaire) · `firstBlood` (fin de rencontre au premier
sang — la première cible neutralisée clôt le combat, `threshold?` = seuil de Blessures ; le tir est banni
par défaut, duel). `onVictory` = un `Flow` (aplati en Effets). `onDefeat` = un `Flow` entier, Tests et choix
compris, joué quand le groupe quitte le terrain battu ou en fuite, son écran d'issue fermé ; sans lui, le groupe reste où il est, à terre.
`rixe: true` = chacun retient ses coups et nul ne tire (`LDB 18 l.30`).

**Plusieurs camps** (MyEdO/game#5210, MyEdO/game#5275 ; exemple `src/scenes/test-scenarios/trois-camps.ts`) :

- `members[].camp` dit le camp de chacun : `groupe`, `ennemis` (défaut), un camp tiers, `camp-3` à `camp-6`, ou `neutre`, que nul
  n'attaque et qui ne tient aucun camp. Deux camps se battent, sauf alliance. Chacun a son issue : celle du groupe est celle de la partie, `onVictory` se joue à sa victoire.
- `EncounterDef.camps` ne nomme que les camps qui ont quelque chose en propre : `label`, `avec` (l'allié à l'ouverture ; deux
  alliés gagnent ensemble), `victoire` et `fuite` (une Condition qui, vraie, le fait gagner ou fuir) et `deroute` (sa morale : le quart des pertes, la part de fuite, et
  `aLaBlessure`, l'État que prend chaque homme si le chef rate son Commandement à la première Blessure de l'un d'eux, `EDO 36 l.27`).
- Deux Conditions lisent un camp en combat : `forceDuCamp` (la part de ses combattants encore en lice) et `lieuTenu` (une zone
  qu'il tient depuis N Rounds de suite). Tenir une zone N Rounds : `victoire: { kind: "lieuTenu", … }`. Porter un objet à une
  zone : un `Trigger.camp` sur la zone dont le `when` vérifie l'objet du mobile, et qui pose un drapeau que lit `victoire`.
  Sortir par un bord : `reachZone`, son rectangle au bord.
- Une rencontre du tour de campagne met en lice toutes les bandes présentes, six camps au plus (`campsDeLaRencontre`) : bataille d'un
  lieu, assaut d'une place, rencontre et embuscade en route. Les deux premiers camps se déploient face à face, les suivants
  aux flancs (`bordsDuDeploiement`). Aux dés, deux camps s'affrontent (`faceAFace`), puis le vainqueur et le suivant, au même
  tour. En ville, un bras de fer oppose l'arrivant à tous les autres camps.

**Ce qui arrive pendant le combat** (MyEdO/game#5211 ; exemple `src/scenes/test-scenarios/renforts.ts`) :

- `Trigger.camp` (l'un des camps) fait jouer un déclencheur de zone en combat, quand un combattant de ce camp y
  entre, par quelque déplacement que ce soit. Sans `camp`, le déclencheur ne joue qu'en exploration ; `camp: "ennemis"` ne
  joue qu'en combat. Pour une zone qui agit sur qui la traverse ou s'y tient (Test, dégâts, terrain), c'est `effectZones`.
- `EncounterDef.auRound` = une liste de `{ round?, when?, flow }`, chacun joué une fois à l'ouverture de son Round, si
  `when` est vrai ; sans `round`, `when` est obligatoire et l'évènement joue au premier Round qui s'ouvre quand il devient vrai.
  Le Round se compte depuis l'ouverture de la bataille ; celui d'une rencontre entrée en renfort s'y ajoute
  et, son Round passé, joue à l'ouverture du suivant.
- `startCombat` dans l'un de ces Flows fait entrer la rencontre visée en **renfort** : ses membres pas encore en lice, posés à
  leur case (ou à côté si elle est tenue), prennent leur rang d'Initiative et agissent dès que leur rang vient. Ses
  `onVictory` et `onDefeat` s'ajoutent à ceux de la bataille ; ses autres circonstances (`surprise`, `victoryCondition`, Avantage initial)
  ne valent qu'à l'ouverture. Un renfort attendu par `auRound` tient son camp en lice jusqu'à son Round.
- Un effet qui quitte le combat (`transition`, `transitionBack`, `startDialogue`, `openWorldMap`, `rest`, `interlude`,
  `startMassBattle`, champ `horsDuCombat` de son handler) est une erreur de l'éditeur dans ces Flows ; `onVictory` le garde
  pour la sortie du combat.
- L'Effet `changerDeBloc` `{ camp, avec? }` noue une alliance avec `avec`, ou, sans lui, rompt celle du camp. Il ne se joue qu'en
  combat, le journal le dit, et le ciblage, l'IA, les engagements, l'Avantage de groupe et la victoire suivent aussitôt.
- Un délai en Rounds se pose par `auRound` ; un délai en minutes, qui court aussi hors du combat, par `delayedEffect` et son
  `cancelFlag`.

`EncounterDef.siege` (`groupe` ou `ennemis`, le camp qui donne l'assaut, face à l'autre qui défend) est un champ **SÉPARÉ** :
il ouvre les structures destructibles de la scène (porte, mur) au choix de cible de l'IA de ce camp et de tout autre qui
combat le défenseur, jamais à celle du défenseur. Absent, aucun camp ne les vise ; un objectif `destroyStructure` ne l'active PAS. Lu par `assiege`
(`src/noyau/combat/vueIA.ts`), consommé par `buildAiInput` ; sans effet sur les dégâts, l'immunité
(`structureImmune`) ni le ciblage joueur. `EncounterDef.depart` nomme le point d'entrée où le camp du groupe se forme
(absent : là où se tient le groupe).

Une rencontre du tour de campagne se joue sur la scène de son lieu (`MapPlace.scene`) ou de sa route (`MapRoute.ambush`),
résolue par `plateauDeLaRencontre` (`src/noyau/tourDeCampagne/rencontre.ts`). Murs, portes et chemins de ronde s'y posent comme
dans toute scène (`structures.json`, `docs/map-authoring.md` ; exemple `src/scenes/test-scenarios/siege-enceinte.ts`) ;
sans eux, les camps s'y battent à découvert, le lieu fût-il un château.

Un lieu clos porte en plus la scène de son enceinte, `MapPlace.assaut`. Quand l'un des camps tient le lieu, par sa garde,
son tenant ou la seule place qu'on y ait (`campDeLaPlace`), la rencontre s'y joue, les autres camps devant les murs ; une visite garde `MapPlace.scene`. La scène porte deux rencontres de
compagnies (`adversaire`), l'une `siege: "groupe"`, l'autre `siege: "ennemis"`, chacune avec son `depart` ; l'ouverture
de la partie refuse une enceinte où l'une manque. Un défenseur y compte pour deux au rapport de forces de l'IA, et un
profil renonce à chasser ou conquérir sous son `ordres.rapportMin` ; un profil sans ce seuil (la Waaagh) se jette sur tout.

Chaque camp qui donne l'assaut (`assautDuCamp`), groupe ou compagnie, amène les engins de siège que possède son effectif
(`Possession` de nature `engin`, `mettreEnBatterie` de `src/noyau/monde/machinesDeSiege.ts`) : chacun au plus près du départ du
camp, servi par son propriétaire puis par les hommes sans machine, jusqu'à son équipe ; sous la moitié, il n'entre pas. Laisse
donc devant la porte, dans l'axe du départ, la place d'une machine de 2 cases sur 2 et de ses servants. Une compagnie naît ou
se lève avec les engins de son profil (`ProfilDeCompagnie.engins`) ; un groupe achète le sien (`unitKinds: ["engin"]` d'un
marchand, ou l'Activité « Passer commande »). Pour l'IA, une machine à l'Atout Siège que ses hommes servent annule le compte
double des défenseurs. Exemple : le `regiment` de `projets/ubersreik/contenu.ts`.

L'ouvrage qui sort du cadre se prolonge sur la bande hors de `Scene.zoneJouable`, où il se perd dans la pénombre : arrêté au
bord de la zone jouable, il se lirait comme un pan de mur isolé. Exemples : `plateau-enceinte-de-ville` et
`plateau-enceinte-de-chateau` de `projets/ubersreik/ubersreik-projet.json`.

## 9. Flags, états de campagne et gating

L'état narratif d'une partie se partitionne par la FORME de ce que le récit retient :

- **Booléen → drapeau** (non déclaré). `setFlag` pose un drapeau de partie (`GameState.flags`, qui
  traverse les scènes ; `Scene.flags` n'en porte que les valeurs par défaut d'une scène) ; la Condition
  `{ kind: 'flag', expr: 'flag,!flag' }` le lit.
- **Issue exclusive nommée → état ÉNUMÉRÉ** (registre `narratif.etats`, forme `enum`, ses `valeurs`
  déclarées, id stable + libellé) : l'Effet `{ type: 'poserEtat', etat, valeur }` le pose, la Condition
  `{ kind: 'etat', etat, value }` le compare (sans `value` : « est défini »). Aucun paquet livré n'en
  déclare encore (l'issue de Phillipe, EDO 09 l.158-165 : à venir, #685).
- **Un héros → RÉFÉRENCE** (registre `narratif.etats`, forme `heros`) : l'Effet
  `{ type: 'designerHeros', etat, invite? }` ouvre la désignation d'un héros VIVANT par le joueur (modale
  `designationHeros`, décision de groupe, non annulable ; `invite` = la prose affichée, `adapteDe` pour
  un texte d'écran adapté du passage) ; le sélecteur `who: { etat }` des Conditions de groupe
  (`partyDead`, `skill`, `career`, `species`, `status`) vise alors ce seul héros — référence non
  désignée → faux. Ex. `campagne-sosie-heros` (EDO 16 l.17, libellé neutre : le titre de la modale ne dévoile
  pas le nom), désigné à la fouille du cadavre de Kastor ; son identité porte les 14 lignes espèce × sexe.
  **Identité** (`forme.identite`, EDO 16 l.37-52) : des `ancres` (les noms du paquet), des `reperes`
  (`{ id, fragment }`, chaque fragment est un passage VERBATIM du paquet qui contient une ancre) et des
  `lignes` (`{ race, sex, valeurs }`, `race` l'id d'une race du catalogue (`idDe('race')`), un couple unique, `valeurs` une liste keyée par `repere`
  (l'id d'un repère, une valeur par repère), chacune `{ repere, valeur, source | adapteDe }`, sans métacaractère Markdown ; `adapteDe` cite les passages adaptés, la
  prose qui porte le repère et la ligne de table de l'espèce). Chaque repère doit être EFFECTIVEMENT substitué
  quelque part dans le paquet : un repère toujours masqué par un plus long est refusé par la garde des paquets. La prose STOCKÉE reste verbatim :
  à l’affichage, la résolution des identités du noyau substitue chaque repère, en mot entier et en une passe, par la valeur
  de la ligne du couple espèce (`refChar`) × sexe d'apparence FIGÉ au choix du héros (`Jeu.identitesFigees`,
  posé par le choix `designationHeros.heros`, EDO 16 l.39) : mort, remplacé ou réédité, le sosie garde son nom
  (`identitesResolues` / `nommer`, `src/noyau/monde/identites.ts`). Non désigné, sans sexe d'apparence, ou sans
  ligne : verbatim. Un
  site de catalogue (à `porteur`) ne nomme jamais. L'onglet **États** édite l'identité (ancres, repères
  renommables — le renommage suit dans chaque ligne —, lignes et provenance de chaque valeur).

**Un geste joueur ne coupe pas le Flow.** `designerHeros`, `document`, `extendedTest` et `forceDoor` ouvrent un PORTEUR
qui tient la main, comme un nœud `test`, un `choix` ou un dé à la porte (`comptePorteursDeSuite`,
`src/noyau/effets/suites.ts`) : tout ce qui reste à jouer lui est confié (`confierLaSuite`) — le reste de la pile de
`runFlow`, le reste du lot d'`applyEffects`, puis ce que le verbe appelant enchaîne (horloge d'une fouille, avancée
d'un dialogue, déclencheur suivant de la même case) — et sa clôture le rejoue dans cet ordre : choix du héros (ou, plus
aucun vivant, clôture sans choix), document fermé, Test résolu, Test étendu atteint, épuisé ou abandonné, porte cédée
ou abandonnée. Une
étape posée APRÈS le geste s'exécute donc APRÈS lui, jamais avant ni jamais perdue : la fouille de Kastor
déroule journal (EDO 16 l.15), désignation (l.17), Document 3 et le stade « veste » de l'indice « L'héritage »
(EDO 16 l.19), Document 4 et son stade « poche » (l.21), puis le drapeau de fouille qui ouvre la route.

Les valeurs d'état vivent dans `GameState.etats` (snapshot de sauvegarde, vidées en nouvelle partie,
jamais fusionnées à une transition). Au parse du projet, un état lu ou posé doit être DÉCLARÉ, son usage
conforme à sa forme (`FORMES_D_ETAT`, `src/data/schemas/defs-scenes/formes-d-etat.ts`) et sa valeur
déclarée ; la garde `projets/jeu-de-role/suites/drapeau-lu-produit.test.ts` exige qu'un drapeau, un état ou une valeur
LU ait son producteur dans le paquet, et qu'un état déclaré y soit produit. Le registre **États** de
la zone Logique, à l'éditeur, déclare, renomme (propagé à toute référence) et retire (refusé
tant qu'une référence le désigne) un état et ses valeurs. Pas de compteur codé en dur.

### 9bis. Dialogues (`Dialogue`, `DialogueNode.speakerId`, #669)

Un `Dialogue` (`Scene.dialogues`) est un arbre de `DialogueNode` (`id`, `desc`, `choix`) — la
réplique du nœud est de la PROSE (`desc`), l'étiquette d'un `DialogueChoice` est un LIBELLÉ (`label`),
deux rôles distincts, deux clés (#1467 L1b). Chaque `DialogueChoice` porte son `id` stable, unique dans son nœud
(refusé en double au chargement) : c'est lui que reçoit le choix `fenetreChoisir('dialogue', 'reponse', id)`, jamais son rang (#3369). **Aucun nom
en clair** n'est jamais authoré dans un nœud (doctrine id-only, AGENTS.md « on ne MANIPULE que des
IDs ») : le portrait ET le nom de l'interlocuteur se résolvent TOUJOURS par ID d'entité, jamais par une
chaîne de nom dupliquée dans la donnée.

- **Locuteur de SESSION** — ouvrir un dialogue en interagissant avec une entité (`interagirAvecLEntite`) pose
  `dialogue.speakerId = ent.id` automatiquement ; un `startDialogue.speakerId` explicite le fait pour un
  dialogue lancé par script (trigger, effet). C'est le locuteur PAR DÉFAUT de tous les nœuds.
- **Locuteur PAR NŒUD** — `DialogueNode.speakerId` (`{ id }` d'un personnage de la MÊME scène, `PERSONNAGES_DE_LA_SCENE`) surcharge le
  locuteur de session pour CE nœud seulement : permet d'ALTERNER les interlocuteurs dans une même
  conversation (ex. une tablée à plusieurs PNJ). Un nœud sans `speakerId` retombe sur la session.
- Le nom affiché = le `label` de l'entité résolue — jamais un
  champ `speaker` de texte (supprimé, #669).
- **Reprise** — `Dialogue.reprises` (`{ when, noeud }`, dans l'ordre) dit où la conversation s'ouvre : au nœud de la
  première reprise vraie, sinon à `start` (MyEdO/game#7827). À l'intérieur d'un nœud, `DialogueChoice.when` garde ou
  retire une réponse (`src/scenes/test-scenarios/dialogue-multi.ts`).
- **Réponse qui coûte** — `DialogueChoice.price` (`{ montant, payeur }`) et `note`, ce qu'on y risque ou y gagne, écrit
  sous la réponse.
- **Coop** — un dialogue est une décision de GROUPE (jeton d'exploration unique) : le choix `dialogue.reponse` et
  `cliquerLaCase` sont réservés au siège hôte/MJ (`netOwnership.intentAllowedFor`), les
  autres sièges LISENT. Un Test social DÉCLENCHÉ depuis un choix reste arbitré normalement par le
  propriétaire du héros testeur (`openSkillTest`→étape `testDeScene`→`modalArbiter`).
- **Ce que la réponse ANNONCE est DÉRIVÉ, jamais écrit** (#1869) — la fenêtre rend
  « `N. [Compétence — Difficulté] libellé (coût)` » : le NUMÉRO est le rang de la réponse dans la
  liste VISIBLE (une réponse masquée par son `when` ne prend pas de numéro, et la touche 1-9 adresse
  ce rang-là), le TAG vient du `flow` de la réponse (`testAnnonce`, `src/noyau/dialogue.ts` : nœud
  `test`, ou effet `extendedTest` — qui ajoute son DR cumulé), et la PUCE de coût vient de son `price`
  (`Coins`). **N'écris JAMAIS la Compétence, « (Test de …) » ni le coût (« — 4 pa », « (4 sous) »)
  dans le `label`** : la mention ment au premier changement de flux ou de prix, et le joueur la lit
  deux fois. Garde ABSOLUE : `src/scenes/dialogue-label-sans-test.test.ts`. Le `label` du
  `FlowTest`, lui, NOMME légitimement la fenêtre de jet (« Intuition — quelque chose cloche »).
- **SESSION de conversation** — chaque ouverture pose un `dialogue.session` monotone
  (`ouvrirDialogue`), recopié sur chaque tour archivé : c'est LUI qui regroupe une conversation à la
  relecture. Deux visites au même PNJ sont donc deux conversations distinctes, rien à authorer.

### 9ter. Choix gatés sur le GROUPE (`when` skill/career/species/status, #711)

Un `DialogueChoice.when` accepte, en plus des kinds génériques (§9), 4 kinds PARTY-LEVEL — vrai si UN
héros VIVANT du groupe (`who: 'any'`, défaut) ou TOUS (`who: 'all'`) satisfont la condition
(`evalCondition`, `src/engine/conditionsDuFlux.ts`) :

- `{ kind: 'skill', id, spec?, advances? }` — un héros possède la Compétence `id` (`spec` éventuelle,
  ex. Langue) avec au moins `advances` avances (défaut 0 = simple possession).
- `{ kind: 'career', id }` — un héros exerce la carrière `id` (`Combatant.career`).
- `{ kind: 'species', id }` — un héros est de l'espèce `id` (`Combatant.species`, id de `species.json`).
- `{ kind: 'status', atLeast }` — un héros a un Statut (LDB 08) au moins `atLeast`, objet d'ids
  `{ tier: 'argent', standing: 2 }` (`statutSchema`, `statusMeets` de `src/engine/social.ts`).

Un Test du flux dit à qui il s'adresse par `vsStatus` et `vsGroups` ; ses `modificateurs` lisent alors l'interlocuteur
par deux Conditions, refusées partout ailleurs :

- `{ kind: 'ecartAvecLInterlocuteur', ecart, op, value }` — l'écart de Statut du testeur, positif quand il est au-dessus :
  `echelon` va de −2 à 2, `statut` vaut 1, 0 ou −1. Un testeur sans carrière la rend fausse.
- `{ kind: 'interlocuteur', groupes }` — l'interlocuteur est de l'un des Groupes.

Un établissement de la carte (`PlaceService.echelon`) dit l'Échelon des gens qu'il sert. Dans sa scène (`PlaceService.scene`),
`{ kind: 'compare', subject: { who: 'target', ecartAvecLeLieu: 'echelon' }, op, value }` lit l'écart d'un personnage
avec lui : −2 pour un Bronze dans un lieu Or. Fausse dans une autre scène, ou si l'établissement n'a pas d'Échelon.

Les gens de cette scène dont la carrière est à l'Échelon de l'établissement accueillent aussi chaque héros selon l'écart de
Statut (GMB 33 l.19-43) : un cran, Préjugé ; deux, Animosité ; trois, Haine, qui refuse parole et commerce. La fiche du lieu le
dit avant qu'on entre. Quatre champs le règlent :

- `echelon` : l'Échelon des gens du lieu. Sans lui, aucun accueil ; `validateScene` signale une scène où personne ne l'a.
- `savoirVivre` : le Groupe social dont on y parle l'étiquette (`nobles`, `criminels`…). Un cran de plus pour qui n'a pas ce
  Savoir-vivre.
- `habitue` : une Condition jugée sur chaque héros. Vraie, on l'y connaît, et son écart ne compte plus.
- `accueil` : une autre table d'accueil de `tables.json` (`nature: 'accueil'`) que `accueil-selon-le-statut`.

`vsStatus` suffit à compter les effets du Statut du livre (règle `statut` de `regles.json`) : aucun `modificateurs` ne les
recopie. En 5e, `{ kind: 'environnement', est: 'sauvage' }`, l'environnement que déclare la scène, retire à un Échelon Or
son Avantage à l'Intimidation.

**Convention d'affichage** — un choix gaté par un `when` de ce type se PRÉFIXE dans le `label` du
descripteur entre crochets, pour que le joueur voie POURQUOI ce choix lui est offert :
« **[Crochetage]** Forcer la serrure », « **[Halfling]** Se glisser par le soupirail »,
« **[Statut : Argent+]** Négocier d'égal à égal ». Le préfixe reste PROSE de fixture/campagne (pas de
mécanisme dédié de rendu) — voir le patron complet dans
`src/scenes/test-scenarios/98-conditions-etendues.ts`.

### 9quater. Persistance d'état des scènes au revisit (#707)

Quand le groupe QUITTE puis REVIENT dans une scène déjà visitée, ses mutations de jeu sont conservées
— une couche d'INSTANCE par `sceneId` (`sceneInstances`, posée par `quitterLaScene`, `src/noyau/entreeEnScene.ts`) capture le delta au
départ et le réapplique au clone frais du document à l'entrée (`quitterLaScene`). Le document projet
reste la SOURCE (rééditable) ; l'instance est superposée, sérialisée dans la save, répliquée en coop.

**Ce qui PERSISTE au revisit** : les entités RETIRÉES (décor `interact.consume` fouillé, PNJ tués en
combat), les portes/structures/tuiles OUVERTES/ABATTUES/EFFONDRÉES (flags de `scene.flags`), et les
fouilles non-consommées (flags `__fouille` globaux).

**Ce qui NE persiste PAS (limite ASSUMÉE)** : une entité SPAWNÉE au runtime (présente en jeu mais
ABSENTE du document authored) disparaît au revisit — un auteur qui veut un objet/PNJ persistant le
PLACE dans le document de scène, il ne le spawne pas. Patron de recette :
`src/scenes/test-scenarios/99-revisit.ts` (fouiller un coffre + ouvrir une porte, aller-retour de
scène, tout reste en l'état).

### 9quinquies. État magique d'une scène (`Scene.magie`)

`magie` déclare ce que le lieu fait à la magie : son palier de Saturation (`saturationLevelId`), ses Vents
dominants (`dominantWinds`, ids de `domains.json`) et ses phénomènes arcaniques (`phenomena`), paliers et
phénomènes venant de `src/data/arcane-phenomena.json`. D'un phénomène, `dr` retient une valeur de sa fourchette
(absent : la borne basse) et `ventsDeMagie` les Vents que le site réfracte. Chaque champ est facultatif ; un phénomène
inconnu, ou posé deux fois, est refusé au parse. À l'éditeur, il se règle à l'inspecteur de la scène.

```json
"magie": {
  "saturationLevelId": "elevee",
  "dominantWinds": ["feu"],
  "phenomena": [{ "id": "jonction-tellurique", "dr": 2 }]
}
```

`magieDuLieu` (`src/noyau/magieDuLieu.ts`) rend cet état tant que le groupe se tient dans la scène : ni la route, ni
l'écran d'un lieu, ni l'intermède ne portent la magie de la scène quittée. Un palier ou un phénomène que sa donnée
soumet à une règle optionnelle (`gatedByRule`) ne joue que sous elle.

Sous cette règle, le palier déclaré vaut au début de la campagne, puis `palierDuLieu` le fait avancer avec le temps, selon la
`saturation` des phénomènes du lieu : déclarez-les ensemble (une ligne de force naturelle le monte, une
artificielle le baisse ; un phénomène retient celle d'un autre par `saufAvec`, une pierre gardienne tait une faille du Warp). Le
temps ne mène jamais un lieu sous le palier Normale (valeur maison, VDM 85 l.9, VDM 87 l.9), sauf s'il est déclaré Basse et n'a
pas monté, ni au palier Corrompue. Une région déclare aussi sa `magie` (`magieDeLaRegion`) : le même calcul la fait
monter d'un niveau par an de plus (VDM 85 l.9), selon ses phénomènes et ceux des scènes de ses lieux ; elle vaut pour la scène qui ne
déclare pas l'axe.

## 10. Objectifs courants (`setObjective` / `clearObjective` / `engendrer`)

Réponse à « je fais quoi maintenant ? » (#238) : une PILE d’objectifs (`Jeu.objectives`), chacun à sa clé (porteur,
`id`) (`memeCleDObjectif`). Le porteur est la compagnie du héros qui porte le Flow (`porteurDuFlow`) ; la compagnie du
groupe, ou un Flow sans porteur, pose pour la partie. La vue de la partie est `objectifsDeLaPartie`.

- `setObjective { id, titre, desc, vers?, when?, poseur?, montantAuSolde?, auSolde?, pendantJours? } & ScheduleSpec` — pose OU met
  à jour (re-poser la même clé remplace l’objectif et le remonte en fin de pile). `titre` = nom court de l’affaire, que
  le rail du carnet affiche (`Objective.titre`) ; `desc` = consigne joueur verbatim, son récit (`Prose`-safe : pas d'id de
  code ni de réf RAW brute). `vers` : le lieu et la personne (`{ lieu, qui? }`) où il mène, que l'écran propose de rejoindre
  puis d'aborder. `when` : soldé, atteint, dès que vraie au contexte de son porteur. Une `ScheduleSpec`
  optionnelle (#668) pose `Objective.deadline` (minute absolue) : passée, l’objectif échoue. `poseur` (`{ faction }`,
  résolu quand l’Effet s’applique en la compagnie de cette faction qui se tient au lieu de la compagnie du porteur,
  `compagnieDeLaFactionAuLieu` ; sans elle, l’Effet se refuse et ne pose rien) et `montantAuSolde` (formule sans tirage,
  résolue au même moment) : ce que le porteur reçoit au solde atteint, débité du poseur à hauteur de ce qu’il a
  (CRB 101 l.5, maison) ; sans poseur, crédité sans débit. `pendantJours` (refusé sans `when`) : `when` doit être
  vrai à chaque relecture depuis au moins ces jours avant le solde ; une relecture fausse, ou re-poser l’objectif,
  remet la tenue à zéro (`Objective.tenue`). Une compagnie de l’IA dont l’objectif a pour `when` une `position` y
  marche et y reste (but `defendre`).
- `clearObjective { id? }` — solde l’objectif `id` du porteur du Flow (`porteurDuFlow`, la partie pour le groupe) et celui du
  héros qui le porte, ou tous ceux du premier si `id` absent ; ceux d’un autre porteur restent.
- `setObjective { …, secret: true }` — un objectif secret (#5278). Posé par le Flow d’un héros, il lui appartient, et le seul
  siège qui le tient le voit : au carnet, à la scène, au récap, dans l’instantané de la coop (`objectifsEnVue`, `vueDuSiege`,
  `src/noyau/objectifsSecrets.ts`). Sans héros, il est à la partie, et seules les autres bandes l’ignorent. Sa pose, son solde et sa paie
  ne le nomment pas au journal. Pour que chaque joueur tire ou choisisse le sien : un nœud `choix` à `chacunParmi`, dont
  chaque option pose l’objectif ; les options offertes se voient de tous, ce que chacun prend non.
- `revelerLesObjectifs { id? }` — lève le secret, de la pile comme des soldés, et le dit à tous : l’objectif `id`, ou tous. Il se
  place où l’auteur veut, sous une Condition au besoin. Le récap d’une bande révèle d’abord les siens, et ceux de tous quand il ferme la partie.
- `engendrer { generateur, entityId?, lieu?, des?, relance? }` — tire une à une, à la porte des jets, les étapes d’un générateur composé
  (`generateurs.json`, `noyau/engendrer.ts`, MyEdO/game#7489) ; la suite du Flow attend la dernière. Sortie « affaire » :
  un objectif d’`id` celui du générateur, `titre` son libellé, récit chaque étape et sa rangée, dés gardés
  (`Objective.tirage`) ; un nouveau tirage la remplace, `clearObjective` la solde. Sortie « PNJ » : `entityId`, exigé par elle seule,
  nomme le personnage de la scène réécrit au profil tiré (`avecLePnj`), dont la fiche gardée s’oublie ; l’Effet se refuse
  s’il est absent, hébergé (`pnjsHeberges`) ou si une rencontre est engagée. Sortie « établissement » : `lieu` désigne
  celui qui se réécrit, ou le lieu qui en reçoit un neuf, par défaut celui du groupe. `relance`, une liste d’étapes, garde le
  tirage de l’établissement et ne rejette que leurs dés ; l’offre d’un établissement l’écrit sans `lieu`, que sa prise remplit.
- `engagerAGages { personne: { profil, carriere, niveau } | 'expert' }` — engage la personne dans la compagnie qui prend l’offre, une
  semaine de gages d’avance (`recruterLeHeros`, MyEdO/game#7489), à la carrière de l’édition de la partie, sous un nom tiré de
  sa race. L’offre montre ses gages et se refuse avec la raison du recrutement : groupe plein, bourse trop courte. Prise à un
  établissement, qui remplit `lieu` et `compagnie`, elle fait partir la personne : l’étape de générateur qui l’amenait
  n’apporte plus rien (`tirage.parties`) jusqu’à sa relance.
  `personne: 'expert'` engage l’expert que connaît le héros qui joue l’Effet (`Combatant.expertConnu`), sous son nom et le même
  id d’un engagement à l’autre ; l’Effet se refuse s’il n’en connaît aucun, ou si l’expert est déjà placé.

La relecture (`relireLesConditionsDEtat`) suit chaque verbe : atteint, puis échéance passée ou porteur absent (échoué).
La pile TRAVERSE les scènes (persistée hors `stateFields`, comme `flags`) et n'est vidée qu'en nouvelle partie
(`lancerLaScene`). Chaque solde se dit au journal : en fait du tour sous un tour de campagne ouvert, en ligne sinon. Une
offre d’établissement `exclusif` se refuse tant qu’un porteur tient un objectif que pose son Flow (#7017).

### 10bis. Échéances (`ScheduleSpec`, `delayedEffect` & `setObjective`)

`ScheduleSpec` (`src/engine/clock.ts`) est le vocabulaire UNIQUE d'échéance, partagé par `delayedEffect`
(déclenche un `Flow` à l'échéance) et `setObjective` (pose `Objective.deadline`, l’échéance de l’objectif). Résolu
en minute absolue par `scheduleAt(now, spec, cat)` sous le catalogue de la partie. Priorité `atDate` > `afterDays` > `afterMinutes` >
`atHour`/`atMinute` seuls (prochaine occurrence) :

- `afterMinutes` — dans N minutes depuis maintenant.
- `afterDays` (+ `atHour`/`atMinute` optionnels, défaut minuit) — dans N jours, à l'heure dite.
- `atDate: { annee?, jour: { mois, jour }, heure?, minute? }` — date impériale ABSOLUE ; `annee` absente = année
  courante de la partie. `jour` est le jour du calendrier (`jourDuCalendrierSchema`, `grammaire/valeurs/plages.ts`), refusé au
  parse hors du calendrier de la partie ; ⚠ `mois` est **0-based** (index dans la collection `calendarMonths` du
  catalogue de la partie) — utiliser le formulaire de l’éditeur pour la saisie.
- `atHour`/`atMinute` seuls (aucun autre champ) — prochaine occurrence de cette heure du jour.

Une échéance déjà passée à la pose (date antérieure, ou `afterDays:0` avec l'heure du jour déjà écoulée)
donne `executeAt <= now` : ce n'est PAS une erreur — l'effet/l'objectif tire au tout prochain
`avancerLeTemps` (repos, voyage, avance de temps), comme tout `delayedEffect` en retard.

Un `delayedEffect` programmé avant que d'autres joueurs tiennent une bande est à toutes les bandes ; programmé ensuite, il
n'est qu'à la bande qui l'a posé, et joue pour elle à son heure (`avecLaMinuterie`, `src/noyau/bandesDeJoueurs.ts`).
Une op `delayed` vise son héros et joue à son heure (`scheduleDelayedOps`,
`src/noyau/effets/echeances.ts`).

À la place d'une échéance d'horloge, `delayedEffect` porte `auProchainInterlude: true` : son `flow` se joue à l'ouverture de
l'interlude suivant, porté par le héros qui a pris l'offre, sinon par le meneur qui l'a payée. L'aide d'un mercenaire à une
Activité s'écrit ainsi : une offre à prix, ce `delayedEffect`, puis `seFaireAider { carriere, aide }`, dont l'`aide` joue l'op
`modificateurDActivite` (`once`). La Conscience professionnelle de l'employé se tire d'abord (règle optionnelle
`conscience-professionnelle`).

L'Activité que le mercenaire mène à la place du héros s'écrit de même : une offre à prix, ce `delayedEffect`, puis
`confierUneActivite { activite, executant: { profil, carriere, niveau }, revers? }`. L'exécutant jette le Test de l'Activité,
sa Difficulté jugée sur lui ; les conséquences vont au héros qui a payé, sans qu'il dépense d'Activité. `revers` se joue après
elles au même jet, ses Conditions `maladresse` et `slThreshold` le lisent, il ne porte aucun Test et ne suit pas un Test secret. L'Activité doit porter un
`flow` d'un seul Test, sans choix à la composition, et être de l'édition du héros : l'offre se refuse sinon avant le paiement.

### Mener une intrigue (`setObjective.intrigue`, `intriguer`)

Une intrigue amène un PNJ à adopter une idée (HEPG 51). Elle s’écrit entière en donnée : un objectif la porte, des Effets la
jouent, une Condition la lit. Exemple joué : `src/scenes/test-scenarios/intrigue-de-salon.ts`.

```json
{
  "type": "setObjective", "id": "laissez-passer", "titre": "Le laissez-passer", "desc": "Convaincre l’intendant de signer.",
  "when": { "kind": "intrigue", "objectif": "laissez-passer", "adhesion": { "id": "interet-passager" } },
  "auSolde": { "kind": "effet", "effet": { "type": "setFlag", "flag": "laissez-passer-obtenu" } },
  "intrigue": {
    "methode": { "id": "intrigue" }, "target": { "presetId": "intendant" }, "complexite": { "id": "mineure" },
    "leviers": [{ "id": "cherche-un-ami" }, { "id": "dettes", "inverse": true }],
    "cadres": [{ "when": { "kind": "flag", "expr": "fete" }, "dr": 1, "tactiques": ["charme"], "label": "Le vin coule" }],
    "demasque": { "kind": "effet", "effet": { "type": "setFlag", "flag": "intendant-averti" } }
  }
}
```

- `methode` : une entrée de `methodes-d-intrigue.json` ; les ids de `complexite`, de `leviers` et de `tactiques` sont les siens.
- `target` : un preset de `narratif.presetsPnj` ; sa fiche oppose les Tests que la cible jette.
- `complexite` : `mineure`, `moderee` ou `majeure`. Elle fixe le DR de l’adhésion, et change en cours d’intrigue.
- `leviers` : ce qui touche la cible, inconnu du joueur jusqu’à un acte qui le révèle ; son DR joue de toute façon.
  `inverse` : le levier agace, son DR se retranche.
- `cadres` : un DR sous une Condition, pour toutes les tactiques ou les siennes.
- `when` : l’adhésion qui solde. Sans lui, l’intrigue se conclut sans que l’objectif se solde.
- `demasque` : joué sur l’intrigant quand la cible le démasque ; l’objectif échoue, puis la méthode joue ses propres
  `demasque` (celle du livre entache la réputation).

**Les actes** se posent où le joueur les trouve, dialogue, action de scène ou offre de lieu, par l’Effet
`{ "type": "intriguer", "acte": { "id": "persuader" }, "objectif": "laissez-passer" }`. Sans `objectif`, l’acte joue l’intrigue
ouverte, au choix du joueur s’il y en a plusieurs. L’acte porte son refus (aucune intrigue ouverte, délai, réponse
attendue) : l’offre n’a pas à le redire par un `when`. En jeu : `observer`, `se-renseigner`, `persuader`, dont la réponse tombe
au bout de deux jours, et `sonder`, tant qu’elle se fait attendre.

**La Condition** `{ "kind": "intrigue", "objectif"?, "acte"?, "adhesion"?, "complexite"? }` est vraie d’une intrigue ouverte où
l’acte se joue maintenant, où l’adhésion et la complexité atteignent au moins celles qu’elle nomme.

**L’interlude** : rien à écrire. Tant qu’une intrigue est ouverte, chaque héros y prend un acte en Activité, réponse comprise ;
« Calomnier » et « Redorer sa réputation » ne se jouent que là. Un jeu sans interlude ne lève pas une réputation entachée.

**Au lieu, sous un tour de campagne** : une offre qui pose un objectif et porte un `when` est un contrat que les compagnies de
l’IA prennent (`estUnContrat`, `src/noyau/lieuFlow.ts`). L’offre d’une intrigue s’écrit donc sans `when` ; c’est le service qui se ferme,
par le drapeau que posent `auSolde` et `demasque`.

**Une seconde méthode** est une seconde entrée de `methodes-d-intrigue.json` (schéma :
`src/data/schemas/defs/regles/methodes-d-intrigue.ts`) : ses complexités et ses adhésions dans l’ordre, ses tactiques et leurs Tests, ses
leviers et ses complications en rangées qui couvrent le d100, son rival, ses actes et leurs issues par DR, ses ops de
démasquage. Deux tactiques ne partagent pas un Test, et chaque DR d’un acte ouvre une seule issue. Aucun code ne nomme un
acte, une tactique ni un levier. Exemple complet : `src/engine/methodeDIntrigueDeTest.testkit.ts`. Un acte se joue à l’interlude quand une
Activité de `activities.json` porte son Effet `intriguer`, sur le modèle d’`intrigue-observer`.

## 10ter. Bloc narratif (`narratif`, paquet auto-suffisant #765)

Un paquet de campagne porte un bloc `narratif` (frère de `scenes`/`worldMap`, au NIVEAU
projet — jamais per-scène), typé `NarratifBlock` (`src/data/schemas/defs-scenes/narratif.ts`) :

```
narratif: { affaires: Affaire[]; indices: Indice[]; presetsPnj: PresetPnj[]; objets: z.output<typeof trappings.entreeEmbarquee>[];
            etats: EtatNarratif[]; ambitions: Ambition[]; clotures: ClotureBlock[]; documents: DocumentNarratif[];
            origines: Origine[]; ouverture?: OuvertureBlock; ecartes?: EcartDeFiche[] }
```

- **`affaires`** (`Affaire`) — fils d'enquête ; **`indices`** (`Indice`, `kind: 'indice' | 'rumeur'`)
  rattachés à une affaire (`affaireId`), révélés par `stades` et recoupés par `refs` (ids d'autres
  indices) ; l'ORDRE de `stades` fait sens — des paliers : le stade courant d'un indice est le plus
  avancé atteint, jamais un recul, et un stade antérieur lu après coup s'ajoute à son historique
  (`revealClue`, `src/noyau/monde/clues.ts`) ; un stade (`IndiceStade`) porte sa `prose` (verbatim quand `source` est posé, maison sans), un `documentId` (id d'un
  `narratif.documents`, #679), ou les deux — au moins l'un ; **`presetsPnj`** (`PresetPnj`) — PNJ
  pré-composés (`base` = `ref('creature')`, la créature globale surchargée par `profil`/`appearance`) ; **`objets`**
  — possessions propres à la campagne, chacune avec un profil fixe. L’entrée embarquée de
  `src/data/schemas/defs/objets/trappings.ts` conserve son enveloppe, sa source et ses affinages dans la portée du projet.
  Le catalogue global porte les variantes réglées et les Atouts au choix. **`documents`** (`DocumentNarratif`,
  `{ id, titre, prose, source? }`, #679) — les documents remis au joueur, `prose` en Markdown VERBATIM
  (règle 5), non vide ; **`etats`** (`{ id, label, source?, maison?, forme }`, #2539) — les états de campagne
  (§ 9), provenance `source` (le passage qui pose l'état) OU `maison` (sa raison), exigée comme celle
  d'un billet (`refuserSansProvenance`), `forme` ∈ `heros { identite? }` | `enum { valeurs }`.
- **Ambitions** (`Ambition`) — chacune a sa `sorte` (`sortesDAmbition.json`), sa `target` quand la sorte fait tenir un
  Trait, et ses `etapes`, franchies dès que leur Condition `when` est vraie. `heritiers` (`{ when, target }`, dans
  l'ordre) dit qui succède à la Cible. La Condition `abattu { target, min? }` compte les adversaires que le groupe a mis
  hors de combat ; quand une étape l'attend de la Cible, chaque héritier doit avoir la sienne. Les ops
  `accorderUneAmbition` et `accomplirUneAmbition` donnent une place de plus au carnet et règlent la plus ancienne.
  Une Ambition à long terme commence vague et se précise : l'Effet `poserAmbition` la pose, et `ambitionQuittee` nomme
  celle qu'elle remplace, une envie devenue projet (MyEdO/game#7827).
- **Origines** (`Origine`) — comment commence la partie d'un personnage (MyEdO/game#7827, fiche
  `user-doctrine-origines-et-ambitions`) : son récit, le lieu où elle
  commence, l'accès qui la réserve à une race, une Carrière ou un Statut (`when` et la raison du `refus`), ce qu'elle dit
  de plus à tel personnage (`selonLePersonnage`), et le premier objectif qu'elle pose (`flow`). Le joueur la choisit après
  son personnage, parmi celles qui lui sont ouvertes. L'Ambition à long terme ne s'y pose pas : elle se dit en jeu.
- **Manuel** (`scripts/docs/manuel/`, `npm run manuel:construire`) — le livret du joueur et la solution complète, tirés du
  paquet : lieux, gens, origines, affaires, et chaque conversation réponse par réponse. Une marque attendue que rien ne pose
  arrête la construction en se nommant.
- **Le métier reconnu** — sous la règle `avancement-reconnu-en-jeu`, un niveau de Carrière ne se prend qu'une fois ouvert
  par l'op `ouvrirLePassage`, que joue quelqu'un du monde devant ce que le groupe a fait : le niveau suivant de sa
  Carrière (`classes` la réserve à des Classes), ou l'entrée dans une autre (`carrieres`). Les PX et les cases à cocher
  restent dus. Chaque Classe de héros jouable trouve quelqu'un qui la reconnaît (MyEdO/game#7827).
- **Les nouvelles** — un nœud de dialogue qui porte `nouvelles` (`places`, `routes`, `travail`) fait raconter à son
  interlocuteur, après sa réplique, les deux derniers faits du monde sur ces sujets (`src/noyau/nouvelles.ts`), ou dire
  qu'il n'y en a pas. La réplique (`desc`) n'est alors qu'un geste ou une entrée en matière ; ce que le groupe a fait, ce
  qui s'est passé où il se tient et un lieu qu'il ignore ne se racontent pas (MyEdO/game#7917).
- **Le mensonge** — un nœud de dialogue qui porte `mensonge` est une réplique que son interlocuteur sait fausse : la Prière
  « Justice aveugle » le dit à qui sonde cette personne (op `reveler`, champ `mensonge`).
- **Le caractère d'un compagnon** — sous la règle `caractere-des-compagnons`, qui s'engage à gages arrive avec un trait et
  une manie, et connaît un autre engagé du groupe (`src/noyau/caractereDesCompagnons.ts`). Une personne de la scène que l'on
  peut engager porte le sien : `tirage`, le générateur `caractere` et ses dés ; montrée sans son nom, l'Effet
  `engagerAGages { personne: { entite, nom } }` dit celui sous lequel elle s'engage (MyEdO/game#7915).
- **Registres.** Les listes à `id` du narratif sont déclarées UNE fois, dans `REGISTRES_NARRATIFS`
  (`src/data/schemas/defs-scenes/registres-narratifs.ts`) : schéma (unicité inter-registres,
  anti-collision globale), résolveur (`resolveursDuNarratif.ts`), narratif vide (`emptyNarratif`) et éditeur la
  lisent. Un registre de plus = une ligne de cette table.
- **Références d'une entrée.** Une entrée d'un registre est désignée par les clés de `REFERENCES_NARRATIVES` et par
  les sites de la portée qu'ouvre la racine du projet sur sa collection (`sitesDeLaPortee`, lu par
  `src/noyau/narratifEdit.ts`). `OBJETS_DU_PROJET` admet les objets possédables de `narratif.objets` dans
  `giveTrapping.trappingId`, `apparencesObjets`, l'inventaire d'une entité, la dotation directe du profil
  d'un preset et la silhouette fixe `grantWeapon.objet`. Une arme de campagne maniable sans poste peut
  désigner un autre objet du projet dans ses effets de touche, de critique et de fin d’attaque. Les opérations des
  flux de consommation et des effets d’un objet porté ou tenu peuvent aussi désigner les objets du projet, selon les
  fenêtres que leur chemin de jeu ouvre. Un effet facultatif qui désigne un objet du projet passe par une fenêtre de
  choix. Un flux qui accorde une attaque gratuite admet ces références à la touche ou quand son porteur est chargé.
  Saisissez l’enjeu de chaque Test de consommation ou d’effet porté d’un objet du projet. Les passifs gardent les
  références du catalogue, comme les choix et lots de dotation. Les effets de navire et l'opération `provisions` prennent leurs vivres dans la liste
  `longsVoyages.vivresDeCale` de `sea-navigation.json`.
  Renommer met à jour les valeurs et les clés de record à leur rang. Le retrait est refusé tant qu'une
  référence désigne l'entrée et le refus indique ses lieux. À l'éditeur, chaque
  registre créable (`RegistreCreable`, objets compris) se liste à la zone Logique, se crée par son corps neuf
  (`CORPS_NEUFS`, `src/noyau/sceneEdit/surLaCarte.ts` ; un objet naît sans `source`, que son schéma dit absente) et s'édite par
  le formulaire tiré du schéma de son entrée (`FORMULAIRES_DES_REGISTRES`, `src/noyau/porteursDuProjet.ts`).
- **Remettre un document.** L'Effect `{ type: 'document', documentId }` désigne une entrée de
  `narratif.documents` ; `apply` la résout (`documentDuNarratif`) et ouvre la modale `DocumentModal`
  (`store.document`, qui porte `documentId` : sa prose est nommée par les identités, § 9). L'Effet est
  SUSPENSIF : la suite du Flow attend la fermeture (`fenetreFermer('document')`), si bien que deux documents remis
  à la suite se lisent l'un après l'autre (EDO 16 l.15-21). Toute remise passe par `remettreLeDocument`, qui
  l'estampille (`document.remise`) ; le document traverse les scènes jusqu'à sa fermeture. En coop, seul
  l'hôte ferme et rejoue la suite ; l'invité masque cette remise. Un id inconnu n'ouvre rien
  (avertissement console), la suite se joue.
- **Frontière RÉFÉRENCE vs NARRATIF.** Le narratif RÉFÉRENCE la règle globale (`src/data`) PAR ID
  (`base` → `{ id }` d'une entrée de `creatures.json`), il ne la copie PAS et n'entre JAMAIS dans `src/data` global : c'est
  du contenu EMBARQUÉ dans le JSON, révélé seulement en jeu. `narratifSchema`
  (`src/data/schemas/defs-scenes/narratif.ts`, composé par `projetSchema`) garde cet invariant
  fail-fast au parse : aucun id narratif ne peut collisionner avec un id global (créature/possession),
  `refs`/`base` doivent résoudre, ids internes uniques.
- **Références narratives : UN visiteur.** `sitesDuProjet` (`src/data/schemas/defs-scenes/refs-narratives.ts`)
  énumère chaque clé de `REFERENCES_NARRATIVES` (`affaireId`, `indiceId`, `presetId`, `documentId`, `etat`)
  et chaque sous-référence (`SOUS_REFERENCES` : le `stade` d'un `indiceId`, la `value` d'un
  `etat`), à son chemin complet : entités de scène (`presetId`), chaque site de
  Condition et d'Effet du paquet par l'énumérateur unique `sitesDuPaquet`
  (`src/data/schemas/defs-scenes/sites-de-paquet.ts` : `when` des déclencheurs, évènements de Round, choix, lieux, routes et
  clôture ; racines de Flow — déclencheurs, actions d'entité, choix de dialogue, `onVictory`, `onDefeat`, `auRound` — avec leurs
  `si`, `when`/`difficultyBy` de `test`, feuilles et Flows portés ; `crossTest` et `roundTest` des zones ; périls de
  route), `indices[].affaireId` et `stades[].documentId` du narratif. Une référence `etat` est en outre
  confrontée à la forme de son état (`fautesDUsageDEtat`). Tous ses lecteurs le partagent : la FK de `projetSchema` (`refsNarrativesPendantes`, scènes
  et carte), le raffinage de `narratifSchema` (références internes au narratif), le contrat des
  scénarios de test (`scenarios-contrat.test.ts`) et l'éditeur (`referencesA`, `renommeRef`). La faute
  nomme son chemin : id vide chez un porteur qui EXIGE la référence (Effect, indice) → « aucun
  document choisi » (« aucun indice », « aucune affaire » — `aucunDe`, `registres-narratifs.ts`) ; id
  vide chez un porteur où elle est FACULTATIVE (entité, #1882 ; stade d'indice) → une absence, dont
  le schéma du porteur juge seul la forme ; id inconnu → son registre ; sous-entrée inconnue → son entrée
  (stade → son indice, valeur → son état).
- **Identité (à plat).** Le paquet porte aussi son identité de campagne (`ProjectIdentite`,
  `src/noyau/documentDeProjet.ts`) — champs PLATS à la racine du document depuis #1467 L1b, sans poche
  intermédiaire : `id`/`label`/`versionContenu` forment un trio TOUT-OU-RIEN, `icon`/`desc`/`auteur`
  sont optionnels. `versionContenu` est le numéro de CONTENU de l'auteur ; le document ne porte aucun
  numéro de FORME. Identité pour la bibliothèque (#766), REQUISE par la porte : un document sans
  `id`, `label` ou `versionContenu` est refusé en nommant le champ (#1552,
  `src/data/schemas/defs-scenes/projet-schema.test.ts` cas (d bis)).
- **Forme.** `projetSchema` (`src/data/schemas/defs-scenes/projet.ts`) est le SEUL contrôle de forme du
  document : aucun numéro de version, aucune migration de chargement — un document d'une autre forme est
  REFUSÉ par `parseProject` (`ProjetRefuse`, cause `schema`, rapport zod), et une scène d'autosave par
  `parseSceneDeProjet` (#2404, décision utilisateur du 2026-10-05). La fabrique UNIQUE du document est
  `documentDeProjet` (`src/noyau/documentDeProjet.ts`) : l'éditeur y passe, et les générateurs y délèguent par
  `projectDoc` (`projets/jeu-de-role/campagnes/lib.mjs`). Les paquets committés (corpus `listerProjetsLivres`,
  `scripts/guards/lib/projetsLivres.mjs`) sont produits par le `generate.mjs` de leur dossier, sauf les manuscrits, sans générateur voisin
  (`estManuscrit` du même module) — « La Diligence »
  (`projets/jeu-de-role/campagnes/diligence/diligence-projet.json`, doctrine `user-doctrine-campagne-jamais-generee-par-script`) ;
  tous passent `parseProject` et `validateScene` en CI (`projets/jeu-de-role/suites/bundled-projects.test.ts`).
  Un Effect `document` désigne son entrée du registre `narratif.documents` par `{ documentId }` (#679).
- **Éditeur.** Ouvrir le narratif puis les documents. Le formulaire édite le titre,
  le texte Markdown et la source. Dans un stade d’indice, le champ « Document croisé » choisit le
  `documentId`. La prose du stade devient alors facultative.
- **Renommer, retirer une entrée.** L'éditeur reçoit le PROJET entier (`ProjetEdite` : scènes, carte,
  narratif ; `Editor.poserProjet` ne repose que les racines changées). Renommer l'id d'une affaire, d'un
  indice, d'un stade, d'un document ou d'un PNJ le PROPAGE à toute référence du projet (`renommeRef`,
  copie des seules racines touchées) ET à tout l'historique d'annulation de la scène active
  (`reecrireHistorique`, `useSceneHistory.ts`), sans poser d'instantané : annuler ne ramène jamais
  l'ancien id. Retirer une entrée (ou un stade) que le projet désigne encore est
  REFUSÉ (`GatedAction`) ; la raison nomme les lieux qui la désignent (« Encore désigné par : scène
  « Le relais », indice « La lettre » — … »).
- **Choisir une référence narrative.** Le formulaire de l’éditeur présente les entrées
  du registre du projet, par exemple `documentId`, `indiceId` ou `presetId`. Les propositions
  tiennent compte du contexte (`REFERENCES_NARRATIVES`). Une édition de catalogue ne propose que
  les effets que son schéma autorise.
- **Relire au Carnet.** Le carnet d’enquête rend le document croisé par le stade d’indice.
- **Instancier un PNJ nommé dans une scène (`presetId`, #671).** Une `SceneEntity` (ou un `AuthoredEnemy`
  terse) porte `presetId` = l'id d'un `narratif.presetsPnj`. Présent, l'entité est INSTANCIÉE
  « base globale + surcharges du preset » (jamais depuis son corps ou `statblock`) : `resolvePresetCreature`
  (`src/noyau/monde/resolveursDuNarratif.ts`) résout le preset, `mergeCreatureProfile` fusionne `base` (`findCreatureById`)
  et `profil` AU NIVEAU CHAMP (`char` par caractéristique ; `skills`/`talents`/`traits`/`spells` remplacés
  en bloc si présents). Au spawn de rencontre (`combat/ouverture.ts`), la créature mergée et l'apparence du preset, surchargée champ par champ
  par celle de l'entité (`porteurDeFiche`), sont passées à `spawnEnemy` (canal `{ presetCreature, presetId }`, l'id du preset restant au porteur de fiche du combattant). Couche non chargée / preset irrésoluble → `FicheAbsente`
  (`src/noyau/monde/sceneNpc.ts`, #1882), jamais un PNJ générique. `parseProject` valide fail-fast (le visiteur des références
  narratives, ci-dessus) que tout `presetId` de scène résout un preset déclaré. Curation (#680) : un profil imprimé
  partagé par plusieurs PNJ = UN preset ; un statbloc complet porte `optionals: []` ; sa prose est une
  ADRESSE (`profil.descRef`, dérivée par `judge`, `scripts/source/derive-decoupes.mjs`) dans le livre de
  `source`, jamais le texte recopié.
- **Tirer les Caractéristiques d'un personnage à la pose (LDB 77 l.107, #3710).** Dans l'inspecteur,
  ouvre l'onglet Combat et ajoute au besoin le rôle au combat. Le réglage « Caractéristiques aléatoires »
  écrit `combat.randomChars` sur la pose, qu'elle porte une carrière, un préréglage ou un statbloc.
  Pour convertir les réglages de pose d'un ancien export avant de le réimporter, joue
  `node scripts/campagne/migrer-caracteristiques-de-pose.mjs < ancien-projet.json > projet-migre.json`.
- **Porter un PNJ à une carrière (`carrieres`, #773, `EDO 79 l.13-17`).** Une `SceneEntity` personnage dont le corps
  est une créature du bestiaire (`creature`), sans `statblock`, `presetId` ni `appearance.tenue`, porte `carrieres`, un record
  ordonné carrière → Niveau atteint dont la dernière clé est la carrière actuelle. Elle porte aussi, par carrière,
  `talentsDeCarriere` et `competencesDeCarriere` (refs `{ id, spec? }` désignées par l'auteur), et `dotationsDeCarriere`,
  les choix de dotation de la carrière actuelle par adresse `dotation:<chemin>` sur ses Niveaux 1 à N, sans la Classe.
  `refusDuPnjDeCarriere` (`src/data/schemas/defs-scenes/scene.ts`) refuse au parse ce que les Niveaux atteints n'offrent
  pas. Au spawn, `ficheDuCorps` (`src/noyau/monde/spawn.ts`) applique `porterAuParcours` (`src/engine/pnjDeCarriere.ts`) :
  le +5 par Niveau, un Talent par Niveau, les dotations matérialisées en objets réels. L'inventaire d'auteur s'y ajoute,
  et ce que l'auteur fait porter ôte la dotation qui chevauche. Ce que l'auteur laisse libre est tiré de la graine,
  l'id de l'entité. Ces champs s'éditent dans la section « Carrières » de l'inspecteur (`src/hote/editeur/`).
  Au spawn, le PNJ de carrière qui ne porte pas d'argent tire sa bourse (`argentDuPnj`, `EDO 79 l.36-40`) : les dés du
  tableau de `LDB 08 l.114-118` à son Statut (`richesseAuxFaces`), sans Test, à la graine de son id.
- **PNJ anonyme (#3712).** Un personnage sans `label`, sans `presetId` ni `statblock`, d'une fiche du bestiaire qui n'est
  pas un individu nommé (`named`) et dont l'espèce (`appearance.species`, sinon celle de la fiche) est d'une race jouable,
  porte un nom tiré de sa race et de son sexe (`appearance.sex`, sinon celui de la fiche, sinon masculin), et son âge, sa
  taille, ses yeux et ses cheveux (`tirerLesDetails`, `LDB 06 l.385-452`), à la graine de son id (`nomDEntite`,
  `ficheDEntite`, `src/noyau/monde/sceneNpc.ts`). Un `label` d'auteur prime. Une troupe (`poserUneTroupe`) donne donc des
  noms et des visages différents.
- **Prose adressée : forme dépôt, forme servie.** Sur le disque, un nœud adressé ne porte que `descRef` ;
  le plugin `wfrp:prose-source` (`scripts/source/prose-source-plugin.mjs`) matérialise son `desc` dans le
  module servi, pour tout document de `RACINES_PROSE` (catalogues ET projets livrés). `parseProject`
  refuse la forme dépôt (cause `prose-non-materialisee`, chemins nommés) : un lecteur Node d'un projet
  livré passe par `lireProjetLivre` (`scripts/source/projetLivre.mjs`). Au moment d’enregistrer,
  `texteDuDepot` appelle `projetVersDepot` (`src/noyau/documentDeProjet.ts`) pour ramener la prose et les ports
  par référence à leur forme canonique.

## 10quater. Cadre du chapitre : ouverture cérémonielle et fins (`narratif.ouverture` / `.clotures`, #717, #7432)

Deux clés du bloc narratif encadrent un chapitre. Sans `ouverture`, la campagne démarre directement sur
sa scène d'entrée ; à `clotures` vide, elle ne se ferme jamais.

- **`ouverture`** (`OuvertureBlock`, `src/data/schemas/defs-scenes/narratif.ts`) : `surtitre?`, `titre`,
  `sousTitre?`, `chapitre?`, `pitch` (Markdown), `source?`. `chargerLeProjet` la pose dans `pendingOuverture` **après** `lancerLaScene` (qui remet
  l'état à l'init), que tient la fenêtre `ouverture` (`src/noyau/modalArbiter.ts`). Le `pitch`
  est verbatim quand `source` est posé (règle stricte 5) ; sans `source`, texte maison (fiche `user-doctrine-regle-5-campagne-repliques-et-narration-maison`) ;
  affiché par l'écran `ouverture`. Un pitch sourcé se vérifie au fichier `Source/` — garde transverse sur tout paquet livré qui déclare un `source`
  (`projets/jeu-de-role/suites/bundled-projects.test.ts`, livre résolu par `books.json`), jamais à l'œil.
- **`clotures`** (`ClotureBlock[]`) : les fins de la campagne, chacune `id`, `when` (`Condition`), `pendantJours?`,
  `perdue?`, `titre`, `sousTitre?` ; la première atteinte dans l'ordre de la liste s'arme et reste due, sa condition retombée (`termeDUneBande`).
  À plusieurs joueurs, chaque fin se juge pour chaque bande : une fin `perdue` fait quitter la partie à la sienne,
  toute autre la ferme à tous, chaque bande gagnante ayant lu son récap. Elle se dit au point de vue de la bande par `lieuxTenus` et `membresVivants` sans
  `faction`, `membresVivants` à `rivales` (sans les compagnies qui gardent leur lieu, au profil sans `ordres`), et le tenant `factionDuGroupe`. À `pendantJours`, le `when`
  reste vrai à chaque relecture tout ce temps, sinon sa tenue repart de zéro (`relireLaTenue`, la règle des objectifs).
  Une fin due ou consommée arrête la partie : résoudre un tour de campagne se refuse. Le `when` est ÉVALUÉ
  au contexte HORS COMBAT (`condCtx`, `src/noyau/bourseFlow.ts`) — même sous-ensemble borné qu'un
  `when` de carte (`CONDITION_KINDS_CARTE`), sinon la Condition serait FAUSSE en silence. Il est relu
  à la fin de CHAQUE verbe de la partie (`relireLesConditionsDEtat` → `armChapterRecapIfDue`), jamais par un
  branchement chez un écrivain de fait : une clôture peut dépendre de l'horloge, du groupe ou de la bourse. Rien ne se
  relit tant qu'une affaire du tour attend son issue. « Plus tard » ajourne le récap (`recapAjourne`) jusqu'à
  l'intention suivante.
- **Le récap est une DIFFÉRENCE.** « Prendre la route » pose la borne `chapitreDepuis` (PX par héros,
  vivants, date) ; l'Effet `clearObjective` DÉPLACE désormais l'objectif soldé dans `objectifsSoldes`
  au lieu de le perdre. Le récap en dérive PX du chapitre, chronique, tombés en chemin et
  lieux révélés, puis sa validation (`fenetreValider('finDeChapitre')`) termine la séance (`terminerLaSeance`),
  sans fenêtre. Aucun journal parallèle n'est écrit. Les objectifs soldés d'un héros du groupe y sont, à son nom : les secrets de la
  bande se révèlent juste avant, ceux de tous quand sa fin ferme la partie.
- **`recits`** (`recitDeRangeeSchema`, `src/data/schemas/defs-scenes/narratif.ts`) : `rangee` (id d'une rangée de table),
  `prose`, `source?` ; quand le dé y tombe, la fenêtre dit ce récit à la place de la prose de la table, dont les effets
  restent les siens. Une rencontre de voyage dont le livre n'est qu'en VO y reçoit sa narration maison.
- **Édition.** À l'éditeur, narratif ouvert : l'`ouverture` à l'inspecteur, les `clotures` à la zone Logique
  (« Fins de la campagne ») — le cadre est de la DONNÉE de campagne, jamais du texte au catalogue i18n.

## 10quinquies. Lien aux fiches de dossier de chapitre (`couvre` / `narratif.ecartes`, #2290)

Une fiche de dossier de chapitre (`projets/jeu-de-role/dossiers/<ABBR>/<NN>.json`, schéma `ficheDeDossier` de
`src/data/schemas/source/dossier.ts`) nomme chaque entrée par un identifiant GLOBAL `<ABBR>-<NN>#<id>`
(`ID_D_ENTREE`). Le paquet de campagne CITE ces entrées ; la fiche ne connaît pas le paquet.

- **`couvre?: string[]`** (`couvreSchema`, `src/data/schemas/defs-scenes/communs.ts`) — les entrées de
  fiche que l'élément couvre, sans doublon. Porteurs : `Scene`, `SceneEntity`, `SceneEffectZone`,
  `Trigger`, `Dialogue`, `EncounterDef`, `MapPlace`, `MapRoute`, `PresetPnj`, `Indice`.
- **`narratif.ecartes?: EcartDeFiche[]`** (`ecartSchema`, `src/data/schemas/defs-scenes/narratif.ts`) —
  `{ entree, motif }` : une entrée de fiche que l'adaptation écarte, une fois, motif non vide.
- **Édition.** Dans l’éditeur, remplir `couvre` sur l’élément porteur et les écarts dans
  le narratif. Les entrées offertes viennent des fiches de dossier commitées.
- **État des lieux.** `npm run jeu-de-role:docs` rend sur la sortie standard, par fiche et par famille,
  chaque entrée couverte (par quel élément de quel paquet du jeu de rôle), écartée (motif) ou non couverte ;
  il lit les paquets que le script nomme dans `package.json`. Le lien posé dans l’atelier y entre dès
  « Enregistrer » (§1). `docs/projets/jeu-de-role/dossiers-de-chapitre.md` (GÉNÉRÉ, `npm run jeu-de-role:docs`) rend le même état
  des lieux sur le seul contenu du commun (`paquetsDuCommun`, les `.json` de `src/scenes/fixtures`).
  Garde : `projets/jeu-de-role/suites/dossiers-couverture.test.ts` — tout lien résout à une entrée de fiche commitée, aucune
  entrée n'est couverte et écartée dans le même paquet ; une entrée non couverte n'est jamais rouge.

## 10sexies. Cible d'individu d'un Trait psy (`@id`, #3045)

Un Trait psy ciblé vise un Groupe (id de `groups.json`) ou un individu (EDOC 078 l.31 ; LDB 21 l.75). Les
variantes que chaque type admet sont déclarées dans `psychology.json` (`targets`).

- **Statbloc d'une entité de scène** : l'`arg` du Trait (source `ciblesPsy`) écrit l'individu `@` + id d'entité,
  `{ "id": "haine", "arg": "@kirstin" }` ; un Groupe s'écrit par son id nu. C'est la seule pose d'un individu
  en donnée : les cas du livre sont tous des statblocs.
- **Op psy** (`beginPsych`, `grantPsychTrait`) : la Cible est un Groupe, `"target": { "id": "nain" }`, dans tout
  document. Seul un Sort vise une personne que son lanceur désigne au lancement : `grantPsychTrait` y porte
  `"envers": "personneChoisie"` à la place de la Cible (Colérique, VDM 63 l.78 ; `noyau/personneChoisie.ts`).
  Lectures adoptées à titre révisable (#3045) : deux personnes sont amies
  quand elles sont du même camp ; un lanceur que personne ne pilote désigne, dans le camp de la cible, la
  personne la plus proche d'elle, et prend le plus haut palier offert ; sans personne, le Trait reste sans
  effet ; hors combat, la cible est un héros du groupe.
- **Portée** : le personnage est une entité de la MÊME scène, `validateScene` refuse un id qu'aucune ne porte.
  Le Trait posé du catalogue `src/data` et la péripétie de route (`worldMap.routes[].perils`) refusent `@id`.
- **Affichage** : le nom de l'individu, à défaut « une personne de la scène », jamais son id.
- **Groupes du lieu** : `Scene.groupes` (ids de `groups.json` qu'un porteur déclare, champ « Groupes du lieu » du
  pli Scène de l'Inspector) fait de la scène la source de ces Groupes pour tout Trait psy qui les vise, en combat
  comme hors combat (`etiquetteDeScene`, `src/noyau/monde/porteurs.ts`).
- **Groupes d’une possession** : renseigner « Groupes de l’objet » sur sa fiche de catalogue ou dans les objets
  du narratif (`narratif.objets[].groupes`). Pour montrer une possession d’auteur sur un PNJ, la déclarer portée
  dans son inventaire. Quand la possession est en vue, ses Groupes sont une source de Psychologie dont les
  effets n’ajoutent aucun Groupe à son porteur (#3045, Q4).

## 11. Règles d'or

- **IDS partout** — `creature`/`skill`/`spell`/`inventaire`/`species`/`tenue`/`trappingId`/`factorId`/`role` sont
  des ids STABLES. Un libellé est un défaut silencieux (poison). Doctrine : AGENTS.md, encadré « id STABLE ».
- **Personne ne lit le journal** — tout dénouement pertinent est une surface VISIBLE au moment (dialogue,
  modale, effet à l'écran), le `journal` ne fait que rappeler.
- **Aucun texte technique dans un texte joueur** — un `node.desc`/`journal` est rendu VERBATIM par
  l’hôte. Écarter les identifiants de code et les tags d’auteur (`[INEXPRIMABLE]`), ni citation
  RAW brute (`MDG 72 l.40`). Les constats d'authoring vont dans un journal `docs/plans/`, jamais en jeu.
- **Prose = verbatim source, Markdown** (AGENTS.md règle 5) — jamais de reformulation ni de HTML. Exception
  du paquet de campagne : une réplique absente du livre s'authore maison, et une description destinée au MJ
  se reformule en texte lu à l'écran même quand le livre la porte — l'une et l'autre SANS `source`, et
  toutes deux passent devant un juge esprit (skill `adapter-une-campagne`, étape 8) ; le verbatim n'y
  tient plus que pour les documents et les règles (fiche
  `user-doctrine-regle-5-campagne-repliques-et-narration-maison`). La garde de copie (`proseSourcees`,
  `projets/jeu-de-role/suites/bundled-projects.test.ts`) cherche chaque paragraphe dans le livre entier : elle ne
  prouve ni le folio, ni l'ordre, ni l'adjacence d'un passage complet. La prose de `src/data` reste hors de cette
  exception.

## 12. Tous les Effects de scène (carte générée)

Le vocabulaire COMPLET des `Effect` posables dans un `Flow` (choix de dialogue, `onVictory`, trigger,
`delayedEffect`…) vit dans `docs/campagne-effects.md` — carte GÉNÉRÉE depuis les schémas zod de
`src/data/schemas/defs-scenes/effets.ts` (l'union `effectSchema` ; `npm run docs:effects`, gatée par
`docs:check`), jamais écrite à la main. On y trouve notamment `givePossession` (attribue une bête/serviteur/véhicule au registre `state.possessions`,
socle possessions #615) à côté de `giveTrapping`, et l'`EffectOp` (pont vers le
moteur mécanique/GameOp, dont l'op `px` qui donne des PX, littéral ou poste du barème `{ bareme }`, et l'op `money` à
`groupe` qui donne ou retire de l'argent à la bourse du groupe, `effetDArgentDuGroupe`).
