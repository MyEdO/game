# Combats à plusieurs camps (#5210) et relation entre camps en cours de partie (#5275)

Mesuré à `4c7f377e9a` (tête de #8013, zones, Rounds et renforts en combat, sur laquelle ce travail s'appuie).

## But, fini, contraintes

- **But** : un combat oppose autant de camps que la rencontre en nomme ; chacun a ses relations, son but et son issue ;
  une alliance se noue ou se rompt en plein combat.
- **Fini** : les DoD de #5210 et #5275. Une seule PR.
- **Tranché avant** : migration entière dans le même chantier (#5197, règle 2), aucune sauvegarde migrée (une
  sauvegarde périmée se refuse), le tour de campagne passe à un camp par bande hostile (#5210, commentaire du 2026-12-03).
- **Ne change pas** : ce qu'un combat à deux camps joue aujourd'hui, sauf deux erreurs contre le livre corrigées en passant (D5 :
  Redoutable et Surprise initiale en Avantage de groupe).

## Constat

`git grep -nE "kind (===|!==) '(heros|ennemi|pnj)'" -- src hotes projets` : 80 lignes hors tests, dont une moitié porte sur
d'autres unions (`Carrier`, `TavernOpponent`, `forme`, `orateur`), et environ 830 en tests.

Le camp a quatre vocabulaires pour une idée : `Combatant.kind` (`heros|ennemi|pnj`, `src/engine/types.ts:1953`), `Camp`
(`groupe|neutre|hostile`, `src/engine/relations.ts`), `campSchema` (`groupe|ennemis`, `grammaire/objectif.ts:19`),
`encounterMemberSchema.side` (`allie|ennemi`), et une table qui les raccorde (`CAMPS`, `src/noyau/objectifDeBataille.ts:32`).

La plupart des lectures comparent déjà deux camps entre eux (`campOf(a) !== campOf(b)`, `relationBetween`,
`effectivelyHostile`) : elles valent pour N camps. Restent les sites qui NOMMENT l'adversaire :
`git grep -nE "(campOf|campDeNature)\([a-zA-Z.!]+\) *(===|!==) *'" -- src hotes projets` hors tests, 55 lignes : IA
(`vueIA.ts:277,293`, `tourDeLIA.ts:492`, `navireIA.ts:113,202`), Avantage (`engine/advantagePool.ts:29`,
`combat/advantagePool.ts:431,452,460`), Surprise (`protection.ts:106`, `ouverture.ts:93`, `engine/combat.ts:2705`), fin
(`finDeCombat.ts:924,953,1057,1100,1202`, `objectifDeBataille.ts`, `partieDeLaBande.ts:172`), pose (`orientation.ts:53`,
`ouverture.ts:399`), scénarios de bataille et déploiement (`scenariosDeBataille.ts`, `deploiement.ts:48`), tour de campagne
(`camps[1 - i]`, `tourDeCampagne/{bataille,rencontre,actions}.ts`, `viesDesChefs.ts:119`).

## D1. Un camp, un vocabulaire, porté par le combattant

- `Camp = 'groupe' | 'neutre' | 'ennemis' | \`camp-${string}\`` (`engine/relations.ts`). Un camp mal écrit ne compile pas.
- `Combatant.camp: Camp` remplace `Combatant.kind`. `campDeNature(c)` disparaît : c'est `c.camp`.
- `campSchema` devient ce vocabulaire. `members[].side` devient `members[].camp` (absent : `ennemis`). `CAMPS`,
  `markerCamp`, `kindDeLInvoque` (rend un `Camp`), `AdvantageCamp` disparaissent. La Condition `relation` dit
  `is: 'ennemis'` à la place de `'hostile'`.
- `EncounterDef.camps?: { camp, label?, avec?, victoire?, deroute? }[]` déclare les camps nommés de la rencontre et ce
  qu'un camp a en propre ; tout `camp-…` cité par la rencontre (membres, objectif, surprise, Avantage, siège, scénario) ou par un
  `Trigger.camp` de sa scène y est déclaré, sinon le schéma refuse. `BattleState.camps` en est la copie vivante.
- La sonde de la DoD de #5210 doit être vide, discriminants homonymes compris : `Carrier.kind` et `TavernOpponent.kind` deviennent `nature` ; la
  forme d'état de campagne garde sa clé de donnée `kind` et sa valeur `heros` devient `membre`.
- Migration : codemod dirigé par les types (références de la propriété `Combatant.kind` au service de langage), jamais par
  motif de texte ; les littéraux de données suivent par `scripts/migrations/`.

## D2. La relation entre camps est un état de la partie (#5275)

- Les camps se rangent en **blocs** : une partition. Deux camps d'un bloc sont alliés, deux blocs non neutres sont adversaires.
  Le bloc porte le nom du premier de ses camps dans l'ordre `groupe`, `ennemis`, puis l'ordre de déclaration ; `neutre` est
  toujours seul dans le sien, et garde le régime d'aujourd'hui.
- Vérité : `BattleState.camps: Partial<Record<Camp, CampDeBataille>>`, `CampDeBataille = { bloc, label?, victoire?, deroute? }`, un
  par camp présent ou déclaré. `EncounterDef.camps[].avec` n'est que l'alliance d'ouverture. `BattleState.bandes` n'existe que pour
  les camps qui ont une bande à peser et porte des ids de membres ; elle reste.
- Projection : `Combatant.bloc?`, posé quand il diffère de `camp`, et `ActiveEffect.allegeance.bloc?`, de même. Une seule
  fonction, `projeterLesBlocs(battle)`, la pose, à l'ouverture, dans `prendrePart` et à chaque changement, comme `mirrorPools`.
  `bloc` est propre à la rencontre : `poserEnScene` et la clôture l'ôtent. L'op `allegeance` (`engine/ops/esprit.ts:276`) pose elle-même les
  deux : `camp: bandeDe(lanceur)`, et `bloc: campOf(lanceur)` quand il en diffère ; `projeterLesBlocs` ne fait ensuite que le tenir à jour.
- **Deux lectures, deux noms**, dans `engine/relations.ts` :
  - `campOf(c)`, le BLOC où il se bat (allégeance agissante, sinon le sien) : toute comparaison entre deux combattants, le Surnombre, la
    réserve d'Avantage, la fin, le but d'une zone tenue, « avec le groupe » (`campOf(c) === 'groupe'`).
  - `bandeDe(c)`, le CAMP nommé où il compte (allégeance agissante, sinon `c.camp`) : toute lecture qui part d'un nom de camp écrit
    ou d'une clé de `bandes`. Sites : `deroute.ts` (`figerLesBandes`, `peserLaBande`, `fuir`, `marinsEnReserve`, `releverLAbordage` pour ranger, la
    coque adverse par `campOf`), `Trigger.camp` (`declencheurs.ts:56`), arrivées, réserve et renfort (`objectifDeBataille.ts`), `siege`
    (`combat/arme.ts:304`), `aFuiLeCombat`, Surprise.
    Une clé de `bandes` ne se compare jamais à `campOf` : `blocDuCamp(battle, camp)` lit d'abord le bloc de cette clé. Sites : `sortContreLaBande`
    (`deroute.ts:177`, un sort pèse la bande d'un autre bloc que celui du lanceur), `releverLAbordage` (`:71,74`, coque d'un autre bloc), `moraleDe` (`:58`, la morale de la rencontre vaut aux
    camps dont le bloc est adverse au groupe).
  - `c.camp`, la nature : pertes, butin, relevé, sortie du groupe, qui le mène (`sieges.ts`).
- `adverseAuGroupe(camp)` (ni `groupe` ni `neutre`) remplace toute comparaison au nom `ennemis` qui veut dire « contre le groupe » :
  inventaire par `git grep -n "'ennemis'" -- src hotes projets` hors tests et données, chaque ligne triée au rendu du lot 2, sites passés
  par une variable compris (`sieges.ts:451,477,485,501,507`, `flowCore.ts:883`, `projection.ts:829,1087`, `poursuiteDuCombat.ts:70-108,183`,
  `choixDeFenetre.ts:297`, `combatOrParty.ts:87`, `aleaDeBataille.ts:45,81`, `effets/butin.ts:171`, `abattus.ts:19-22`, `summonFlow.ts:443,557`,
  `incantation.ts:889`, `targetingModes.ts:728`, `massBattleFlow.ts:958`, `turnHooks.ts:289`, `objetsDuScenario.ts:52,99`). Un PNJ d'un camp autre que `groupe` est à l'IA ou
  au siège du MJ, même allié du groupe.
- Au même tri, les lectures `camp === 'groupe'` nées de `kind === 'heros'` qui veulent dire « un héros » passent par
  `estUnHeros`/`estPersonnageJoueur` (#5252) : `fortune.ts:41,69,75,199`, `grimoire.ts:597`, `talentEffects.ts:138`, `critiquesDuCoup.ts:237,397`,
  `acquisPerdus.ts:92`, `codex/registry.ts:250`.
- Effet du noyau `changerDeBloc { camp, avec? }` : `camp` sort de son bloc, puis rejoint celui de `avec`, ou se bat seul. La partition
  se recalcule, donc la rupture vaut des deux côtés : quand `ennemis` ou `groupe` part, c'est le nom du bloc restant qui change.
  Il reprojette les blocs (les charmés suivent le camp de leur lanceur par `allegeance.bloc`, conduite `soi` comprise), lève les
  engagements devenus alliés par le balayage de `checkBattleOver` élargi à toute paire engagée du même bloc, partage les réserves
  d'Avantage (D5) et écrit son jalon `flux: 'combat'`. Hors combat, il est refusé : motif `horsCombat`, neuf, et contrôle au `validateScene`.
  `camp: 'neutre'` et `avec: 'neutre'` sont refusés au schéma, dans l'Effet comme dans `EncounterDef.camps`. Une trêve est une alliance que défait un évènement ou une autre alliance.
- L'invoqué naît au camp de `bandeDe(lanceur)` ; l'invocation `adverse` naît au premier camp présent d'un autre bloc non neutre, dans l'ordre
  de déclaration, sinon `ennemis` ; `neutre` ne change pas.
- Pourquoi des blocs et pas une matrice de paires : une relation non transitive n'a pas de vainqueurs communs (#5275, point 3), et chaque
  règle à deux côtés demande « le camp de ».
- Déclencheurs : `Trigger.camp` et `auRound` (#8013) jouent l'Effet. `auRound[].round` devient facultatif : sans lui, l'évènement
  reste dû jusqu'à ce que sa Condition (alors obligatoire) tienne à l'ouverture d'un Round, et n'est retiré qu'en se jouant. Un tel évènement ne tient aucun camp
  ouvert (`renfortAVenir`) : sa Condition peut ne jamais venir.
- Condition neuve `forceDuCamp { camp, atOrBelowPercent }` : la part de l'effectif de la bande encore au combat, renforts entrés compris au
  dénominateur, par la mesure sortie de `peserLaBande`. Un camp sans bande : fausse.
- Condition neuve `lieuTenu { camp, zone, rounds }` : le bloc du camp a eu le plus de combattants dans la zone à la fin de chacun des
  `rounds` derniers Rounds (`BattleState.tenues`, relevé au crochet de fin de Round pour les zones que la rencontre cite).
  `tenues` range, par zone et par Round, les camps du bloc qui la tenait, jamais le nom du bloc.

## D3. Fin, issue et report par camp

- **La fin reste à l'objectif.** `issueDeLObjectif` garde ses cas : absent, `allEnemiesDead`, `reachZone`, `tenirLesZones`, `woundsThreshold`,
  `firstBlood` finissent quand plus aucun bloc adverse au groupe n'est au combat ; `surviveRounds` et `destroyStructure`, non
  (`victoryCondition.hors-store.test.ts:44`). Les reconstitutions en attente (`finDeCombat.ts:1056`) tiennent le bloc du camp où l'invoqué naîtra, relu de `battle.camps` ; l'échappée
  d'un grappin (`:1061`) reste une victoire du groupe, le naufrage (`:1036-1051`) ne pose pas `over`.
- **La sortie du groupe reste `sortieDuGroupe`**, inchangée (#7448, héros placés, `absentDuMonde`), et donne `over.groupe`. Elle finit le combat, sauf
  s'il reste au moins deux blocs non neutres hors celui du groupe, et qu'un autre joueur y tient un combattant (`bandeTenue`) ou
  qu'aucun joueur n'a pris part à cette bataille : elle se joue alors jusqu'au dernier bloc.
- `BattleState.over: Readonly<Partial<Record<Camp, IssueDuGroupe>>> | null`, l'issue de chaque camp non neutre présent. Le groupe gagne :
  `victoire` aux camps de son bloc, aux autres `fuite` si l'un des leurs est parti debout, sinon `defaite`. Le groupe est sorti : son issue
  à son camp, `victoire` à chaque bloc encore au combat hors du sien, et aux alliés du groupe encore debout, l'issue du groupe. Plus aucun bloc
  au combat : ce que rend l'objectif aujourd'hui, la victoire du groupe sous `allEnemiesDead`.
- Un camp gagne par son but (`camps[].victoire`, `reachZone`, `tenirLesZones`, `firstBlood`) : `issueDeLObjectif` rend le bloc gagnant ; `victoire` aux camps de ce
  bloc, à tout autre camp `defaite`, le groupe compris, ou `fuite` si l'un des siens est parti debout et qu'il n'est pas le groupe (à deux camps, l'arrivée adverse vaut `defaite` au groupe, comme aujourd'hui).
- Aucun joueur n'a pris part : sous un tour de campagne, `rencontreAuxDesDuMonde` ; hors d'un tour, un joueur a toujours pris part. Pendant la prolongation, l'objectif
  de la rencontre ne juge plus, `camps[].victoire` si. À trois blocs et plus à l'ouverture, plus aucun bloc au combat : le groupe garde sa sortie s'il en a une, et nul ne gagne ; la victoire
  d'`allEnemiesDead` aux deux anéantis reste celle de deux blocs.
- **À deux camps rien ne bouge** : les quatre cas de la sonde du juge (tous morts ; héros partis, allié debout ; héros morts, allié parti ;
  dernier ennemi mort sous `surviveRounds`/`destroyStructure`) entrent en témoins tirés de la base avant le lot 2.
- Vaincus = les camps dont l'issue n'est pas `victoire` : `vaincusDuCombat`, `partDuVainqueur`, `remettreAuVainqueur`, `abattus`. Un allié tombé n'est
  ni dépouillé ni compté vaincu. L'écran de butin (`pendingVictory`) s'ouvre au groupe s'il gagne, sinon au premier camp vainqueur qu'un joueur
  tient, dans l'ordre de déclaration.
- Disparaissent `issueAdverse`, `pertesAdverses`, `CAMPS[].issue`. `RencontreClose.issues` rend les issues par camp ; les porteurs d'une issue unique
  passent à la leur, `over.groupe` pour ce qui est au groupe (`bourseFlow.ts:383`, `effets/objectifs.ts:254`, `issueDeCombat.ts:77,117`, `instructionDeDestinee.ts:66`,
  `massBattleResumeCombat`), le relevé entier pour les autres (`combatEndBoundary`, `BATTLE_OVER`, jalons `cloture` et `bilan`, `coop/protocol.ts:57-60`,
  `modalArbiter.ts:295`, `hote/objectif.ts:94`, `hote/recit.ts:119`, `hote/rencontre.ts:157`). `bilanDesCombats().parCamp` (`src/hote/combat.ts:304`) est déjà par camp :
  la mesure du lot 6 l'emploie.

## D4. Victoire et déroute par camp, mesurées contre l'existant

| Objectif du ticket | Déjà joué par | Manque, comblé par |
|---|---|---|
| Tenir une zone jusqu'à un Round | `tenirLesZones` (`auRound`, `egalite`) | N camps dans `debout` et `lieuxTenus` |
| Tenir une zone N Rounds de suite | rien | `camps[].victoire: lieuTenu` |
| Porter un objet à une zone | `reachZone` + `avecLObjet`, pour les objets d'un scénario | rencontre écrite : `Trigger.camp` sur la zone, `when: { kind: 'has', who: 'target', what: 'possession', ref }`, qui pose un drapeau que lit `camps[].victoire` |
| Sortir par un bord | `reachZone`, le rectangle au bord | rien |
| Déroute d'un camp sur ses pertes | `EncounterDef.deroute`, une morale pour tous les adversaires du groupe | `camps[].deroute`, la même forme, propre au camp |
| Déroute sur une autre Condition | rien | `quand?: Condition` dans cette morale : tenue, la bande fuit (`fuir`) |
| Tout autre but propre à un camp | rien | `camps[].victoire: Condition` |

- `victoryConditionSchema` ne gagne aucun cas. `camps[].victoire` se lit par `evalCondition(…, conditionCtxDe(s))` dans `checkBattleOver`, avant l'objectif de la
  rencontre : tenue, le bloc du camp gagne.
- `jouerLesDeclencheursDuCombat` juge le `when` avec le mobile pour `target` (`buildActorView`), et retient d'avance ceux qui tiennent : la suite confiée après un
  dé (`enFlowDeDeclencheur`) n'a plus de mobile à lire. `hasItem` lit le groupe et ne vaut pas ici.
- `ButAuSol.debout` et `lieuxTenus` deviennent des comptes par bloc ; `butDeLIA` compte les blocs adverses réunis. Une zone est au bloc qui y a
  strictement plus de combattants que chaque autre ; à égalité de zones, `egalite` tranche.
- La référence `camp-…` se vérifie par une `PorteeLocale` (`objectif.ts:16`, `PORTEES_DE_LA_RENCONTRE`) ; `Trigger.camp`, au niveau de la scène, par
  `validateScene` contre les camps de ses rencontres.

## D5. Règles à deux côtés

| Règle | Deux camps | N camps |
|---|---|---|
| Surnombre au contact, engagement, psychologie, ciblage du joueur | `campOf` relatif | inchangé |
| Réserves d'Avantage (AA 11 l.11-13) | alliés, adversaires | une par bloc ; un neutre verse, et compte, au premier bloc adverse au groupe dans l'ordre de D2, `ennemis` à défaut |
| Alliance, rupture | sans objet | l'alliance réunit les deux réserves ; la rupture donne au camp qui part sa part au prorata des combattants au combat, arrondie en dessous |
| Surnombre initial (AA 11 l.60-62) | plus nombreux contre l'autre | plus nombreux contre le second ; un neutre compte où il verse |
| Surprise initiale (AA 11 l.63, l.67) | toujours aux adversaires, à tort | au bloc embusqueur |
| Transfert de fin de Round (AA 11 l.44) | dominant prend au défavorisé | le bloc strictement le plus nombreux prend 1 au moins nombreux ; à égalité des derniers, au plus fourni en Avantage |
| Redoutable (MDG 16 l.13 ; AA 11 l.12) | crédite les héros, à tort | la créature verse son Indice à la réserve de son propre bloc |
| Surprise (LDB 13 l.51, l.67) | un camp surpris, l'autre embusqué | le camp surpris et le camp embusqueur, que la rencontre nomme (`embuscade`) dès qu'elle déclare un camp de plus ; les autres hors du Test |
| Déroute (MSRC 14 l.163-165) | une bande par camp | une bande par camp, par `bandeDe` |
| Fin de poursuite (LDB 15 l.88) | le groupe et son adversaire | le groupe et tous les blocs adverses |

- **Redoutable** : « pour la réserve d'Avantages des adversaires » nomme la réserve que l'AA 11 l.12 définit (« Chaque fois qu'un PNJ hostile ou neutre génère un Avantage,
  placez-le dans la réserve d'Avantages des adversaires »), celle de la créature. `feedOpposingPool`, `onOpposingAdvantage`, `creditOpposingAdvantage` et `creditAdverse`
  disparaissent ; le test de `advantage-group.test.ts:268-300` se réécrit depuis la règle. #478 lisait « celui des personnages qui l'affrontent » : lecture sans citation, corrigée ici.
- Les livres n'écrivent que deux côtés : le partage à la rupture, le Surnombre et le transfert à N blocs sont des valeurs maison (#5210, #5275), au plus près du texte.
- **IA** : `seCombattent(a, b)` (`engine/relations.ts`) remplace les cinq `campAdverse` (`vueIA.ts:277,293`, `tourDeLIA.ts:492`, `navireIA.ts:113,202`) : deux blocs
  différents, `b` non neutre, et un neutre ne vise pas le groupe. Les écritures relatives (`psychology.ts:225`, `combatManeuvers.ts:1415,1528,1535`, `incantation.ts:333`,
  `imparfaite.ts:217`) restent : elles valent déjà pour N camps et traitent le neutre autrement.

## D6. Tour de campagne

- `RencontreDuTour.camps` passe de deux listes à une liste d'au moins deux. `campsDe` partage comme `placeAssiegee` (`placeAssiegee.ts:96-102`), par
  `seBattent` : une bande qui se bat avec toutes les autres ouvre un camp de plus, quatre au plus, au lieu d'attendre, si et seulement si la
  rencontre se joue sur un plateau : `rencontres: 'jouees'`, un joueur ou le réglage la joue, aucun camp n'a d'hommes en nombre, ni siège, ni rixe, ni bras de fer. Toute autre
  rencontre garde deux camps : ADE II 08 oppose deux Puissances. La sauvegarde (`persistance/save.ts:811,916`) passe à la liste.
- Le premier camp est `groupe`, le deuxième `ennemis`, les suivants `camp-3`, `camp-4`, nommés de leur faction. `lancerLeCombat(…, { camps })` reçoit cette liste.
- Départs : `bordsDuDeploiement` rend les quatre bords du rectangle jouable, le départ du groupe et l'ancre `adversaire` sur le grand axe, les
  camps suivants sur les deux bords latéraux. Aucun plateau à réécrire.
- `RapportDeRencontre` rend l'issue par rang de camp. `camps[1 - i]` devient « les autres camps » pour ce qui s'additionne : aguerrissement, antagonistes,
  mémoire des hommes combattus, palier de victoire contre la valeur réunie des vaincus.
- **Un seul vainqueur pour ce qui ne va qu'à un seul** : `prendreLeLieu`, `cederLaPlace`, `capturerLesVaincus`, `restituer`, `apresLEmbuscade`, `ouvrirLaFouille`, et la
  rupture entre alliés (`ouvrirLesCroisements`, `bataille.ts:311`). Tant que deux camps vainqueurs restent, rien de cela ne se joue. La rencontre reste en tête de file avec ces camps tels
  quels, dans leur ordre, réduits à leurs compagnies en lice, sans repasser par `campsDe` (un croisement les a partagés par les choix des bandes), `enfuis` et `introductions` ôtés.
  Elle garde ses compagnies déjà battues (`RencontreDuTour.vaincus`, `enfuis` compris), que la dernière issue ajoute au camp vaincu pour tout ce qui attendait. À chaque issue, les battus sont
  tout de suite hors de lice (`vaincreAuLieu`) ou sur le retour (`apresLaRencontreEnChemin`), et le gain du combat se paie. Elle se joue ou se résume comme toute autre, sans dépendre de
  `reglageDuTour.croisement`, au lieu comme en chemin.
- À trois camps et plus, seuls les scénarios dont `fin` est absente ou `lieux` se tirent ; le défenseur est le rang de camp du tenant, les autres attaquent ; les objets chez les porteurs et
  `introductions` se rangent par camp (`scenariosDeBataille.ts:140-175`).

## D7. Hôtes

- La projection rend le camp et son nom. Un camp de faction prend la teinte de sa faction (`teintesDesFactions`, `projection.ts:260`, jetons
  `carte-teinte-*`) ; un camp d'auteur sans faction, l'une des deux teintes de camp tiers que le kit reçoit en jetons. Les couleurs de camp en dur
  (`figures.ts:790`, `plateau.ts:1067`, `pions.css:47,51`) passent aux jetons, et `pions` ne rabat plus `neutre` sur `ennemis`.
- L'objectif, la fin de combat et le journal nomment chaque camp ; un combat à deux camps garde ses phrases.
- L'hôte texte, les `pions`, l'hôte 3D, l'atelier, le roguelite et le jeu de rôle lisent `camp`.

## Lots, sur une seule PR

1. **Vocabulaire** : D1, codemod, données, tests. Aucun comportement ne change.
2. **Blocs, fin, objectifs, règles à deux côtés, IA** : témoins à deux camps tirés de la base, D2 sans l'Effet, D3, D4, D5, tri des `'ennemis'`.
3. **Effet, évènement à Condition, `forceDuCamp`, `lieuTenu`**, scénario de test à trois camps : D2, #5275.
4. **Campagne** : D6, bataille de Malepierre à trois bandes.
5. **Hôtes** : D7.
6. **Mesure et preuves** : trois camps de 10 en `auto` (durée, Rounds, issue de chacun), docs générées, soldes.

## Preuves

- Témoins à deux camps : les cas de D3, écrits et verts sur la base avant le lot 2, verts après.
- Rupture demandée par chacun des deux alliés, éponyme du bloc compris ; l'allié d'ouverture dont la bande tombe à la moitié rompt.
- Suite à trois camps : chacun son issue ; deux alliés ne se ciblent pas, l'Effet rompt l'alliance, le ciblage les accepte ; l'IA ne
  vise pas un allié.
- Un membre de `camp-3` porteur entre dans la zone : son camp gagne ; un membre sans l'objet, le groupe le portant : rien.
- Le tenant tombe d'abord, deux camps se départagent : le dernier prend le lieu et les captifs des deux.
- Malepierre : une rencontre à trois bandes se joue sur un plateau, le tour suit ses issues.
- Sonde de la DoD vide. Mesure à trois camps de 10 collée au ticket.

## Écarts pris à l'exécution

- **D1** : les camps adverses sont une énumération fermée, `CAMPS_ADVERSES` (`groupe`, `ennemis`, `camp-3` à `camp-6`), et non `camp-${string}` : un camp
  mal écrit ne compile pas et le schéma le refuse sans déclaration à croiser. `camps[]` ne porte que ce qu'un camp a en propre.
- **D2** : `BattleState.camps` ne range que les camps qui ont quelque chose en propre ; `bloc` y manque quand il vaut le nom du camp ; le bloc qui contient
  le groupe se nomme toujours `groupe`. Les engagements entre camps devenus alliés se lèvent dans `changerDeBloc`. `EffectHandler.moment` dit quand un Effet
  se joue, et refuse celui-ci hors combat. Une rencontre qui rejoint une bataille y apporte ses camps déclarés (`campsALEntree`).
- **D3** : `BattleState.over` est l'issue de chaque camp (`IssuesDesCamps`) ; un siège lit la sienne par `issueEnVue`. Les pertes se comptent par camp
  (`BattleState.pertes`), et `BattleState.groupeSorti` garde la sortie du groupe pendant que les autres finissent.
- **D4** : la Condition qui met un camp en fuite est un champ frère, `camps[].fuite`, sans morale à déclarer. Les arrivées de `reachZone` se comptent par
  bloc ; `butDeLIA` demande un combattant de plus que le plus nombreux des autres blocs. Le relevé de `lieuTenu` est un crochet de fin de Round (`zones-tenues`).
- **D5** : les lectures de `kind === 'heros'` passées à `estUnHeros` sont celles d'une règle propre aux personnages joueurs, triées une à une.
- **D6** : quatre camps au plus sur un plateau (`campsDeLaRencontre`), deux aux dés, à l'enceinte, au siège, au bras de fer et à l'embuscade. Les troisième et
  quatrième camps partent des flancs, serrés (`departsDesCamps`). Au-delà de deux camps, chacun se nomme par ses compagnies.
- **D7** : les teintes sont quatre jetons fixes du kit, `--camp-3` à `--camp-6`, lus par la classe `du-camp-N`.

## Hors périmètre

- Relation non transitive entre camps : aucun scénario du dépôt ni de #5197 ne la demande.
- Bataille de masse à plus de deux armées (ADE II 08).

## Jugement

Deux rondes de juge, un audit du neuf (2026-12-29). Ronde 2 : chaque correction rendue mot à mot, portée ci-dessus.
