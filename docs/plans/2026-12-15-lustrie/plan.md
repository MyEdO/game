# Plan — Lustrie : séparation d'avec Grisefosse, puis jalon 0 « la tranche »

Ticket: #7005

- **Base** : `origin/main` `8bb1339a3e0c` (2026-12-15, fusion de la PR #6992).
- **Vision suivie** : [`vision.md`](vision.md), itération 12. Elle fait foi ;
  ce plan ne la paraphrase pas, il renvoie à ses sections (§ n, Mn, partie III « Ses jalons »).
- **État** : **révision 4, après deux rondes de juge et l'audit du neuf ; prête à exécuter sous réserve des décisions
  du porteur** (section 6). Elle intègre le jugement de la ronde 2 (rapport hors dépôt,
  verdict CORRIGER, dix corrections) et l'audit du neuf (rapport hors dépôt, 36
  éléments : 4 EXISTE, 1 PATRON-DETTE, 27 ÉTENDRE, 4 NEUF). La réponse, point par point, est en section 10 ; celle de
  la ronde 1 reste en section 9. La phase A est gardée telle qu'approuvée. Aucun ticket n'est ouvert, aucun lot
  n'est pris.
- **Il n'y a pas de troisième ronde.** Les symboles que cette révision change encore après le juge et l'audit se font
  auditer de nouveau **au début de leur lot**, au brief `.claude/skills/aborder-un-sujet/audit-du-neuf.md`, avant
  tout codeur : la clé et le porteur d'un `Objective` (0.9a, 0.10a), la cible de la réponse à un grief (0.8), la
  carte objet (0.15), et ceux que l'audit a fait naître (l'archive des faits du tour en 0.2, l'état d'entre-deux
  passé au devis en 0.3, les drapeaux par compagnie en 0.16, l'employeur payeur en 0.9b). Chaque lot concerné le
  redit, et la section 8 les liste (lignes 37 à 44).
- **Tableau des carrières** : [`carrieres.md`](carrieres.md).

## Méthode

- Un jalon réduit le contenu, jamais la structure ; il est fini quand son critère chiffré est vert et qu'une vie se
  joue de bout en bout.
- Toute machinerie vit au noyau sous sa forme générique, par un ticket `projet:noyau` qui étend le système existant ;
  le projet n'écrit que sous `projets/lustrie` (`.claude/rules/projets.md`).
- L'audit du neuf a porté sur le plan entier (section 8, verdicts reportés). Ce qui EXISTE ne se construit plus ; ce
  qui s'ÉTEND nomme le canonique étendu ; un lot dont le design change ou fait naître un symbole rejoue l'audit sur ce
  seul symbole avant son codeur. Chaque lot se prend à son ticket par `Statut` et `Tenu par`
  (`.claude/skills/se-coordonner-entre-comptes/SKILL.md`).
- La mesure existe avant les systèmes : le banc du lot 0.1 est rouge au départ, et chaque lot en verdit une ligne.

## 1. Ce que montre la mesure (2026-12-15, à `8bb1339a3e0c`)

### Le roguelite porte deux jeux (inchangé depuis la révision 1)

- Le roguelite porte deux jeux. Grisefosse vit dans `projets/roguelite/src/jeu/`, avec son état propre
  (`PartieDuRoguelite.niveaux`). Lustrie vit dans `projets/roguelite/src/noyau/{cote,colons,lustrie,cycle,maitre,pillage}.ts`,
  `src/lustrie.ts`, `equilibrage-lustrie.ts`, et les recettes `lustrie.mjs`, `commerce.mjs`, `halle.ts`. La façade
  du roguelite exporte les deux (`projets/roguelite/src/noyau/index.ts:93-97`).
- La carte de Lustrie est construite **en code** (`carteDeLustrie`, `projets/roguelite/src/noyau/cote.ts`), contre
  la règle 2. Ubersreik écrit la sienne en JSON.
- Trois pièces lient Lustrie à Grisefosse : `cote.ts:4` importe `sceneDeLaPlace` de `hameau.ts` ;
  `lustrie.ts:10,15` étend `JEU_DU_ROGUELITE` (taille du groupe, règles `creation-5e`, `magie-vdm-incantation`,
  `armure-regles-rapides`, `MODIFICATIONS_DU_ROGUELITE`, `partie.ts:84,105`) ; `equilibrage-lustrie.ts:17` importe
  `jouerLeCombatDansLaPartie` de `partie.ts`.
- Lustrie tourne aujourd'hui sur un cycle d'interludes (`pageDeColonie`, `cycle.ts`). Ubersreik et Chroniques tournent
  sur la partie de campagne, « où le temps ne passe que par le tour de campagne » (`src/hote/partieDeCampagne.ts:1-4`).
- Lustrie n'active pas le tour de campagne (`reglageDuTour: null`, hérité de `projets/roguelite/src/noyau/partie.ts:99`).
- Les sous-tickets #6500 à #6509 sont ouverts sans solde, alors que l'essentiel de leur contenu est entré par le kit
  commun (#5236, PR #6830).

### Ce que le noyau joue déjà pour le jalon 0

| Besoin du jalon 0 | Ce qui existe (lu) | Ce qui manque (mesuré) |
|---|---|---|
| Temps | `ReglageDuTour.duree` en minutes (`src/noyau/tourDeCampagne.ts:116`) ; semaines (`semaineCourante`, `src/engine/gages.ts:19` ; `joursParSemaine`, `src/engine/clock.ts:11`) ; compagnies de l'IA au travail payées de leurs Revenus par semaine (`src/noyau/travailDesCompagnies.ts`, #5906) ; l'argent restant dépensé à la clôture de l'entre-deux du groupe (`cloreLInterlude`, `src/noyau/interludeFlow.ts:1651`, qui débite `DevisDeCloture.gaspillages`, `src/noyau/verdictsDInterlude.ts:1522`) | la clôture d'entre-deux d'une compagnie à poste, par le même devis ; la rencontre du groupe au tour (#5221, sous-lot B3) |
| Rencontre hors scène | toute rencontre du tour se joue au combat pas à pas (`jouerLaPremiereRencontre` → `jouerLeCombat`, `src/hote/tour.ts:97`) puis rend un `RapportDeRencontre` (`tourDeCampagne.ts:885`) ; `rencontreAuxDesDuMonde` (`:969`) exclut déjà la compagnie du groupe et tout siège présent ; bataille de masse pure (`normalizeMights`, `resolveClash`, `battleOutcome`, `src/engine/massBattle.ts:48,95,210`) ; la force que l'IA lit déjà (`forcesHostiles`, `tourDeCampagne.ts:352` : les membres debout) | une issue sans combat. Mesure du juge à la ronde 1, non rejouée par cette révision : `projets/chroniques/suites/recette.test.ts`, 4 cœurs, deux tours d'un jour : 40,7 s ; le fichier entier 83,6 s. Profil de #5982 (commentaire du 2026-12-09, après la PR #6601), deux tours, environ 29 s : IA du combat 9,9 s, **entretien de l'horloge 8,8 s**, réconciliation des Blessures 4,3 s. Le combat n'est donc qu'un tiers du coût : l'issue résumée est nécessaire, pas suffisante |
| Buts de l'IA | `BUTS_DE_CAMPAGNE = ['conquerir','defendre','chasser','replier']` (`src/engine/journal.ts:166`) ; `ordreDeLIA` par utilité sur `CANDIDATS` (`tourDeCampagne.ts:369`, `:429`) ; son motif (`MotifDeLIA { but, cible }`, `:94`, gardé au tour, `:104`) ; poids au profil (`ProfilDeCompagnie.ordres.buts`, `src/noyau/profilsDeCompagnie.ts:53`) | aucun but hors guerre ; le motif ne survit pas au tour (#6335, ouvert, libre) ; la forme du profil est l'objet de #5595 |
| Expédition et site | Étapes (`stageCount`, `src/engine/travelStages.ts:78` ; `MapRoute.etapes`, `src/data/schemas/defs-scenes/worldmap.ts:317`) ; site porté par un lieu (`MapPlace.site`, `worldmap.ts:254`) ; table 84 (`src/data/sites.json`, huit rangées) ; défenses et fouilles (`src/noyau/sites.ts`, `activities.json`, seize entrées `defense` ou `poursuite`) ; **la rangée tirée gardée au lieu** (`sitesVisites`, `src/noyau/etat.ts:612-613`, sauvegardée, `save.ts:320`) ; les voyageurs d'un trajet, groupe ou compagnie (`VoyageursDuTrajet`, `src/noyau/travelFlow.ts:417`, lu par `devisDeTrajet`, `:442`) | la fouille et le compte d'Étapes lisent le groupe (`EtatDeFouille` lit `party`, `sites.ts:107` ; `etapesDuTrajet`, `src/noyau/travelPostes.ts:167`) : une compagnie de l'IA ne tire ni Étape ni site |
| Griefs | les poursuites de Lustria 85 l.27-51 en donnée, chacune avec les objets qui la déclenchent (`poursuite.prises`) et sa cible (`expedition`, `croissance`) : `fuir-la-patrouille`, `semer-les-cameleons`, `distancer-la-cohorte`, `defendre-la-colonie`, `proteger-la-plaque` ; attitudes entre factions (`attitudeEnvers`, `AttitudesPosees`, `src/engine/factions.ts`) ; la levée (`LeveeDeFaction`, `tourDeCampagne.ts:111` ; `leverLesCompagnies`, `:858`) | `EtatDeJeu.poursuites: string[]` (`src/noyau/etat.ts:615`) est une liste d'ids du groupe : ni objet, ni détenteur, ni auteur, ni lésé ; une levée n'a ni cause ni cible |
| Contrats | l'offre (`offreSchema`, `src/data/schemas/grammaire/offre.ts` ; `placeServiceSchema.offres`) ; l'objectif (`Objective`, `etat.ts:326`) soldé par sa Condition (`setObjectiveSchema.quand`, `src/data/schemas/defs-scenes/effets.ts:152` ; `relireLesConditionsDEtat`, `src/noyau/combatEffects.ts:3320`, #5213), son échéance (`deadline`), ses archives (`objectives`, `objectifsSoldes`, `etat.ts:668-675`) ; l'engagement à gages vers le groupe (`candidatsOfferts`, `src/noyau/creation/engagement.ts:302`) ; `gagesHebdo` (`src/engine/gages.ts:13`) ; `Combatant.patron` (`src/engine/types.ts:1507`) | un objectif n'a pas de porteur (la pile est celle de la partie) ; aucun poseur, aucun prix payé au solde ; aucun engagement d'un héros du joueur auprès d'une compagnie de l'IA |
| Connaissance | `MapPlace.when` (`worldmap.ts:245`) sur les drapeaux de la partie ; rumeurs commerciales au niveau du groupe, **avec leur date** (`tradeRumours`, `etat.ts:1009` ; `TradeRumour.heardDay`, `src/engine/landCargo.ts:218-226`, MSRC 13 l.180) ; la carte, objet à sujet (`carte` et `carte-marine`, `specsSource: lieuxDeLaCarte`, `src/data/trappings.json` ; sujet posé à la naissance, `ItemInstance.spec`, `ContexteDeNaissanceDObjet`, `src/engine/items.ts:141`), née en jeu par « Établir des cartes » (`etablir-cartes`, `activities.json`, EDOC p.34) et lue par `hasItem.duTrajet` (`objetsDuTrajet`, `src/engine/flowCore.ts:338`) | les drapeaux sont ceux de la partie, pas d'une compagnie (`conditionCtxDe`, `src/noyau/bourseFlow.ts:207`) ; une rumeur n'a pas de porteur ; la carte ne révèle aucun lieu et ne porte pas de date (`ItemInstance`, `src/engine/types.ts:1159`) ; le sujet d'une carte vendue ou trouvée ne s'écrit pas en donnée (#6581, ouvert, libre) |
| Journal | faits du tour typés (`FaitDuTour`, `journal.ts:176`), dont l'ordre de l'IA avec son `but` et sa `cible` (#5956) ; `SourceDuFait` (`journal.ts:77`), « l'entité qui la cause », dont l'entité peut être une règle ou une Activité (`EffectSourceKind` `regle`, `activite`, `src/engine/types.ts:594`, résolues au Codex par `CATEGORY_BY_SOURCE_KIND`) ; le compteur monotone des entrées (`lignesAuJournal`, `etat.ts:707`) ; chronique (`dansLaChronique`, `src/hote/partieDeCampagne.ts`) | aucun fait du tour ne porte de `SourceDuFait` ; aucun fait ne renvoie au fait qui l'a causé ; aucun fait de contrat, de grief ni d'expédition ; **le journal de l'état est une fenêtre de 40 entrées** (`src/noyau/journal.ts:15`), et la chronique n'est recueillie que dans la session (`hotes/pions/pageDeCampagne.ts:5,99`) : aucune archive sauvegardée des faits du tour |
| Ambitions | texte libre (`ambitionShort`, `ambitionLong`, `src/engine/types.ts:235-236`) ; barèmes `ambition/progres` 50 et `ambition/accomplie` 250 (`src/engine/modeleDeProgression.ts:75-76`, CRB 017 l.23-25) ; les cases de fin de séance et leur récompense en donnée du modèle (`ModeleDeProgression.finDeSeance`, `modeleDeProgression.ts:146` ; `recompenseDeLaSeance`, `src/engine/session.ts:20` ; `pxDuBareme`, `modeleDeProgression.ts:240` ; PR #6701) | la case est cochée par le joueur : aucune étape, aucune condition, aucune validation par le jeu |
| Carrières | `soldat-5e`, `garde-5e`, `eclaireur-5e`, `pilleur-de-tombes-5e`, `medecin-5e` (`src/data/careers.json`, `aLaPlaceDe`, `coeur`) ; `defricheur` (Lustria 82 l.386-467), carrière d'un livre sans cœur, **offert tel quel sous le cœur 5e** : `offertASonEdition(defricheur, '5e')` rend `true` (`src/data/schemas/catalogue/catalogue.ts` ; sonde du juge rejouée, CRB 116 l.7) | rien pour le Défricheur ; sa création 5e se prouve par une sonde au lot 0.12 |
| Or | bourse d'une compagnie (`bourseDeLaCompagnie`, `src/noyau/bourseFlow.ts:181`), somme des bourses d'un groupe (`totalDesBourses`, `:77`) | aucun total de l'or de la partie (`git grep -E "orTotal\|orDuMonde\|masseMonetaire"` : 0) |
| Hôtes | l'hôte texte joue le tour (`resoudreLeTour`, `ordonner`, `hotes/texte/tour.hors-store.test.ts`) sur un contenu passé (`scripts/hote-texte.mjs --contenu <module>`) ; le pont Godot démarre sur un contenu (`projets/jeu-de-role/godot.ts`) ; carnet d'enquête à l'écran (`zonesDuCarnet`, `src/hote/ecran.ts:1782` ; maquette validée `carnet-carnet`, `hotes/godot/cibles/validees.json`) | aucune maquette validée de tableau d'annonces ; le carnet validé ne montre ni contrat ni Ambition |

### Écarts de fait entre la vision et le dépôt

- **#5064, prérequis des contrats** : la part « offre » est livrée (#5475, #5476, #5477 fermés) ; #5478 (resolvers
  d'Activités en Effets) reste ouvert et ne bloque pas le contrat. Le prérequis est tenu.
- **#5221, prérequis du temps** : B1 et B2 sont sur `main` (PR #6376, fusionnée le 2026-12-07). B3 (la rencontre du
  groupe) est codé, non prouvé, en patch hors dépôt (commentaire du 2026-12-06). B4 et B5 (rattrapage, secret, deux
  sièges) relèvent de la coop, hors tranche. Le jalon 0 n'attend que B3.
- **La paie à poste** (M1, **maison**) existe déjà pour les compagnies de l'IA (`travailDesCompagnies.ts`, #5906).
- **L'argent restant perdu à la fin de l'entre-deux** (M1 ; CRB 048 l.53 ; CRB 044 l.25 ; LDB 23 l.15) est déjà joué
  pour le groupe : `cloreLInterlude` débite `devis.gaspillages` (`interludeFlow.ts:1663`). Le commentaire de
  `DevisDeCloture.gaspillages` ne cite que LDB 23 l.15 et ADE3 07 l.19 : la réf nue CRB 048 l.53 s'y ajoute dans le
  lot 0.3.
- **La dette d'ADE3** : les lots A à D2 de #5481 sont livrés (PR #6629), dette comprise (`EtatDeJeu.entreprises`,
  `etat.ts:938`) ; restent les lots E et F. Hors tranche de toute façon.
- **#6523** (combat naval) est fermé ; la vision le dit partiel. Sans effet sur le jalon 0.
- **#4924** : son contenu est sur `main` (PR #6701, fin de séance par le modèle du héros). Son reste est la saisie de
  l'Ambition au créateur, bloquée par #3009. Ce n'est pas le ticket des étapes d'Ambition (lot 0.10a).
- **Verbes « garder, se faufiler, diriger »** (table du jalon 0) : se faufiler est joué pour le groupe par les défenses
  de site (`eviter-la-patrouille`, `infiltrer-la-cite`…, Lustria 84 l.46-51) ; garder et escorter sont des objets de
  contrat (M4 : « escorter, tenir »), pas des verbes neufs ; diriger est `ordonner` (#5221 B1) plus l'embauche à gages
  (`candidatsOfferts`) plus poser un contrat. Aucun lot « verbes » : ils se ferment dans les lots 0.6, 0.9 et 0.12.

### Tickets lus (état, `Statut`, `Tenu par`)

- **Ouverts, champs vides** : #5221, #5064, #5481, #5482, #6497, #5197, #5580, #4947, #3002, #5993, #5358, #6498,
  #6500, #6501, #5274, #5399, #6335, #6581, #4924, #5982, #5595, #5602, #6505, #6579.
- **Fermés** : #5214, #5213, #5480, #5479, #5490, #5906, #6523, #670.
- **Tenus par un autre fil**, et touchant le journal (lot 0.2) : #6998, #6926, #6719, #4574 (journal en données) ;
  plus #1816 (édition 5e) et #6916 (création, maquettes).
- **#5982** (le coût du tour) : sa refonte de l'écriture des combattants est reportée après les lots du plafond de
  60 s (#6574 à #6579 ; #6577 est fermé, les cinq autres sont ouverts), par une décision consignée à son commentaire
  du 2026-12-09.
- **Consignes d'arrêt des lancements**, relevées par le juge de la ronde 2 : commentaires du 2026-12-06 sur #5221 et
  #5982 (celle de #5982 levée le 2026-12-09), du 2026-12-10 sur #6498 (précisée le même jour sur #6586 : elle visait
  une autre session), et l'arrêt général du 2026-12-12 sur #6639 et #6163 (tickets rendus, travaux en branches). Le
  plan de reprise de #6497 date du 2026-12-15. Section 6, décision 1.
- **Labels** (relevés à l'API) : `type:système`, `projet:noyau`, `projet:chroniques`, `projet:roguelite`,
  `domaine:campagne`, `domaine:outillage`, `domaine:données` répondent 200 ; `domaine:économie` (#5064), `domaine:UX`
  et `domaine:primitives-UI` (#6916), `épique` (#5580), `sev:majeur` (#5358) sont portés par ces tickets.
  `projet:lustrie` répond 404 : il naît en A1. Aucun label de dette n'existe (`type:dette`, `dette` : 404).

## 2. Phase A — Séparer (un chantier, une PR) — approuvée, gardée

**A1. Naître.** `npm run ops:projet -- lustrie --epique <N>`, après l'inventaire de ses besoins contre
`docs/primitives.md` et `docs/vocabulaire-mecanique.md`. Le geste écrit le point d'entrée, la recette, la ligne
`COUCHES`, la rangée de `docs/architecture.md` et la règle `.claude/rules/lustrie.md`, « rien d'autre »
(`scripts/ops/projet.mjs:5`). La ligne `COUCHES` déclare l'affichage `pions` et l'entrée `outillage` de sa page
(`scripts/guards/lib/couches.mjs:151-157`), comme le roguelite. Le projet a ses scripts `lustrie:construire` et
`lustrie:recette` (`.claude/rules/projets.md`). La nouvelle
épique, `projet:lustrie`, porte le jeu arrêté de Lustrie (la vision condensée).

**A2. Déménager ce qui est à Lustrie, et seulement cela.** Chaque pièce de la liste ci-dessus suit l'une de trois
voies :
- **le contenu** (la carte, les ports, les sites, les établissements de la compagnie, les colons) devient le paquet
  JSON du projet, au schéma de scène, comme Ubersreik. Plus de carte écrite en code ;
- **la machinerie générique** (s'il en reste dans `cycle.ts`, `pillage.ts` ou `maitre.ts`) part au noyau par un
  ticket `projet:noyau`. Le noyau migre ses consommateurs et supprime leurs copies dans le même chantier ;
- **l'affichage** reste sur la page commune (`pageDeColonie`, `hotes/pions/partieDeGestion`).

Les trois pièces partagées se tranchent sur mesure, sans copie. `sceneDeLaPlace` monte au noyau si elle est générique ;
sinon, chaque projet écrit sa scène en donnée. La composition de Lustrie (taille du groupe, règles, modifications) se
redéclare comme valeur d'adaptation de Lustrie, identique à aujourd'hui pour que la graine 7 se rejoue à l'identique.
L'outil d'équilibrage de Lustrie lit le combat par la porte du noyau, pas par `partie.ts` du roguelite.

**Ce qui déménage aussi**, au-delà des fichiers sous `projets/roguelite/src/noyau/` :
- la page racine : `projets/roguelite/construire.mjs:13-18` fait de Lustrie la page d'accueil du roguelite et de
  Grisefosse une sous-page ; la tuile « Lustrie » de l'accueil pointe vers `roguelite` (`scripts/web/accueil/accueil.ts:15`) ;
- les scripts : `package.json:41,46`, le lot de recette (`recette/lot.mjs:14` : `lustrie`, `commerce`), le harnais
  partagé (`recette/commun.mjs`, couplé à la sortie du roguelite), la recette du kit commun (`scripts/recette/kit-commun.mjs:12`) ;
- la CI : le job `roguelite-recette` (`.github/workflows/ci.yml:344-386`) et `scripts/gates/gatesDeCi.mjs:149` ;
  Lustrie reçoit son job ;
- le catalogue : `catalogue.ts:26,43-71`, le § Lustrie de `CATALOGUE.md`, `EQUILIBRAGE-LUSTRIE.md` ;
- `knip.json:15-17` ; le mode d'emploi et ses captures (devenus `projets/lustrie/mode-d-emploi/`) ;
- les tests du pont Godot qui nomment le scénario `colonie-de-lustrie` (`hotes/godot/pont/interlude.hors-store.test.ts:34`)
  restent au noyau : ce scénario de test est celui de #5480, pas celui du projet.

**A3. Rendre le roguelite à Grisefosse.** La page du roguelite redevient celle de Grisefosse, sans lien vers Lustrie ;
les exports de Lustrie quittent la façade (`projets/roguelite/src/noyau/index.ts:93-97`) ; ses recettes et ses tests
partent avec elle. Deux champs perdent leur seul consommateur et se purgent dans la même PR : `anciennePartie`
(`hotes/pions/colonie.ts:31,69`, `hotes/kit/comptoir.ts:17,27-28`, lu par `roguelite/src/lustrie.ts:6`) et
`sousPage` (`scripts/web/construire-une-page.mjs:40-52`, `hotes/kit/sons.ts:53`, lu par `roguelite/construire.mjs:17`). Sur #4947, « Le jeu tel qu'il
est arrêté » se rétablit pour Grisefosse (cadre, colonie, carte et fin de la révision du 2026-12-08 retirés), avec un
renvoi vers l'épique de Lustrie.

**A4. Les tickets.** #6497 et ses sous-tickets passent sous l'épique de Lustrie : #6502 à #6509 prennent le label
`projet:lustrie` ; #6500, ticket de noyau, garde `projet:noyau`. Ce que
`main` couvre déjà se solde, Attendu par Attendu, sonde collée au ticket ; le reste est réécrit à son reste réel.
Les tickets que Lustrie rend sans objet pour Grisefosse (#4958, #4960, #4957, #5051, #4963, #5206, #5374) sont relus
contre Grisefosse rétabli : ils redeviennent des lots de Grisefosse, ou se ferment sans objet, preuve à l'appui.

*Preuve de A* : `npm run typecheck` complet, `npm test -- projets/roguelite projets/lustrie`, `roguelite:recette` et
la recette de Lustrie vertes, `npm run docs:check`, garde des ouvertures (`scripts/guards/ouvertures-des-projets.mjs`).
Aucun comportement de jeu ne change : la partie de Lustrie de la graine 7 (`recette/lustrie.mjs`) se rejoue à
l'identique dans le nouveau projet.

**Notes sur A (aucune erreur de fait relevée par le juge, chemins et lignes confirmés à `8bb1339a3e0c`)** :
- A4 recoupe la « phase 0 » du plan de reprise posé sur #6497 le 2026-12-15 (solde de #6499 à #6509, #5274, #6501,
  #6500) : c'est le même geste, à faire une fois, dans le chantier de A.
- A3 garde Grisefosse : la vision le tranche (« Lustrie et Grisefosse se séparent. Grisefosse reste le roguelite du
  Vieux Monde », l.890). A3 le consigne sur #4947, dont la révision du 2026-12-08 disait l'inverse.
- La colonie déménagée par A2 est le jeu du **jalon 2** (fonder). Le jalon 0 est une seconde campagne du projet, sur
  la partie de campagne (lot 0.5). Après A, `projets/lustrie` porte donc deux machineries de temps : le cycle
  d'interludes de la colonie et le tour de campagne de la tranche, contre M1 (« un seul calendrier, continu »). Cette
  dette a son ticket, T21 : « la colonie de Lustrie passe à la partie de campagne », débloqué par 0.3, porté au jalon 2.
- La ligne `COUCHES` de A1 déclare `pions`. Le jalon 0 se joue dans l'hôte 2D (vision, jalon 0 ; laurent, 2026-12-17, verbatim : « On reste sur l hôte 2D » (courrier sur #7024 et #7025)) :
  la ligne garde son seul affichage `pions`, le lot 0.14 n'y ajoute pas `godot`.

## 3. Jalon 0 — « la tranche », en lots

Solo, cœur 5e, un Skeggi réduit, le Cast Away, Pahuax, une puissance à griefs, deux compagnies rivales, un sterk, un
négociant ; six carrières ; mesuré sans écran, puis joué (vision, partie III). **Hors tranche**, comme la vision le
fixe : dette et thrall, rejeu, coop, langue, combats au-delà du tactique, succession, loi.

Labels : `N` = ticket `projet:noyau` et `type:système`, `L` = ticket `projet:lustrie`. Chaque lot `N` se prouve sur un
scénario ou un banc du noyau avant d'entrer dans le projet, et sert aussi Chroniques (#5580) et Ubersreik (#5993).

### Graphe

```
A ──► 0.1 banc (rouge, au canari)
A, 0.3 ──► 0.5 paquet
0.2 cause et chronique ──► 0.4 issue résumée
0.2, 0.16 drapeaux par compagnie ──► 0.9a contrat
0.2, 0.4, 0.16, T8a motif gardé ──► 0.6a expédition hors scène ──► 0.7 commercer ──► 0.8 grief et réponse
0.9a, 0.6a, 0.8 ──► 0.9b fabrique et emploi
0.2, 0.5, 0.8, 0.9b ──► 0.13 budget, oubli ──► 0.1 vert
#5982 (refonte de l'écriture des combattants, coût de l'entretien ; dans le jalon) ──► ligne « Durée » de 0.1 ──► 0.1 vert
0.3 (#5221 B3), 0.6a, 0.9b ──► 0.6b expédition accompagnée
0.2 ──► 0.10a étapes d'Ambition ; 0.6a, 0.7, 0.9b, 0.10a ──► 0.10b but tiré de l'Ambition
0.2, 0.6a, 0.8, 0.16 ──► 0.15 connaissance, rumeur datée, carte objet
0.5, 0.6b, 0.9a, 0.9b, 0.10a ──► 0.12 six carrières
0.6b, 0.9, 0.10, 0.12, 0.15 ──► 0.14 la tranche jouée
```

- **Première vague, sans bloqueur** : A, 0.2, 0.3, 0.16 et T8a (le motif gardé, part de 0.6a). **Puis** : 0.1 et 0.5
  (après A ; 0.5 attend aussi 0.3), 0.4 et 0.10a (après 0.2), 0.9a (après 0.2 et 0.16).
- **Chemin critique de la mesure verte** : 0.2 → 0.4 → 0.6a → 0.7 → 0.8 → 0.9b → 0.13 → 0.1 vert. La ligne « Durée »
  y ajoute **#5982**, entré dans le jalon 0 par la décision 2 (section 6).
- **Chemin de la ligne « joué »** : 0.6b → 0.12 → 0.14, plus 0.10b et 0.15. **0.14 n'attend pas 0.1 vert** : la partie
  se joue dès que ses lots sont fusionnés ; c'est l'annonce de fin du jalon qui exige les deux (lot 0.14).
- **0.11 est retiré** (section 9, correction 2) et **0.16 naît** de l'audit (éléments 20 et 28) : la numérotation des
  autres lots ne change pas.
- **Ordre des lots du jalon 0** : 0.2, 0.3, 0.16, T8a, 0.1 (rouge), 0.4, 0.9a, 0.10a, 0.5, 0.6a, 0.7, 0.8, 0.9b, 0.13,
  0.15, 0.6b, 0.10b, 0.12, 0.14, puis 0.1 vert.

### 0.1 — Le banc de mesure de la tranche (L)

Détail en section 4. But : le critère d'acceptation devient une commande qui échoue tant qu'il n'est pas tenu.
**Bloqué par** A (dossier du projet). **Débloque** le réglage des bornes et l'annonce de fin du jalon. La ligne
« Durée » est **bloquée par #5982**. Le banc vit au canari tant qu'il est rouge, et entre dans `ci.yml` au vert.

### 0.2 — La cause au journal, et la chronique qui dure (N)

- **But** : chaque fait du monde dit qui, pourquoi et par quelle règle (M6), en donnée typée, et le dit encore dix
  mois et un rechargement plus tard.
- **Existe** : `FaitDuTour` (`src/engine/journal.ts:176`) ; l'ordre de l'IA porte déjà `but` et `cible`
  (`MotifDeLIA`, `tourDeCampagne.ts:94`) ; **`SourceDuFait`** (`journal.ts:77`), qui désigne « l'entité qui la cause »
  par un `EffectSource`, règle (`kind: 'regle'`, `regles.json`) et Activité comprises, résolu au Codex en ids stables
  (`CATEGORY_BY_SOURCE_KIND`, `src/engine/types.ts:606`) : audit 1, EXISTE ; **le rang d'une entrée**, que compte déjà
  `lignesAuJournal` (`src/noyau/etat.ts:707`), avancé au puits unique (`ecrireAuJournal`, `src/noyau/journal.ts:15`) ;
  l'archive sauvegardée `objectifsSoldes` (`etat.ts:675`), seul patron d'archive durable du noyau ; `dansLaChronique`
  et `texteDuFait` côté hôte ; le schéma de sauvegarde des motifs (`src/noyau/persistance/save.ts:437`).
- **Construit** : `FaitDuTour` gagne, sur les genres que posent les lots 0.4 à 0.15, un champ `cause` **requis par le
  type**, fait de deux parts :
  - **la règle** : un `SourceDuFait`, à employer tel quel. La règle est une entité du Codex (`{ kind: 'regle', id }`,
    ou l'Activité de poursuite, de défense ou de fouille), jamais une chaîne de réf de livre : la réf nue reste au
    commentaire et au `source` de l'entrée de donnée, le journal affiche le nom que l'hôte compose ;
  - **l'origine** : ce qui a fait naître le fait, par id stable : un fait antérieur, désigné par **son rang** (celui
    de `lignesAuJournal`, posé sur l'entrée à l'écriture : audit 2, ÉTENDRE, aucun id parallèle), ou l'objectif porté
    (contrat, étape d'Ambition) ou le grief dont il découle ;
  - **la chronique durable** (audit 31) : le journal de l'état ne garde que quarante entrées (sonde de l'audit : 41
    gardées sur 100 écrites), et la chronique n'existe que dans la session. Une origine vieille de trois mois
    renverrait donc à rien. L'état gagne **une archive sauvegardée des faits du tour**, sur le patron de
    `objectifsSoldes`, indexée par le rang, écrite au puits unique et validée à la frontière de `save.ts`. La
    fenêtre de quarante reste ce qu'elle est : l'affichage du récent. Un fait archivé porte les libellés de ses
    sujets à sa naissance, puisqu'un sujet peut quitter l'état (une compagnie dissoute ou oubliée). Ses lecteurs :
    l'origine d'une cause, la chronique des hôtes (`pageDeCampagne` cesse de la recueillir en session, migré dans le
    même chantier), le banc 0.1, le nom gardé de 0.13. Elle n'est pas plafonnée dans la tranche : la ligne
    « Sauvegarde » du banc la juge sur dix mois (moins de 2 Mo) ; si la mesure la dément, la compaction se règle
    dans ce lot, jamais par une fenêtre glissante qui recasserait les renvois.
  Un fait neuf sans cause ne compile pas : c'est la clôture par structure du credo. Les genres existants (`ordre`,
  `rencontre`, `issue`, `levee`, `dissolution`…) gagnent la même cause là où ce plan leur en donne une : la levée de
  réponse (0.8), l'issue résumée (0.4), la dissolution d'une expédition perdue (0.6a).
- **Ce que le plafond du journal ne casse plus** : la cause (son origine pointe un rang de l'archive, ce lot) ; le nom
  gardé d'une compagnie oubliée (le fait `oubli` archivé le porte, lot 0.13) ; la rumeur (elle est un état sauvegardé
  à porteur, pas une entrée du journal, lot 0.15 ; seule sa trace passe par l'archive).
- **Audit rejoué au début du lot** : l'archive des faits du tour et le rang posé sur l'entrée (section 8, ligne 40).
- **Tests** : `src/hote/journal.test.ts` (rédaction par la table unique) ; `src/noyau/tour-de-campagne.hors-store.test.ts`
  (l'ordre de l'IA et sa cause) ; une suite neuve `src/noyau/causes-du-tour.hors-store.test.ts` : remonter d'un fait à
  sa cause sur trois tours ; la remonter encore après cent entrées écrites et un rechargement ; preuve par mutation
  (sans l'archive, le renvoi est orphelin) ; le fait d'un sujet disparu garde son nom.
- **Dépendances** : débloque 0.4, 0.6a, 0.8, 0.9a, 0.10a, 0.13, 0.15. **Prérequis partagé avec** #6998, #6926,
  #6719, #4574, tenus par un autre fil (les PR #7001 et #7002, ouvertes, touchent `src/engine/journal.ts`) : un
  courrier à ce fil avant le design, pour poser la cause et l'archive dans sa forme de journal en données.
- **Ticket** : T4, à ouvrir.
- **Valeurs** : aucune.

### 0.3 — Le tour d'une semaine et l'entre-deux à poste (N)

- **But** : un calendrier que le tour avance d'une semaine (M1), une période de quatre semaines où se clôt
  l'entre-deux de qui reste à son poste, et la rencontre du groupe au tour.
- **Existe** : `ReglageDuTour.duree` ; `jouerLeTourDeCampagne` (`src/hote/tour.ts:121`) ; le compte des semaines
  (`semaineCourante`, `src/engine/gages.ts:19`) ; l'entretien quotidien et la paie hebdomadaire des compagnies au
  travail (`travailDesCompagnies.ts`, `payerLeTravail` `:88`, `retenueAuTravail` `:62`) ; `LeveeDeFaction.rythme` en
  jours ; la clôture canonique de l'entre-deux (`cloreLInterlude`, `interludeFlow.ts:1651`) et son devis calculé une
  fois (`devisDeCloture`, `verdictsDInterlude.ts:1572` : intérêts, argent restant dépensé, Revenus, rétrogradations).
- **Construit** :
  - (a) #5221 B3, repris du plan `docs/plans/2026-12-06-tour-de-campagne-lot-b.md`, récrit depuis `main` (le patch
    hors dépôt n'est pas une source) ;
  - (b) le tour à `duree` d'une semaine prouvé sur l'entretien, la paie et les levées ;
  - (c) la clôture d'entre-deux d'une compagnie à poste, au plus une fois par période (M1, **maison**), **par le même
    devis que le groupe**. `devisDeCloture` et son application se dégagent de `party` **et de `Jeu.interlude`**
    (audit 4) : le devis lit aujourd'hui les Revenus pris et les Revenus dus sur l'interlude ouvert du groupe
    (`itl.perHero[h.id].didRevenus`, `revenueBrass`, `verdictsDInterlude.ts:1578`, `:1594`), que n'a pas une
    compagnie à poste. Le devis reçoit donc cet état d'entre-deux par membre en paramètre : pour le groupe, celui de
    son interlude ; pour une compagnie à poste, celui que dit sa paie. **La paie à poste vaut « Revenus pris »** :
    les semaines payées par `payerLeTravail` ne sont ni recréditées à la clôture, ni suivies d'un Test de gain ou
    d'une rétrogradation (CRB 048 l.19 ; LDB 23 l.33). `cloreLInterlude` et la clôture de période sont les deux
    appelants. Aucune règle neuve, aucun second code de la dépense de fin, aucun second `interlude` ;
  - (d) le compteur de période est le quotient de `semaineCourante` (audit 33). Il ne s'appelle pas « mois » : le
    calendrier impérial a les siens (`toDate().mois`, `src/engine/clock.ts:44`, `:87`). Sa longueur, quatre semaines,
    est une valeur maison portée par une règle optionnelle de `regles`. Dans la suite de ce plan, « clôture du mois »
    désigne cette période.
- **Audit rejoué au début du lot** : l'état d'entre-deux passé au devis (section 8, ligne 41).
- **Tests** : `hotes/texte/tour.hors-store.test.ts` étendu (un tour d'une semaine, la rencontre du groupe) ; une suite
  `src/noyau/tour-a-la-semaine.hors-store.test.ts` : quatre tours d'une semaine valent vingt-huit tours d'un jour pour
  l'entretien et la paie d'une compagnie qui tient ; la clôture d'une compagnie à poste rend le devis que rendrait un
  groupe de mêmes membres ayant pris ses Revenus ; **une compagnie payée quatre semaines n'est ni rétrogradée ni payée
  deux fois** (preuve par mutation : sans l'état passé au devis, elle est rétrogradée) ; sauvegarde en pleine période,
  rechargement, même suite. Les suites existantes de l'interlude (`src/noyau/interlude-flow.hors-store.test.ts`)
  restent vertes sans retouche.
- **Dépendances** : débloque 0.5, 0.6b (par B3), T21. B4 et B5 de #5221 restent ouverts, hors tranche.
- **Ticket** : reprend **#5221** (B3) ; T5, à ouvrir, pour (b), (c) et (d).
- **Valeurs maison** : entre-deux à poste clos par période ; période de quatre semaines ; la paie à poste tient lieu
  de l'Activité Revenus de la période.
- **Coût connu** : un tour d'une semaine garde sept jours d'entretien de l'horloge. C'est le poste que #5982 mesure
  (section 6, décision 2).

### 0.4 — L'issue d'une rencontre hors scène (N)

- **But** : deux compagnies hors scène qui se battent rendent leur issue sans jouer le combat (M2, **maison**).
- **Existe** : la couture `RapportDeRencontre` → `rendreLaRencontre` (`tourDeCampagne.ts:885`, `:1099`) ;
  `rencontreAuxDesDuMonde` (`:969`) dit déjà quelles rencontres n'ont ni siège présent ni compagnie du groupe ; les
  calculs purs de la bataille de masse (`normalizeMights`, `battleOutcome`, `src/engine/massBattle.ts:48`, `:210`,
  ADE II 08 l.13-321) ; **les modificateurs de Puissance en donnée** (`mightModifiers`, `src/data/mass-battle.json:67`,
  exportés par `massBattleMightModifiers`, `src/data/index.ts:816`, ADE II 08 l.36-46), lus par le seul Codex ; **les
  portes du jet de monde** (`openWorldTest`, `src/noyau/rollSeam.ts:946` ; l'étape à table `worldOwner` qu'emploie le
  site, `src/noyau/sites.ts:266`) ; la force que lit déjà l'IA, les membres debout (`forcesHostiles`,
  `tourDeCampagne.ts:352`).
- **Construit** :
  - **la Puissance d'une compagnie par la donnée** (audit 5) : la base de 30 que dit M3 (vision l.513), plus les
    rangées de `mightModifiers`, rendues évaluables par **un champ Condition par rangée** (le vocabulaire existant,
    `docs/vocabulaire-mecanique.md` § Condition), évalué sur les membres. Aucun modificateur n'est écrit en code. Une
    seule fonction la rend, lue aussi par `forcesHostiles` : l'IA et le résumé ne pèsent pas les forces de deux
    façons ;
  - **l'issue**, second producteur du même `RapportDeRencontre`, sans partie dérivée, pour une rencontre « aux dés du
    monde ». **Son dé passe par la porte canonique** : `openWorldTest` ou l'étape à table `worldOwner`, celle des deux
    que la clôture du tour sait jouer sans siège, tranchée au design. **`resolveClash` n'est pas le patron** (audit 6,
    PATRON-DETTE) : il jette hors de la porte (`massBattle.ts:73`, `:95-104`), dette #1067 figée au registre
    (`docs/registre-jets.md:91`, `scripts/guards/lib/rollSeamWhitelist.mjs:138`). Ce lot ne lui ajoute aucun appelant
    sous `src/noyau` et aucune entrée d'exception ; sa dette reste à #1067 ;
  - les pertes réparties sur les membres ;
  - un champ de `ReglageDuTour` (et son refus, `refusDuReglageDuTour`, `tourDeCampagne.ts:136`) qui choisit, pour ces
    rencontres, le combat joué (Chroniques, dont la recette exige `combat.pas.length > 0`) ou l'issue résumée
    (Lustrie). Deux cas réels : le paramètre naît.
- **Tests** : `src/noyau/rencontre-resumee.hors-store.test.ts` (même graine, même issue ; les morts sortent des
  réserves ; aucune rencontre d'un siège présent n'est résumée ; chaque rangée de `mightModifiers` à Condition pèse
  sur un membre qui la remplit) ; un banc de distribution dans le même fichier : sur 200 graines, le camp le plus fort
  gagne plus souvent, borne posée au design ; `src/noyau/roll-seam-exclusivity-guard.test.ts` vert sans entrée
  ajoutée ; la recette de Chroniques inchangée.
- **Dépendances** : bloqué par 0.2 (le fait `issue` gagne sa cause). Débloque 0.6a, 0.7, 0.8. Il ne dépend pas de
  0.3 : le résumé d'une rencontre ne lit pas la durée du tour.
- **Ticket** : T6, à ouvrir. Liens : **#5982**, dont il retire le poste « IA du combat » pour les jeux qui résument ;
  **#1067** (non repris).
- **Valeurs maison** : la Condition des rangées dont le livre ne donne qu'un exemple en prose (tracées au ticket, la
  réf à la rangée) ; la répartition des pertes ; le seuil d'effectif d'une compagnie en scène (M8) reste hors tranche.

### 0.5 — Le paquet de la tranche (L)

- **But** : la campagne du jalon 0 en donnée, sur la partie de campagne.
- **Existe** : `partieDeCampagne` (`src/hote/partieDeCampagne.ts`), `campagneDuPaquet`, le patron
  `projets/ubersreik/{contenu.ts,ubersreik-projet.json,partie.ts}` (profils, levées, réglage du tour) ; `skeggi` dans
  `src/data/naval-ports.json` ; les établissements et leurs offres (`placeServiceSchema`).
- **Construit** : `projets/lustrie/tranche-projet.json` (la Playa, la tour d'Eriksson, l'Eureka, la Dodvakt, le Cast
  Away, Pahuax et son `site`, leurs routes en `etapes`) ; les factions de la tranche et leurs attitudes (Dodvakt,
  réseau skink d'Hexoatl, bande du sterk, maisonnée du négociant, deux compagnies de Défricheurs) ; leurs profils,
  leurs levées (les navires de chaque semaine, Lustria 04 l.7) ; le réglage du tour à la semaine, rencontres
  résumées ; la composition (cœur 5e, groupe d'un héros).
  Plus **les besoins attachés à un lieu fixe, en donnée** (audit 22) : la chasse placardée à la tour d'Eriksson est
  une offre d'établissement à accès conditionnel (`when` et `refus`, `champsDAcces`,
  `src/data/schemas/grammaire/offre.ts:46`), ouverte quand un grief est posé (Conditions `presente`, `attitude`,
  `tenant`, `etat`), écrite dès que 0.9a lui donne poseur et prix. La place que la garnison offre à son lieu
  (`placesOffertes`, 0.9b), aux gages, reste ; la garde du Stockade est aussi une offre d'établissement de la Dodvakt à
  `when`, objet de contrat « tenir un lieu une durée » (`setObjective` à `pendantJours`), dont la tenue lève l'objection
  P8 de #7021 (#7216).
- **Tests** : `projets/lustrie/suites/{partie,recette}.test.ts` sur le modèle de `projets/chroniques/suites/recette.test.ts`
  (deux tours, sauvegarde, rechargement, même tour suivant), chaque test sous le plafond de 60 s, son délai posé par
  le porteur unique de #6579 (section 4) ; garde des ouvertures.
- **Dépendances** : bloqué par A et 0.3 ; ses offres de contrat attendent 0.9a. Débloque 0.1 (au-delà du squelette),
  0.12, 0.13.
- **Ticket** : T7, à ouvrir.
- **Valeurs d'adaptation**, tracées sur l'épique :
  - le nombre d'Étapes Skeggi → Cast Away → Pahuax (Lustria 83 l.7-18 ne donne que les modificateurs) ;
  - la rangée de la table 84 pour Pahuax (42 l.7-11 ; 84 l.21-34), ses gardes (84 l.40-48) ;
  - **son butin** (85 l.11-21), avec une contrainte du critère : il contient **au moins un objet dont la réponse sort
    du territoire**, obsinite (85 l.39) ou pierre de stèle (85 l.51). L'or et les gemmes seuls rendraient la ligne 3
    du critère inatteignable, puisque leur réponse ne quitte pas le territoire de la cité (85 l.27, l.33) ;
  - **le territoire de Pahuax** : les lieux et routes du paquet que la bande de 85 l.27 parcourt. Skeggi n'en est pas ;
  - effectifs et bourses de départ ; rythme et plafond des levées.

### 0.6 — L'expédition d'une compagnie (N), en deux sous-lots

#### 0.6a — hors scène

- **But** : une compagnie de l'IA part vers un site, tire ses Étapes et sa découverte, prend, rentre ou meurt (M2, M3
  « explorer »), par les tables du joueur.
- **Existe** : `stageCount`, `MapRoute.etapes`, `profils-de-voyage.json` ; `MapPlace.site`, `sites.json` ; défenses,
  fouilles et prises (`activities.json`) ; `resoudreLaFouille`, `entrerAuSite`, `fouillerLeSite` (`src/noyau/sites.ts`,
  `actionsDuNoyau.ts:335-341`), qui jettent par la porte canonique (`monoStep`, `openSequence`, `sites.ts:216-224`) ;
  **la rangée gardée au lieu** (`sitesVisites`, `etat.ts:612-613` ; écrite à la sortie, `sites.ts:277-284` ; relue à
  l'entrée, `:159`, `:234` ; test de #6500 vert sur `main`) : audit 11, EXISTE ; **les voyageurs d'un trajet**
  (`VoyageursDuTrajet = 'groupe' | { compagnie }`, `travelFlow.ts:417`), lus par `devisDeTrajet` (`:442`), source
  unique de la marche d'une compagnie (`TrajetDuTour`, `tourDeCampagne.ts:84`) ; `conditionCtxDe(s, compagnie)`
  (`bourseFlow.ts:203`) et `cotisationDeLaCompagnie` (`:72`) ; `ordreDeLIA`, `CANDIDATS` (`:369`), `VALEURS`
  (`:390`) ; `MotifDeLIA` ; `Compagnie.pilotage` (`etat.ts:544`) ; `giveTrapping` vers un héros.
- **Construit** :
  - le but `explorer` dans `BUTS_DE_CAMPAGNE`, avec ses candidats (les lieux à `site`), sa valeur, son poids au profil
    et son entrée au schéma de sauvegarde (`save.ts:437`) ;
  - **le motif gardé d'un tour à l'autre** (T8a) : `MotifDeLIA` (but et cible) passe de l'état du tour à
    `Compagnie.pilotage`, le champ voisin qui s'étend, sauvegardé et validé à la frontière de `save.ts`. C'est la
    moitié « cible persistée » de #6335 ; le but `patrouiller` reste à #6335, que T8a débloque ;
  - **la résolution par affaire, sur le patron `VoyageursDuTrajet`** (audits 10 et 32) : `EtatDeFouille`
    (`sites.ts:107`) et `etapesDuTrajet` (`travelPostes.ts:167`) se paramètrent par les voyageurs, groupe ou
    compagnie, sans second type. **Une seule durée de trajet** : la durée d'une Étape (M1, **maison**) entre dans
    `devisDeTrajet`, que lisent le groupe et la compagnie ; aucun résolveur d'expédition à part ne compte le temps.
    Puis : rangée du site, défense passée ou non, butin posé sur ses membres, retour. Une seule machinerie, deux
    appelants ;
  - **la rangée du site ne se construit pas** : la résolution d'une compagnie lit et écrit `sitesVisites[lieu]`,
    comme le groupe. Deux expéditions voient le même site et les mêmes fouilles closes ;
  - les conséquences d'une prise (`trappings.consequences`, jouées en drapeaux de partie par `resoudreLaFouille`,
    `sites.ts:202-203`) se posent sur **les drapeaux de la compagnie qui prend** (0.16), jamais sur ceux du groupe
    quand c'est une compagnie de l'IA qui pille (audit 15).
- **Tests** : `src/noyau/expedition-hors-scene.hors-store.test.ts` (départ, Étapes comptées par le devis commun, la
  rangée tirée par la compagnie est celle que le groupe trouve ensuite, butin chez un membre, retour ; expédition
  perdue : compagnie dissoute, fait et cause ; le pillage d'une compagnie de l'IA ne pose aucun drapeau au groupe) ;
  `src/noyau/sites.hors-store.test.ts` et `sites-defense.hors-store.test.ts` inchangés pour le groupe ; preuve par
  mutation sur le motif gardé (sans lui, la compagnie rebrousse chemin).
- **Dépendances** : bloqué par 0.2, 0.4, 0.16 et T8a. **Il n'attend plus le reste de #6500**, qui est le bonus de 84
  l.11 et l'éditeur de carte. **Prérequis partagé avec** #6498 (Étapes, lots restants), #5274 (défenses), **#5602**
  (préparation d'une expédition : l'équipement et l'effectif qu'exige une destination) et **#5595** (la forme des
  poids du profil). **En relation avec #6505** (l'expédition du groupe vers un site, même machinerie côté joueur) et
  #6500. Débloque 0.6b, 0.7, 0.8, 0.9b, 0.10b, 0.15.
- **Tickets** : T8a et T8, à ouvrir ; le corps de **#6335** se réécrit à son reste (`patrouiller`), « Bloqué par T8a ».
- **Valeurs maison** : les tables des personnages appliquées aux PNJ (M2) ; une Étape vaut une semaine (M1) ; le
  poids et la valeur du but `explorer`.

#### 0.6b — accompagnée : la scène prend le pas sur le résumé

- **But** : quand un siège marche avec l'expédition, elle se joue une fois, en scène (vision § 1, « La scène prend
  toujours le pas sur le résumé », l.58 ; M2, l.476-478). C'est ce qu'exige la dernière ligne du critère (« part avec une
  compagnie, rentre ou meurt ») et les affaires de l'Éclaireur et du Médecin (0.12).
- **Existe** : le prédicat `rencontreAuxDesDuMonde` (`tourDeCampagne.ts:969`), qui répond déjà pour une rencontre
  (`siegesDeLaRencontre`, `:960` : ni siège présent, ni compagnie du groupe à membre vivant) ; `campsDe` (`:494`), qui
  range ensemble les compagnies non hostiles et fait passer celle d'un siège en premier ; le site en scène pour le
  groupe (`entrerAuSite`, `fouillerLeSite`) ; la rencontre du groupe au tour (#5221 B3).
- **Construit** :
  - le prédicat se généralise : « une affaire de ces compagnies se joue-t-elle aux dés du monde ? », pour une
    rencontre comme pour une affaire de site ou d'Étape. Un seul prédicat, lu par 0.4 et 0.6a ;
  - quand il répond non pour une expédition (la compagnie du groupe est engagée auprès d'elle, 0.9b, et marche avec
    elle), 0.6a ne tire ni rangée, ni défense, ni butin pour ce site : le site s'ouvre en scène pour le groupe, la
    rangée gardée au lieu est la même, et ce que la scène prend est le butin de l'expédition. Les Étapes du trajet
    partagé ont une seule source, celles que joue le groupe ;
  - au sortir de la scène, les faits d'expédition de la compagnie (rentrée, perdue) naissent de ce que la scène a
    joué, avec leur cause ; le contrat de places (0.9a) se solde sur cet état.
- **Hypothèse à juger au design du lot** : au combat d'une défense de site, les membres de la compagnie accompagnée
  entrent dans le camp du groupe par la rangée de camps existante (`campsDe`), sous l'effectif tactique existant ;
  au-delà, c'est M8, hors tranche, et le paquet 0.5 tient les compagnies de Défricheurs sous ce seuil.
- **Tests** : `src/noyau/expedition-accompagnee.hors-store.test.ts` : un groupe engagé auprès d'une compagnie arrive
  au site avec elle ; une seule rangée tirée, un seul butin, aucun fait de fouille hors scène pour cette visite ; le
  groupe mort en scène, l'expédition continue hors scène au tour suivant ; preuve par mutation (sans la bascule, deux
  tirages).
- **Dépendances** : bloqué par 0.6a, 0.9b (l'engagement) et 0.3 (a) (#5221 B3). Débloque 0.12 et 0.14.
- **Ticket** : T17, à ouvrir. En relation avec #6505.
- **Valeurs maison** : aucune au-delà de celles de 0.6a ; le partage du butin suit le contrat de places (0.9).

### 0.7 — Le but `commercer`, et l'or de la partie (N)

- **But** : un objet pris change de mains contre de l'or, entre compagnies et établissements, par l'IA comme par le
  joueur.
- **Existe**, et ne se construit pas :
  - **le transfert d'un objet entre deux porteurs quelconques**, compagnies de l'IA comprises (`patchDuTransfert`,
    `src/noyau/monde/carrier.ts:120`, avec ses faits de possession et d'argent ; cœur du verbe `transmettreLObjet`,
    `actionsDuNoyau.ts:253`) et le mouvement de l'or (`debitBourse`, `creditBourse`, `bourseFlow.ts:265`, `:271`) :
    audit 13, EXISTE, sonde rejouée par l'audit (objet et 240 sous d'une compagnie à l'autre, or conservé) ;
  - **la prise d'une offre de lieu par une compagnie de l'IA** (`prendreLOffre(etablissement, offre, compagnie?)`,
    `actionsDuNoyau.ts:386` ; refus `refusDeLOffreDuService(s, …, compagnie)`, `src/noyau/lieuFlow.ts:249`) et la
    délégation par laquelle l'IA agit avec les verbes du joueur (`src/noyau/delegationDuPlan.ts`, `jouerPourLIA`,
    `src/noyau/cascade.ts:2604`) : audit 34, EXISTE, dix-sept tests verts
    (`src/noyau/achat-au-lieu-d-une-compagnie.hors-store.test.ts`) ;
  - la vente (`sellGain`, `src/noyau/merchantFlow.ts:1054`), le négoce de cargaison, l'offre d'établissement et son
    `negoce` ; les bourses (`bourseDeLaCompagnie`, `bourseFlow.ts:181`).
- **Construit** :
  - **le but `commercer`**, réduit à ce que la tranche compte : porter ce qu'on détient au lieu où un acheteur le
    prend, et **choisir cet acheteur**. L'acte lui-même passe par les verbes existants : l'offre d'achat de la
    maisonnée du négociant se prend par `prendreLOffre(…, compagnie)`, et l'objet va à un membre de la maisonnée par
    `patchDuTransfert`, au lieu de disparaître chez un marchand de scène. L'acheteur **détient** ensuite l'objet.
    Aucun chemin d'acte propre à l'IA. Le transport de cargaison entre ports attend le deuxième port (jalon 1) ;
  - **l'or de la partie** (audit 14, NEUF confirmé par deux méthodes), une fonction pure du noyau qui **compose** les
    parts existantes et somme tous les détenteurs : les bourses de toutes les compagnies (`bourseDeLaCompagnie`),
    groupe compris, les dépôts (banque, planque, `GenreDeDepot`, `src/engine/activities.ts:686`), les caisses des
    établissements et des Entreprises (`EtatDeJeu.entreprises`). L'inventaire des détenteurs se fait au design contre
    `docs/structures-donnees.md`. Elle sert deux lecteurs : le test de conservation de ce lot et la ligne « Or total »
    du banc.
- **Tests** : `src/noyau/commercer.hors-store.test.ts` (une compagnie de l'IA porte son butin à l'acheteur et le lui
  vend par le verbe du joueur ; l'objet est chez un membre de l'acheteur ; les bourses bougent d'autant ; l'or de la
  partie est conservé par la fonction ci-dessus). La suite d'achat d'une compagnie reste verte sans retouche.
- **Dépendances** : bloqué par 0.6a. Débloque 0.8. **Prérequis partagé avec #5399** (acheteur préféré, Lustria 85
  l.7), qui reste à son ticket : la tranche vend au prix de base ; et avec **#5595** (poids du profil).
- **Ticket** : T9, à ouvrir.
- **Valeurs maison** : poids et valeur du but ; le prix de rachat par un PNJ suit la vente existante.

### 0.8 — Le grief qui suit l'objet, l'état de la puissance et la réponse (N)

- **But** : ce qu'on prend à une puissance crée un grief attaché à l'objet ; la réponse, à la mesure de l'objet, va à
  qui le détient (§ 2 ; Lustria 85 l.23-51).
- **Existe** : `EtatDeJeu.poursuites` (`etat.ts:615`) et `poursuivants` (`src/noyau/sites.ts:111`) ; les cinq
  poursuites de Lustria 85 en donnée, qui disent déjà, par objet, quelle réponse il déclenche (`poursuite.prises`) et
  ce qu'elle vise (`expedition`, `croissance`) ; le second canal « objet pris, conséquence »
  (`trappings.consequences`, `src/data/schemas/defs/trappings.ts:309`) ; le transfert unique (`patchDuTransfert`,
  0.7) ; les attitudes ; l'hostilité entre compagnies, **par faction seulement** (`hostilite`,
  `tourDeCampagne.ts:483-486`), que lisent `forcesHostiles` (`:352`), les candidats de `chasser` (`:373`) et les camps
  d'une rencontre (`campsDe`, `:495`) ; `MotifDeLIA`, dont la cible est **un lieu** (`:94`) ; la levée
  (`LeveeDeFaction`, `leverLesCompagnies`, `poserUneCompagnie`, `:182`, `lieuDeLaLevee`, `:840`).
- **Construit** :
  - **le registre** : `poursuites` devient un registre de griefs (objet, lésé, auteur s'il est connu, date, et l'id de
    la poursuite de `activities.json` que l'objet déclenche). La mesure n'est pas recopiée : elle se lit sur l'entrée
    de poursuite. **Le détenteur n'est pas recopié non plus** : il se lit sur le porteur de l'objet, et le fait
    `grief déplacé` naît au transfert unique, `patchDuTransfert`, que la vente de 0.7 emploie. Aucune garde de
    synchronisation entre le registre et les sacs. Rendre l'objet éteint le grief. La poursuite en scène du groupe
    lit le même registre : la liste d'ids disparaît, ses consommateurs (`sites.ts:112-200`, `:282`,
    `travelFlow.ts:512`) et sa sauvegarde (`save.ts:302-303`) migrent dans le même chantier ;
  - **le second canal est absorbé** (audit 15) : les `consequences` d'un objet pris cessent d'être des drapeaux de
    partie posés à la fouille. Elles se lisent sur le registre (le grief de l'objet, sa règle en part « règle » de la
    cause) ; ce qu'un lecteur exige encore en drapeau se pose sur la compagnie qui a pris (0.16). L'inventaire des
    lecteurs de ces drapeaux se fait au design ;
  - **la mesure par objet**, portée par l'entrée de poursuite (`poursuiteDuPillageSchema`,
    `src/data/schemas/defs/activities.ts:203`, deux champs de donnée : le profil de la force dépêchée et sa portée) :

    | Objet | Force dépêchée | Portée | Réf | Statut |
    |---|---|---|---|---|
    | or, gemmes | une bande de 6 Saurus et 6 Skinks | **ne sort pas du territoire** de la cité : le grief ne répond plus dès que l'objet en est sorti | 85 l.27, l.33 | RAW |
    | obsinite | une équipe d'élite (6 Caméléons, ou Terradons, ou Chevaliers), « proportionnée à la valeur » | dépêchée après les pillards, sans borne de territoire | 85 l.39 | RAW |
    | restes de monstres, œufs | une cohorte, quand l'objet le justifie | après les voleurs | 85 l.45 | « might justify » : **maison** |
    | pierre de stèle | une armée contre la colonie qui l'abrite | le lieu qui abrite l'objet | 85 l.51 | RAW |
    | pierre de stèle, la relève | une autre armée si la première est défaite | le même lieu | 85 l.51 | « In some cases … may » : **règle optionnelle maison** |
    | plaque sacrée | une armée | par-delà les océans | 85 l.51 | RAW |

  - **comment la réponse vise le détenteur** (correction 2 du juge) : une rencontre ne se forme qu'entre compagnies
    hostiles, et `chasser` ne voit que des forces hostiles ; une maisonnée sans faction, ou d'une faction que le
    réseau skink ne hait pas, ne serait jamais visée. **Le prédicat unique `hostilite` gagne une seconde source, le
    grief** : tant qu'un grief vit et que l'objet est dans sa portée, toute compagnie de la faction lésée est hostile
    à la compagnie qui détient l'objet, quelle que soit sa faction. `forcesHostiles`, les candidats de `chasser` et
    `campsDe` le lisent sans retouche : le lieu où se trouve le détenteur devient un candidat, relu au registre à
    chaque tour, et la rencontre se forme quand la compagnie levée l'atteint. `MotifDeLIA.cible` reste un lieu ; la
    compagnie levée pour un grief garde ce grief pour origine (0.2), et son `chasser` ne retient que le lieu du
    détenteur (son `conquerir`, le lieu qui abrite l'objet). L'or sorti du territoire n'est plus dans la portée :
    l'hostilité tombe. Le détenteur peut être le groupe : la rencontre a alors un siège et se joue en scène ;
  - **la réponse par la levée** : à la clôture du mois, une puissance qui a un grief mûr lève, par la levée existante
    (une levée déclenchée, même pose), une compagnie au profil de la force de l'objet. Le fait `levee` porte le grief
    pour cause. Ce n'est pas un poids ajouté à des compagnies déjà là : la force est dépêchée, à la taille que dit le
    livre. C'est le pas mensuel de M3 réduit à sa branche « un grief mûr » ; les autres branches (défendre, but du
    livre, s'enrichir) naissent avec les puissances actives du jalon 1 ;
  - **l'état de la puissance** (vision l.68-69 ; audit 18, NEUF confirmé), sans second stockage : une lecture pure qui
    compose sa force (la somme des Puissances de ses compagnies, fonction de 0.4, M3), ses lieux (`tenants`), **ses
    biens** (la fonction d'or de 0.7 restreinte à ses compagnies et à ses lieux), son humeur (`attitudes`) et ses
    griefs (le registre). **Son but en cours** n'y est pas : il naît avec le pas mensuel complet du jalon 1. Le banc
    et le carnet la lisent.
- **Audit rejoué au début du lot** : l'hostilité par grief au prédicat `hostilite`, et le détenteur lu sur le porteur
  (section 8, ligne 38). C'est l'un des trois symboles que le juge a demandé de réauditer.
- **Tests** : `src/noyau/griefs.hors-store.test.ts` : naissance à la prise ; déplacement au transfert, sans champ
  recopié ; **la compagnie levée et l'acheteur, de factions non hostiles, se rencontrent : un fait `rencontre` les
  met face à face** (preuve par mutation : sans la seconde source d'hostilité, aucune rencontre sous aucune graine) ;
  l'acheteur qui a changé de lieu est encore visé au tour suivant ; la levée a la force de l'objet ; l'or sorti du
  territoire ne déclenche plus rien ; la relève d'une armée défaite **suit sa règle optionnelle** (active : une
  relève ; inactive : aucune) ; extinction à la restitution ; le pillage d'une compagnie de l'IA ne pose pas ses
  conséquences au groupe ; sauvegarde. `src/noyau/sites.hors-store.test.ts` vert sur le registre.
- **Dépendances** : bloqué par 0.2, 0.4, 0.6a, 0.7, 0.16. Débloque 0.9b (la chasse), 0.13, 0.15 et la troisième ligne
  du critère.
- **Ticket** : reprend **#6501** (ouvert, libre, sous #5274), après sa sonde de phase 0 : son Attendu « y compris
  quand elle frappe plus tard » est ce lot. Corps à réécrire au reste mesuré.
- **Valeurs maison**, tracées au ticket (règles optionnelles, taguées `maison`, surchargeables) :
  - **la relève de l'armée pour une stèle** (85 l.51, latitude laissée au MJ) : point de départ, une seule relève,
    tant que la stèle n'est pas rendue ;
  - ce que le livre laisse au MJ pour les restes de monstres (85 l.45) : point de départ, les œufs seuls ;
  - le délai de mûrissement (point de départ : la clôture du mois suivant la prise) ;
  - l'étendue de l'hostilité née d'un grief (point de départ : toute la faction lésée contre la seule compagnie
    détentrice) ; la conversion des forces nommées en profils de levée.
  N'est **pas** maison : la portée de l'or et des gemmes (85 l.27, l.33).

### 0.9 — Le contrat, sa fabrique et l'emploi (N)

- **But** : une offre de lieu dont le service est un objectif (M4), prise par le joueur ou par l'IA, née d'un besoin.
- **Existe** : `offreSchema` (`src/data/schemas/grammaire/offre.ts:40-51`), son accès conditionnel (`champsDAcces`,
  `:46`), `prixSchema` et son `payeur` (`mecanique.ts:647`), `placeServiceSchema.offres` ; **l'objectif** (`Objective`,
  `etat.ts:326` : id stable, texte, `deadline`, `quand`), posé par `setObjective`, soldé par
  `solderLesObjectifsAtteints` à la couture unique `relireLesConditionsDEtat` (`combatEffects.ts:3320`, #5213), archivé
  (`objectifsSoldes`) ; l'ordonnanceur (`ScheduleSpec`, `src/data/schemas/defs-scenes/effets.ts:124`, `:644`) ; la
  prise d'une offre par une compagnie (`prendreLOffre(…, compagnie)`, 0.7) ; `gagesHebdo` ; `candidatsOfferts`
  (`engagement.ts:302`) et `changerDeCompagnie(heros, compagnie, { aGages })` (`actionsDuNoyau.ts:217`), qui prend
  déjà une compagnie cible quelconque ; `Combatant.gages` et `patron` (`src/engine/types.ts:1510`, `:1507`) ; la paie
  à poste (`Compagnie.travail`, `etat.ts:549` ; `seMettreAuTravail`, `payerLeTravail`) ; `zonesDuCarnet`.
- **Construit**, en deux sous-lots :
  - **0.9a, le contrat** : c'est un `Objective` qui gagne **un porteur** (un héros ou une compagnie ; absent : la
    partie, comme aujourd'hui), plus ce que l'offre gagne : un poseur, un prix payé de la bourse du poseur au solde,
    exclusif ou ouvert.
    - **La clé d'un objectif devient (porteur, `id`)** (correction 3 du juge). La pile se clé aujourd'hui par le seul
      `id` : deux porteurs de la même étape ou du même contrat s'écraseraient, et le second solde ne serait pas
      archivé. Les quatre lecteurs migrent dans le même chantier : `setObjective` (`combatEffects.ts:2312`),
      `solderLesObjectifs` (`:3298-3305`), `clearObjective` sans `id` (`:2322`, qui ne solde plus que les objectifs
      de la partie, jamais un contrat ni une étape portés) et le récap de chapitre (`src/noyau/chapitreRecap.ts:70`,
      qui ne lit que les objectifs de la partie). Un objectif sans porteur garde sa clé d'aujourd'hui.
    - **L'échéance** (audit 35) : `deadline` n'a aucun lecteur de règle, c'est un compte à rebours d'affichage.
      L'échec est la seconde issue de `solderLesObjectifs` (`:3297`), déclenchée par l'ordonnanceur existant ;
      l'archive dit l'issue, et le récap ne compte que les objectifs atteints.
    - **La relecture au contexte du porteur** (audit 20) : `solderLesObjectifsAtteints` passe le porteur à
      `conditionCtxDe(s, compagnie)` ; les drapeaux lus sont ceux de la compagnie porteuse (0.16), pas ceux du
      groupe ; pour une compagnie de l'IA, la relecture a lieu à la clôture du tour.
    - Son cycle (offert, pris, rempli, échoué) se lit sur l'offre et sur les deux piles ; ses faits au journal ; sa
      ligne au carnet (`carnet.affaires`). Les objets de contrat de la tranche : atteindre un site avec une compagnie
      (les places d'une expédition), tenir un lieu une durée (garde : la garde du Stockade, `quand: position` tenu
      `pendantJours`, #7216 ; la place du Soldat reste en 0.9b), escorter une compagnie (escorte), tuer ou reprendre
      (chasse). L'inventaire des Conditions manquantes se fait contre `docs/vocabulaire-mecanique.md`.
  - **0.9b, la fabrique et l'emploi** :
    - **le besoin attaché à un lieu fixe n'est pas du code** (audit 22) : c'est une offre authorée à `when`, écrite
      au paquet (0.5). Le fait `contrat offert` naît quand son `when` devient vrai, avec sa cause ;
    - **seul le poseur dynamique se construit** : l'expédition en partance qui pose ses places, la compagnie levée
      pour un grief qui pose une chasse. Aucune n'a d'établissement ;
    - **le but `servir`** de l'IA prend un contrat ouvert **par `prendreLOffre(…, compagnie)`** et la délégation
      existante (audit 34), sans chemin d'acte propre ;
    - **l'engagement d'un héros du joueur auprès d'une compagnie de l'IA** (audit 23) : le geste
      `changerDeCompagnie` prend déjà toute compagnie ; `candidatsOfferts` ne l'offre que vers le groupe, et aucun
      champ ne dit un employeur qui soit une compagnie (`patron` désigne un héros). Deux branches, tranchées au
      design : l'employeur est une compagnie sur `patron` ou `gages`, et le héros garde sa compagnie d'un seul qui
      marche avec elle (`campsDe` range déjà ensemble les compagnies non hostiles) ; ou le héros entre dans sa
      réserve par le geste existant. La première évite un changement de siège ; elle est l'hypothèse de départ ;
    - **l'employeur qui paie** (audit 36 ; M1, vision l.449-450) : `Compagnie.travail` et `payerLeTravail` paient
      aujourd'hui les Revenus d'une compagnie à un lieu, sans payeur. Le poste gagne son établissement et son
      employeur : quand il y en a un, la paie sort de sa bourse (un transfert, plus une création d'or) ; sans
      employeur, rien ne change.
- **Audit rejoué au début de chaque sous-lot** : la clé (porteur, `id`) et l'issue d'échec (0.9a ; section 8, lignes
  37 et 44) ; l'employeur d'un héros et le payeur d'un poste (0.9b ; ligne 42).
- **Tests** : `src/noyau/contrats.hors-store.test.ts` (cycle complet ; **deux porteurs du même `id` ne s'écrasent pas,
  et chacun est archivé à son solde** ; un `clearObjective` sans `id` laisse les objectifs portés ; échéance passée :
  échec, que le poseur garde ; paiement ; exclusif contre ouvert ; un objectif sans porteur se solde comme avant) ;
  `src/noyau/chapitre-recap` vert sur les seuls objectifs de la partie ; `src/noyau/fabrique-de-contrats.hors-store.test.ts`
  (une offre à `when` s'ouvre quand le besoin naît ; une expédition en partance pose ses places ; une compagnie de
  l'IA prend et remplit par le verbe du joueur) ; `src/noyau/engagement-aupres-d-une-compagnie.hors-store.test.ts` ;
  `src/noyau/travail-des-compagnies` étendu (la paie sort de la bourse de l'employeur, l'or de la partie est
  conservé) ; `src/hote/ecran.hors-store.test.ts` pour le carnet.
- **Dépendances** : 0.9a bloqué par 0.2 et 0.16 ; 0.9b bloqué par 0.9a, 0.6a (les places d'une expédition) et 0.8
  (la chasse). **Prérequis partagé avec #5595** pour le poids de `servir`. Débloque la deuxième ligne du critère,
  0.6b, 0.10b, 0.12, 0.13 et 0.14. #5064 est satisfait pour sa part d'offre.
- **Tickets** : T10 et T11, à ouvrir, sous #5064.
- **Valeurs maison** : le prix (gages du Statut demandé × durée prévue + prime de risque, M4) ; la prime par
  destination ; le poids du but `servir`.

### 0.10 — Les Ambitions à conditions (N)

- **But** : une Ambition est un arc d'étapes dont le jeu constate la condition (§ 6) ; celle d'une compagnie
  fixe son but (M3).
- **Existe** : le texte libre ; **la fin de séance par le modèle du héros** (`ModeleDeProgression.finDeSeance`,
  `modeleDeProgression.ts:146` ; cases `ambitionPersonnelleProgres` et `ambitionPersonnelleLongue`, `:88` ;
  `recompenseDeLaSeance`, `session.ts:20` ; `pxDuBareme`, `:240` ; le refus de case, `choixDeFenetre.ts:149` ;
  PR #6701) ; **l'objectif à Condition** (`Objective.quand`, `relireLesConditionsDEtat`) ; `crediterLesPx`
  (`src/noyau/partyFlow.ts`).
- **Construit** :
  - **0.10a** : une étape d'Ambition est un `Objective` porté par un héros (le porteur de 0.9a : même champ, même clé
    (porteur, `id`), second cas réel : deux héros peuvent suivre la même étape du catalogue), dont le `quand` est sa
    condition ; le catalogue des étapes est une donnée (libellé, Condition ; audit 24, NEUF confirmé, sur la
    grammaire existante), et l'Ambition d'un combattant une suite d'étapes du catalogue. La validation par le jeu
    **est** le solde de `quand` : aucun second mécanisme. La récompense passe par les deux cases existantes de
    `finDeSeance` : à la fin d'une affaire (la séance de la 5e, M0, **maison**), la case « progrès réel » vaut « une
    étape soldée pendant l'affaire », la case « accomplie » vaut « la dernière étape soldée », au lieu de la coche du
    joueur ; les PX restent ceux de `pxDuBareme`. Sans catalogue (un jeu en 4e, un héros au texte libre), la coche du
    joueur reste. La ligne au carnet.
  - **0.10b** : l'Ambition de groupe est portée par la compagnie (Lustria 81 l.17 ; LDB 05 l.816), sans chef ;
    l'étape en cours d'une compagnie de l'IA déclare sa conduite (`conduite: { but, lieu? }`), qui donne à
    `ordreDeLIA` son but et sa cible ; sans étape qui en déclare, les poids du profil décident, et le repli passe
    avant tout.
- **Audit rejoué** : la clé (porteur, `id`) est auditée une fois, au début du premier des deux lots 0.9a et 0.10a qui
  part ; ce lot la pose et migre les quatre lecteurs, l'autre l'emploie.
- **Tests** : `src/noyau/ambitions.hors-store.test.ts` (étape soldée quand la condition devient vraie, acquise
  ensuite, PX une fois par affaire, accomplissement à 250 PX, CRB 017 l.25 ; **deux héros à la même étape : chacun la
  solde à son tour, les deux soldes sont lus par `finDeSeance`** ; la fin de séance d'un héros sans catalogue
  inchangée) ; `src/noyau/tour-de-campagne.hors-store.test.ts` : une compagnie dont l'étape en cours est « trouver une
  carte » prend `explorer` vers le site.
- **Dépendances** : 0.10a bloqué par 0.2 (le fait de l'étape soldée porte sa cause). 0.10b bloqué par 0.6a, 0.7,
  0.9b, 0.10a. **Prérequis partagé** : #4924 (saisie de l'Ambition au créateur, bloqué par #3009), #6918 (les
  Ambitions à la page Identité de la création, voisin du lot tenu #6916) ; **#5595** pour 0.10b, qui change la forme
  du profil (`ordres.buts`).
- **Tickets** : T19 (0.10a) et T12 (0.10b), à ouvrir. #4924 n'est pas repris.
- **Valeurs maison** : la séance de la 5e vaut une affaire (M0) ; le catalogue initial des conditions. **Adaptation** :
  les Ambitions de la tranche, tirées de Lustria 81 l.11-27 ; seule « Find a map » est dans la tranche, écrite au
  lot 0.12.

### 0.11 — retiré

Le Défricheur est offert tel quel sous le cœur 5e (vision l.908-909 ; CRB 116 l.7 ; `offertASonEdition`). Il n'y a ni
conversion, ni entrée `defricheur-5e`, ni ticket. La preuve de création est une sonde du lot 0.12.

### 0.12 — Six carrières : place, paie, une affaire (L)

- **But** : le critère de fini d'une carrière (§ 4) pour Soldat, Garde, Éclaireur, Pilleur de tombes, Médecin,
  Défricheur.
- **Existe** : Revenus (`testDeGain`, `verdictsDInterlude.ts:1413` ; le gain unique `gainDesRevenus`,
  `verdictsDInterlude.ts:391`, CRB 048 l.143-153), pris au tour par l'ordre `travailler` (#7147) ; la place qu'une
  compagnie offre à son lieu et ses gages (`placesOffertes`, `src/noyau/creation/engagement.ts:334`, 0.9b) ; soins
  hors combat ; défenses de site ; Activités de voyage, dont **« Établir des cartes »** (`etablir-cartes`,
  `activities.json`, EDOC p.34 : son achèvement donne une `carte` dont le sujet est la route en cours ; sous le profil
  `edoc`, elle rend l'Orientation Accessible par `hasItem.duTrajet`, livré par #6498 B2b ; sous `lustrie`, #6498) ; les
  lieux du paquet (0.5) ; les six carrières offertes sous le cœur 5e.
- **Construit** : la place n'est pas une donnée du projet, elle se dérive de la position de la compagnie qui embauche ;
  l'employeur est la faction qui embauche, ou personne ; la paie, les gages (0.9b) ou les Revenus (#7147, ordre
  `travailler`). L'affaire de chaque carrière :

  | Carrière | Embauche | Affaire |
  |---|---|---|
  | Soldat | la garnison de la Dodvakt, au Stockade | ses rencontres, jouées en scène (`rencontreAuxDesDuMonde` faux) |
  | Garde | les Défricheurs | l'escorte de leur expédition jusqu'à la visite de Pahuax (expédition accompagnée, #7015) |
  | Éclaireur | les Défricheurs | `etablir-cartes`, Test étendu cumulé d'Étape en Étape |
  | Pilleur de tombes | les Défricheurs | la visite de Pahuax en scène : `entrerAuSite`, ses défenses avant la fouille |
  | Médecin | les Défricheurs | `monter-camp` : le bilan de l'Étape ouvre son camp |
  | Défricheur | personne : il mène le groupe | recrue à gages (LDB 75), `ordonner` ; au travail, ses Revenus |

  En donnée du projet, l'Ambition de groupe « Find a map » (Lustria 81 l.20), qu'une rumeur du Cast Away révèle au
  carnet et dont la carte se vend au quartier des Étrangers (#7312).
- **Preuve** :
  - `projets/lustrie/suites/carrieres.test.ts` : chaque cas déclaré par la suite (carrière, faction qui embauche ou
    personne, affaire), sans entrée de `careers.json` nommée : la place offerte au lieu de la compagnie, les gages
    (`gagesHebdo`) débités de l'employeur, ou les Revenus de la semaine ; l'affaire jouée ;
  - une **sonde** collée au ticket, non committée : la création d'un Défricheur sous le cœur 5e par la procédure de
    `src/noyau/creation`, commande et sortie. Si la forme des carrières du CRB (CRB 018) exige ce qu'une carrière de
    supplément n'a pas, la sonde le montre : c'est alors la classe de toutes les carrières des livres sans cœur, à
    mesurer dans un ticket sous #5358, pas un cas Défricheur.
- **Dépendances** : bloqué par 0.5, 0.6b (les affaires de l'Éclaireur et du Médecin se jouent dans l'expédition
  accompagnée), 0.9, 0.10a, #7148 (le groupe ouvert à la Playa), #7147 (Revenus), #7093 (PX d'étape). **Prérequis
  partagé** avec #6498. **Il n'attend plus #6581** (correction 7 du juge) : la carte de l'Éclaireur naît en jeu,
  avec son sujet, par l'Activité existante ; #6581 n'apporte qu'un sujet écrit en donnée pour une carte vendue par un
  marchand ou posée dans un butin, ce que la tranche ne demande pas. Débloque 0.14.
- **Ticket** : #7021. En relation avec #5358 (Lustria ch. X) et #6581.
- **Valeurs d'adaptation** : la rumeur, le prix et la vente unique de la carte de Huatl (#7312).

### 0.13 — Le budget du monde : sources, puits, oubli (N puis L)

- **But** : dix mois ne vident ni ne saturent le monde (M2).
- **Existe** : `LeveeDeFaction.plafond` ; `dissolution` et `mort` au journal (`dissoudreLesCompagnies`,
  `tourDeCampagne.ts:821`, `:829`) ; `videeParLaMort` (`src/noyau/compagnies.ts:72`) ; l'entretien ; la dépense de fin
  d'entre-deux (0.3 c), qui est un puits d'or ; l'archive des faits du tour (0.2).
- **Construit** : au noyau, l'oubli d'une compagnie pilotée, second motif de la dissolution existante, jugé à la
  clôture du tour, après le délai que règle le jeu (`ReglageDuTour.oubli`, valeur d'adaptation du projet, jamais une
  règle optionnelle). **Elle n'est pas oubliée tant qu'elle tient** (vision l.483-485) une place (un nœud de la carte
  ou un poste), un objectif qu'elle porte ou pose (contrat), un grief, **ou un lien avec un personnage** : elle emploie
  un héros détaché (0.9b) ; ni en expédition. La dette sort du lot : aucune ne désigne une compagnie. Elle sort de
  l'état par le chemin de la dissolution, sous un fait dont la cause dit l'oubli. **Son nom reste à la chronique**
  parce que ce fait, archivé (0.2), porte le nom de la compagnie et de ses membres vivants au moment du fait : il survit à la fenêtre
  de quarante entrées et au rechargement. La faire ressortir quand on la cherche (même phrase de la vision) n'est pas
  dans la table du jalon 0 : le fait garde ce qu'il faut pour le jalon 1. Au projet, le réglage des levées, des
  bourses et du délai jusqu'à tenir les bornes.
- **Tests** : `src/noyau/oubli.hors-store.test.ts` (oubli au délai ; **la compagnie qui emploie un héros après avoir
  soldé son contrat n'est pas oubliée** ; le nom se relit à la chronique après cent entrées et un rechargement) ; les
  bornes du banc 0.1.
- **Dépendances** : bloqué par 0.2, 0.5, 0.8, 0.9b. Débloque la mesure verte.
- **Ticket** : #7022.
- **Valeurs d'adaptation** : le délai d'oubli (99 jours à Skeggi, #7129) ; le budget (compagnies actives par théâtre, PNJ nommés par lieu).

### 0.14 — La tranche jouée (L)

- **But** : la dernière ligne du critère, d'abord à l'hôte texte, puis dans l'hôte 2D (`pions`).
- **Existe** : l'hôte texte et ses parties rejouées (`hotes/texte/*.jsonl`, `hotes/texte/coeur.hors-store.test.ts`) ;
  la page de colonie de l'hôte 2D (`projets/lustrie/page.ts`) ; le carnet à l'écran ; les gabarits du kit commun (`hotes/kit`).
- **Construit** : (a) une partie rejouée à l'hôte texte, `projets/lustrie/recette/aventurier.jsonl` : débarquer à la
  Playa (le groupe ouvert y est posé, #7148), prendre un contrat au tableau de la tour d'Eriksson, partir avec une compagnie (0.6b), rentrer, lire au
  carnet l'étape d'Ambition franchie ; (b) les deux écrans, carnet et tableau d'annonces, dans l'hôte 2D (`pions`), montés par les gabarits
  du kit commun sur leurs maquettes validées ; la ligne `COUCHES` du projet garde son seul affichage `pions`.
- **Tests** : `projets/lustrie/suites/joueur.test.ts` (rejoue le JSONL, même journal) ; tests DOM des deux écrans de l'hôte 2D
  et passe des maquettes (`npm run godot:maquettes`).
- **Dépendances** : bloqué par 0.6b, 0.9, 0.10, 0.12, 0.15 ; (b) est **bloqué par T20** (les deux maquettes : aucune
  maquette de tableau d'annonces n'est dans `validees.json` ; `carnet-carnet` ne porte ni contrat ni Ambition). (a) ne
  l'attend pas.
- **Ticket** : T16, à ouvrir ; T20 pour les maquettes.
- **Ce que l'annonce peut dire** : le critère dit « voit sur son carnet », un attendu qui se juge à l'écran. Après
  (a), l'annonce dit « mesuré et joué en texte, écran de l'hôte 2D en attente de T20 », jamais « fini » ; le jalon et T16
  restent ouverts jusqu'à (b) (fiche `user-doctrine-fini-sans-reste`).
- **Valeurs** : aucune règle ; la maquette se valide sur carte.

### 0.15 — La connaissance par compagnie, la rumeur datée et la carte objet (N)

- **But** : la ligne « Rumeurs, cartes, brouillard » de la table du jalon 0 (vision l.919 ; M6, l.566-572) : chaque
  compagnie sait ce qu'elle sait, une rumeur de prix est un fait daté à son porteur, **une carte est un objet qui révèle
  un lieu à son porteur, avec sa date**.
- **Existe** : `MapPlace.when` ; le site connu ou à découvrir (`MapPlace.site`, `surPiste`) ; les drapeaux par
  compagnie au contexte des Conditions (0.16) ; la rumeur commerciale datée (`TradeRumour.heardDay`, état sauvegardé
  `tradeRumours`), « non consommée, sans expiration » (MSRC 13 l.180) ; la carte, objet à sujet (`carte`,
  `carte-marine`, `specsSource: lieuxDeLaCarte`), née en jeu par `etablir-cartes`, lue par `hasItem.duTrajet`,
  transmise par `patchDuTransfert` ; l'archive des faits (0.2).
- **Construit** (livré par #7023, design jugé) :
  - **une seule porte des routes connues** (`routesConnues`) : une route n'est offerte que si son autre bout est dans
    le brouillard de l'acteur. Elle est lue par l'offre d'ordres et le chemin de l'IA pour tous ses buts, le refus
    d'ordonner, le départ du groupe et la carte cliquable ; les tirages d'un lieu (rumeur de marché, port au hasard) ne
    tirent que dans le brouillard ;
  - **le savoir d'un site reste un fait du monde** (`sitesVisites`) : une fouille close l'est pour tous (maison) ;
  - **la carte révèle** : une compagnie connaît les lieux que couvrent les cartes que portent ses membres (les deux
    bouts de la route sujet, ou les lieux de la région sujet), par la lecture des sacs, jamais un drapeau recopié ;
    **avec sa date** : `ItemInstance.jourDuSujet`, posé à la naissance avec le sujet (un trajet sans jour ne compile
    pas), validé à la save. Elle ne fait rien expirer (EDOC 08 l.163). #6581 apportera le sujet écrit en donnée d'une
    carte vendue ou trouvée, par la même naissance datée ;
  - **l'auteur d'une prise est poursuivi** (`GriefDeLObjet.auteur`) : la réponse vise le détenteur et l'auteur, chacun
    dans sa portée, sans condition de savoir (Lustria 85 l.27, l.39, l.45) ;
  - **la rumeur de prix a un porteur** (`TradeRumour.porteur`), n'agit que pour sa compagnie et se relit au carnet ;
    elle ne vieillit pas et n'est jamais fausse (MSRC 13 l.180). La Demande accrue d'un port (MDG 15 l.259) reste un
    fait du monde (`alterationsDuMarche`).
- **Reporté au jalon 1** (laurent, 2026-12-17, sur carte : « Reporter au jalon 1 ») : les rumeurs de site et de
  détenteur, leur passage aux compagnies co-présentes, leur vieillissement et leur fausseté (EDOC 08 l.149, l.151),
  avec la vente d'une rumeur et son paiement en Faveur : #7128.
- **Tests** : `src/noyau/connaissance.hors-store.test.ts` (deux compagnies, deux brouillards ; l'IA ne vise ni
  n'atteint un lieu caché ; un départ caché se quitte ; les tirages ignorent un lieu caché ; la carte révèle, suit son
  porteur, porte son jour relu après sauvegarde ; un trajet sans jour ne compile pas) ; `griefs.hors-store.test.ts`
  (l'auteur poursuivi dans sa portée, pas hors d'elle ; la réponse levée quand seul l'auteur est dans la portée ; un
  auteur dissous ne donne aucun lieu) ; la rumeur de prix à porteur au marché et au carnet, après rechargement.
- **Dépendances** : bloqué par 0.2, 0.6a, 0.8, 0.16. Hors du chemin critique de la mesure. Débloque 0.14 et #7128.
  **En relation avec #6581**, qu'il n'attend pas.
- **Ticket** : #7023 ; suites #7122 (jouer une autre compagnie garde les drapeaux de l'ancienne) et #7128.
- **Valeurs maison** : le savoir d'un site reste global ; une carte ne se périme pas et ne révèle que portée (les
  possessions ne révèlent pas).

### 0.16 — Les drapeaux par compagnie au contexte des Conditions (N)

- **But** : qu'une Condition évaluée pour une compagnie lise ce que sait et ce qu'a fait cette compagnie, pas le
  groupe du joueur. Trois lots l'emploient (0.6a et 0.8 pour les conséquences d'une prise, 0.9a pour le solde d'un
  contrat porté, 0.15 pour le brouillard) : il part seul, en première vague, pour qu'aucun ne le pose à sa façon.
- **Existe** : `conditionCtxDe(s, compagnie)` (`bourseFlow.ts:203`), qui prend déjà une compagnie pour ses porteurs,
  sa bourse et sa position, mais pose `flags: s.flags`, ceux de la partie (`:207`) : c'est **le point unique** que
  relèvent les audits 20 et 28.
- **Construit** : `Compagnie` gagne ses drapeaux, sauvegardés et validés à `save.ts` ; `conditionCtxDe` les lit pour
  la compagnie demandée. Pour la compagnie du groupe, ce sont les drapeaux de la partie, inchangés : aucun contenu
  existant ne migre, aucun second point de lecture.
- **Audit rejoué au début du lot** : le champ de drapeaux d'une compagnie (section 8, ligne 43).
- **Tests** : `src/noyau/drapeaux-de-compagnie.hors-store.test.ts` (une Condition `flag` vraie pour une compagnie,
  fausse pour une autre ; le groupe lit ses drapeaux d'aujourd'hui ; sauvegarde) ; les suites de Conditions
  existantes vertes sans retouche.
- **Dépendances** : aucune. Débloque 0.6a, 0.8, 0.9a, 0.15.
- **Ticket** : T22, à ouvrir.
- **Valeurs** : aucune.

### Ce que la table de la vision demande, et où ce découpage le met

| Ligne de la table du jalon 0 (vision l.912-922) | Lots |
|---|---|
| Calendrier, semaine, mois | 0.3 |
| Compagnie résumée : expédition, rixe, oubli | 0.6a, 0.6b, 0.4, 0.13 |
| Buts de l'IA ; but tiré de l'Ambition | 0.6a, 0.7, 0.9b ; 0.10b |
| Puissance et griefs : l'état, le grief qui suit l'objet, la réponse | 0.8 |
| Contrats et emploi | 0.9a, 0.9b |
| Rumeurs, cartes, brouillard | 0.15 (rumeur datée, **carte objet**, brouillard), 0.16 (drapeaux par compagnie) ; #6581 en relation, non attendu |
| Journal des causes | 0.2 |
| Ambitions à conditions | 0.10a |
| Verbes des six carrières | 0.6, 0.9, 0.12 (section 1, « Écarts de fait ») |

**Six réductions de contenu, toutes prises à la vision elle-même** :
- **Le négociant « qui prête et finance »** (l.905) achète et détient (0.7), et pose des contrats (0.9b). Prêter est
  la dette, que la vision met hors de la tranche (l.924) ; financer une expédition par contrat est son jalon 2
  (l.944-945). Le paquet 0.5 lui donne sa maisonnée et sa bourse, rien de plus.
- **Le sterk et sa bande** sont une compagnie du paquet (0.5), aux buts de guerre existants : elle donne à 0.4 ses
  rixes hors scène et à 0.9b un poseur de garde en face (la Dodvakt qui défend). Son jeu propre, le gang, est le
  jalon 1 de la vision (l.940-943, #5482).
- **Le pas mensuel d'une puissance** (M3) est joué pour sa seule branche que la tranche contient, la réponse au grief
  (0.8) ; l'ordre complet de ses choix naît avec les « puissances actives » du jalon 1 (l.939).
- **L'état de la puissance** (l.68-69) est lu pour sa force, ses lieux, ses biens, son humeur et ses griefs (0.8) ;
  son but en cours naît avec ce même pas mensuel complet.
- **L'oubli** (l.483-485) retire la compagnie et garde son nom (0.13) ; la faire ressortir « si on le cherche » n'est
  pas une ligne de la table du jalon 0 et attend le jalon 1.
- **La rumeur** de prix est datée et à porteur (0.15) ; les rumeurs de site et de détenteur voyagent, vieillissent,
  peuvent mentir, se vendent et se paient d'une Faveur au jalon 1 (#7128).

## 4. Le lot de mesure (0.1)

**Ce qu'il mesure** : le critère de la vision, ligne par ligne, lu **à l'archive des faits du tour** (0.2) et à
l'état, jamais dans le code des systèmes. Avant 0.2, le banc recueille les faits que rend `jouerLeTour`
(`TourJoue.journal`) ; dès 0.2 il lit l'archive, la source du jeu.

| Ligne du critère | Lecture | Borne de départ |
|---|---|---|
| Une compagnie rivale part pour Pahuax et en rentre ou y meurt | faits `expédition partie` puis `rentrée` ou `perdue` de la même compagnie (0.6a) | 4 graines sur 5 (16 sur 20) |
| Un contrat naît d'un besoin et une compagnie de l'IA le remplit | fait `contrat offert` dont la cause est un besoin (le `when` d'une offre devenu vrai, ou un poseur dynamique), puis le même objectif porté soldé par une compagnie pilotée (0.9) | 4 sur 5 |
| Un objet pris à Pahuax et revendu déplace le grief, et la réponse atteint l'acheteur | faits `grief né` puis `grief déplacé` du même objet ; puis **un fait `rencontre`** dont un camp contient une compagnie levée pour ce grief (la cause de sa `levee`) et l'autre la compagnie détentrice à ce moment, qui n'est pas le preneur (0.7, 0.8). Un fait « répondu » émis par le système des griefs ne compte pas | 4 sur 5 |
| Chacun de ces faits a sa cause | la chaîne des causes remonte sans trou, par les rangs de l'archive, jusqu'à un fait sans cause requise (0.2) | 4 sur 5 |
| Compagnies actives | `etat().compagnies` pilotées et vivantes, à chaque fin de mois | 3 à 12, sous toutes les graines |
| PNJ nommés à Skeggi | membres des compagnies posées à un lieu de Skeggi | 40 au plus |
| Or total | la fonction d'or de la partie du lot 0.7, sur tous les détenteurs, la même que son test de conservation | entre la moitié et le double du départ |
| Expéditions | comptes de faits | 3 parties au moins, 1 rentrée au moins |
| Durée | horloge autour des 40 tours d'une graine | trois minutes (décision du porteur, 2026-12-15, #5982) ; **bloquée par #5982** (lots 1 et 3) |
| Sauvegarde | octets de `exporterLaSauvegarde(sauver(...))` au dernier tour, archive des faits comprise | moins de 2 Mo |

**Le seuil par graines** : `bornes.ts` pose le seuil des quatre premières lignes comme une fraction, quatre
cinquièmes, la seule forme du « seize sur vingt » de la vision ; le script refuse un nombre de graines qui n'est pas
un multiple de cinq. Cinq graines jugent donc « 4 sur 5 », vingt jugent « 16 sur 20 », par le même chiffre.

**Où il vit**, sous `projets/lustrie` (audit 30 : NEUF au projet, aucun harnais partagé de balayage de graines
n'existe ; le banc de la colonie que A2 déménage, `equilibrage-lustrie.ts`, est son voisin : si les deux gardent une
boucle de graines, elle est commune au projet) :
- `mesure.ts` : `mesurerLaTranche(graine, tours)` ouvre la partie du projet, joue les tours par `jouerLeTour`, rend un
  relevé typé ; aucune lecture hors de la porte du noyau et de `src/hote`.
- `bornes.ts` : les bornes et le seuil, valeurs maison du jalon, une seule source, tracées sur l'épique à chaque
  réglage.
- `suites/tranche.test.ts` (vitest, dans `npm test -- projets/lustrie` et `npm run test:perimetre`). Trois tests
  séparés, chacun avec sa propre partie : la forme du relevé (une graine, deux tours) ; la reproductibilité (une
  graine, deux tours, jouée deux fois : même relevé, mêmes octets de sauvegarde) ; la reprise (un tour, sauvegarde,
  rechargement, un tour : même relevé que deux tours d'affilée).
  - **Dimensionnement sur le test le plus lourd** : la reproductibilité et la reprise jouent chacune **quatre tours**,
    pas deux. La mesure collée à T3 est donc le coût de quatre tours d'une semaine du paquet sur la machine de la CI,
    et la règle se lit sur eux : quatre tours tiennent sous 30 s, la moitié du plafond de 60 s par test (#6579,
    arbitrage consigné à #2349). Sinon ces deux tests descendent à un tour par passe (deux tours joués) et T3 le dit.
  - **Le délai** : le délai commun vaut 15 s (`DELAI_DE_TEST_MS`, `scripts/test/partition.mjs:147`, branché à
    `vitest.config.ts:48`). Un test de la suite qui le dépasse reçoit son délai **par le porteur unique de #6579**
    (`DELAI_DE_TEST_MS` et ses paliers), jamais par un délai écrit dans le fichier de test, jamais au-delà de 60 s.
  - Aucune assertion de durée en vitest.
- `mesurer.mjs`, script `npm run lustrie:mesure -- [--graines 20] [--mois 10]` : joue les graines, juge le seuil et
  les bornes, écrit `dist/lustrie-mesure/releve.json` et un tableau lisible, **sort en code 1 hors bornes**. C'est lui
  qui juge la durée, sur la machine de la CI.

**Comment il s'exécute** :
- à la main : `npm run lustrie:mesure` ; pour régler, **cinq graines** (`-- --graines 5 --mois 10`), le plus petit
  nombre que le script accepte, ou la fonction `mesurerLaTranche` appelée par une sonde pour une graine seule ;
- **tant que la mesure est rouge, elle vit au canari** (`.github/workflows/canari.yml`), dont c'est le rôle : chaque
  mesure y joue et un seul step agrège le verdict. Elle n'entre pas dans `ci.yml` : tout job de `ci.yml` sans `needs:`
  est un check requis (`jobsRequis`, `scripts/gates/gatesDeCi.mjs:383-390` ; sonde du juge : treize jobs requis, dont
  `roguelite-recette`), et `ci.yml` n'a pas droit à `continue-on-error` (`canari.yml:12-14`). Un job « non bloquant »
  n'y a donc aucun mécanisme. Le canari joue les vingt graines et publie le relevé en artefact ; entre-temps, chaque
  lot colle à son ticket la ligne du relevé qu'il verdit ;
- **au vert, elle entre dans `ci.yml` comme job requis** `lustrie-mesure`, en `merge_group`, sur le modèle de
  `roguelite-recette` (`.github/workflows/ci.yml:344`), inscrit à `scripts/gates/gatesDeCi.mjs` pour le rejeu local
  (`npm run gates -- --gates lustrie-mesure`), **dans le commit qui annonce la mesure verte**. Ce commit cite le
  relevé des vingt graines. Si vingt graines coûtent plus de dix minutes de machine, le job requis en joue cinq (il
  juge « 4 sur 5 ») et les vingt restent au canari hebdomadaire, décision d'ingénierie du lot.

**Le réglage** : à la première mesure complète, les bornes de départ, toutes maison (vision l.926-927), se règlent
une fois, par un commit qui change `bornes.ts` et consigne l'ancien et le nouveau chiffre sur l'épique. Une borne
qu'on desserre pour passer est un défaut : le relevé des vingt graines est joint.

## 5. Jalons 1 à 4, en esquisse

**Jalon 1, l'isthme.**
- L'ordre complet des choix mensuels d'une puissance (M3), Hexoatl, Elfes noirs et Orques en puissances actives.
- La rumeur de site et de détenteur qui voyage, vieillit, peut mentir, se vend et se paie d'une Faveur (M6, #7128).
- Skeggi entier et le Cast Away en scènes ; Port Reaver et Swamp Town (#6499) ; les ruines voisines.
- La dette, le défaut et le thrall (#5481 lots E et F, M5) ; la loi des Vakts et le Guet (DSLF 083-096).
- Le gang du jakker (#5482, #5361) ; le négoce de cargaison entre ports et l'acheteur préféré (#5399).
- Le pirate depuis Port Reaver (#3002, MDG) ; le voyage fluvial (#6516) et le reste des Étapes (#6498).
- Le rejeu d'un combat et la prévision (§ 8) ; le combat de seize à cinquante par camp (M8).
- Les carrières qui ont leur place à Skeggi, chacune place, paie et affaire.

**Jalon 2, fonder et diriger.**
- Le fondateur et sa dotation ; la colonie déménagée par la phase A reposée sur la partie de campagne (T21).
- Affecter ses gens, avec affectation automatique ; attirer (Lustria 88 l.39) ; le Capitole et sa chute (86 l.92-100).
- Le financement d'expéditions par contrat (M2) ; Entreprises et licences tenues par l'IA ; la succession (M9).
- La Ruine des cités nourrie par les griefs ; la semaine à trois places produite seule.

**Jalon 3, d'autres naissances.**
- Le naufragé et l'appelé des Anciens (cadres de Lustria 81) ; Survivaliste, Interprète, Oracle ; la langue (M7).
- Le Haut Elfe, le Skink, l'Ogre ; les plans d'évolution par gabarits des races sans carrières (§ 3).

**Jalon 4, tout le continent.**
- Tlaxtlan, la Citadelle, la Côte des Vampires, Quetza, Huatl, le sud, les plaines, les Amazones.
- Leurs crises (Harkon, Skrolk, Matanugrek, Lokhir) ; le Vieux Monde hors carte ; la coop (§ 11).

## 6. Risques, et ce qui reste au porteur

### Risques

- **« Malepierre » : trop de systèmes à la fois.** La tranche ouvre dix systèmes du noyau. Parades : (1) le banc
  d'abord, chaque lot verdit une ligne nommée ; (2) un seul chemin critique (0.2 → 0.4 → 0.6a → 0.7 → 0.8 → 0.9b →
  0.13), le reste se greffe ; (3) chaque lot étend un symbole existant cité (section 8) : trois lots tiennent sur un
  seul champ, le porteur d'un `Objective` ; (4) aucun état intermédiaire : un lot qui migre un état (`poursuites`,
  le motif du tour, la coche d'Ambition) migre ses consommateurs dans le même chantier ; (5) si le jalon glisse, on
  coupe du contenu (une compagnie rivale au lieu de deux, quatre carrières au lieu de six), jamais une ligne du
  critère ni une ligne de la table de la vision.
- **Le budget de temps.** L'issue résumée (0.4) retire le combat, un tiers du coût mesuré. L'entretien de l'horloge
  reste : 8,8 s pour deux tours d'un jour de Chroniques à 42 compagnies (#5982). Par règle de trois, non mesurée,
  douze compagnies sur 280 jours font plusieurs minutes là où le critère en donne une. La ligne « Durée » ne verdira
  pas par ce plan seul : décision 2 ci-dessous.
- **Appliquer aux PNJ les tables des personnages** (M2) peut tuer toutes les expéditions ou n'en tuer aucune. Le
  critère « trois parties, une rentrée » le borne ; le réglage passe par les valeurs d'adaptation de 0.5, pas par la
  règle.
- **Deux fils sur le journal** : 0.2 touche `FaitDuTour` pendant que #6998, #6926, #6719 et #4574 sont tenus. Courrier
  avant design.
- **Le profil de compagnie change de forme deux fois** (0.6a à 0.9b y ajoutent des poids, 0.10b les surcharge par l'étape en cours) pendant
  que #5595 en redessine la forme. Parade : les quatre lots portent « Prérequis partagé avec #5595 », et le design de
  0.6a se fait contre son design arrêté.
- **Maquettes** : la partie écran de 0.14 attend T20 ; le jalon ne se dit pas fini sans elle.
- **Doublon avec Ubersreik et Chroniques** : même forme de paquet, mêmes lots `N` ; un lot `N` qui ne sert que Lustrie
  est un défaut de son design.
- **Huit symboles sont réaudités au début de leur lot**, faute de troisième ronde (en-tête ; section 8, lignes 37 à
  44). Un audit qui rend EXISTE ou PATRON-DETTE sur l'un d'eux corrige le design du lot avant son codeur, pas ce plan.

### Ce qui reste à décider par le porteur

Deux décisions. Ni la vision, ni le dépôt, ni les livres ne les tranchent.

1. **Tranché par le porteur le 2026-12-15 (carte de décision) : ce fil prend tout le jalon 0**, lots menés dans
   l'ordre du graphe, vague après vague, jusqu'à la mesure verte. Les consignes d'arrêt antérieures (#6586,
   #5982, #6639 et #6163, #6497) ne s'appliquent pas à ce fil pour ces lots.
2. **Tranché par le porteur le 2026-12-15 (carte de décision) : le report de la refonte de #5982 est levé pour la
   tranche.** #5982 entre dans le jalon 0, sur le chemin critique de la ligne « Durée ». La minute reste une borne de
   départ maison (vision l.926-927), réglée une fois à la première mesure complète ; la desserrer pour faire passer
   la ligne reste un défaut.

**Ce que ce plan ne demande plus, et pourquoi** :
- Grisefosse reste un jeu : la vision le dit (l.890). A3 le consigne sur #4947.
- Rumeurs datées, carte objet et connaissance par compagnie : la vision les met dans la tranche (l.919). Lots 0.15 et
  0.16.
- L'état de la puissance et sa réponse : la vision les met dans la tranche (l.917). Lot 0.8.
- Annoncer le jalon sans l'écran de l'hôte 2D : le critère dit « voit sur son carnet ». Le lot 0.14 fixe ce que l'annonce
  peut dire.
- Le nom : la vision nomme le théâtre « Lustrie » (partie III, partie IV). Le projet, son label et son épique le
  prennent.
- Ouvrir les tickets : c'est autonome, ce n'est plus une question.

Ne sont **pas** des questions au porteur : les valeurs maison (tranchées au plus juste, révisables, avec la cérémonie
quand deux joueurs pourraient se disputer livre en main) et les valeurs d'adaptation (décidées et tracées sur
l'épique par l'orchestrateur). **La carte objet construite (0.15), ce plan ne déroge à la table du jalon 0 sur aucune
ligne** ; les parts de M2, M3 et M6 qu'il laisse aux jalons suivants sont dites à la fin de la section 3, lignes de la
vision à l'appui.

## 7. Tickets à ouvrir

L'ouverture ne dépend pas de la décision 1 : elle se fait dès cette révision relue par l'orchestrateur. Épique de
Lustrie : à créer en A1, notée `<E>`. Les tickets du noyau restent sous-tickets de leur épique de domaine et figurent
dans la table de `<E>`. Recherche de doublons : celle du juge (19 requêtes `search/issues is:open`, aucun doublon
strict), complétée par « maquette carnet », « tableau d'annonces », « maquette commune » en titre : aucun ticket
ouvert. À rejouer à l'ouverture pour T22 (« drapeaux par compagnie », « drapeaux de compagnie »).

Labels : `N` = `projet:noyau` + `type:système` (comme #6500, #6501, #5274) ; `L` = `projet:lustrie`, qui naît en A1.

| # | Titre | Parent | Labels | Corps, en trois lignes |
|---|---|---|---|---|
| T1 | ÉPIQUE — Lustrie : une vie dans un continent qui ne vous attend pas | — | `épique`, `L` | Le jeu arrêté (vision v12 condensée), ses jalons 0 à 4, la table des lots et de leurs dépendances. Les valeurs d'adaptation et les bornes de mesure s'y tracent. Renvois : #6497, #4947, #5580, #5993, #5358. |
| T2 | Lustrie : naître en projet et se séparer de Grisefosse (phase A) | `<E>` | `L`, `projet:roguelite` | A1 à A4 de ce plan, une PR. Preuve : graine 7 rejouée à l'identique, recettes des deux projets vertes. Débloque T3, T7. |
| T3 | Lustrie : le banc de mesure de la tranche, vingt graines sur dix mois | `<E>` | `L`, `domaine:outillage` | Lot 0.1 et section 4. Au canari tant qu'il est rouge, job requis de `ci.yml` dans le commit de la mesure verte ; suite vitest dimensionnée sur quatre tours, délai posé par le porteur de #6579. Bloqué par T2 ; **ligne « Durée » bloquée par #5982**. |
| T4 | Journal : chaque fait du tour de campagne porte sa cause, et la chronique se sauvegarde | #5580 | `N`, `domaine:campagne` | Lot 0.2. `cause` requise par le type : un `SourceDuFait` et une origine par rang (`lignesAuJournal`) ; archive sauvegardée des faits du tour sur le patron d'`objectifsSoldes`, la fenêtre de 40 reste l'affichage. Prérequis partagé avec #6998, #6926, #6719, #4574. Débloque T6, T8, T10, T15, T18, T19. |
| T5 | Noyau : le tour d'une semaine, et la clôture d'entre-deux d'une compagnie à poste par le devis commun | #5580 | `N`, `domaine:campagne` | Lot 0.3 (b), (c), (d) ; #5221 B3 se reprend à #5221. `devisDeCloture` dégagé de `party` et de `Jeu.interlude`, l'état d'entre-deux par membre en paramètre ; la paie à poste vaut Revenus pris ; période de quatre semaines en règle optionnelle **maison**. Débloque T7, T21. Lien #5982. |
| T6 | Noyau : l'issue d'une rencontre du tour sans siège se tire des forces relatives | #5580 | `N`, `domaine:campagne` | Lot 0.4. Puissance par `mightModifiers` à Condition par rangée ; dé par la porte du jet de monde, **sans nouvel appelant de `resolveClash`** (#1067) ; champ de `ReglageDuTour` : combat joué ou issue résumée. Bloqué par T4 ; débloque T8. Lien #5982. |
| T7 | Lustrie : le paquet de la tranche (Skeggi réduit, Cast Away, Pahuax) sur la partie de campagne | `<E>` | `L` | Lot 0.5. Paquet JSON, factions, profils, levées, cœur 5e, groupe d'un héros ; butin de Pahuax avec un objet dont la réponse sort du territoire ; offre de chasse à `when` ; la garde du Stockade, offre de la Dodvakt à `when` tenue une durée (#7216), la place de la garnison restant en 0.9b. Bloqué par T2, T5 ; ses offres de contrat attendent T10. |
| T22 | Noyau : une Condition évaluée pour une compagnie lit les drapeaux de cette compagnie | #5580 | `N`, `domaine:campagne` | Lot 0.16. `Compagnie` gagne ses drapeaux ; `conditionCtxDe(s, compagnie)` les lit au point unique (`bourseFlow.ts:207`) ; le groupe garde ceux de la partie. Aucun bloqueur. **Débloque T8, #6501, T10, T18.** |
| T8a | Compagnies de l'IA : le but et la cible d'une compagnie gardés d'un tour à l'autre | #5580 | `N`, `projet:chroniques` | Découpe de #6335 : `MotifDeLIA` passe à `Compagnie.pilotage`, sauvegardé. Preuve par mutation. Aucun bloqueur. **Débloque #6335** (`patrouiller`) et T8. |
| T8 | Noyau : une compagnie de l'IA mène une expédition vers un site (but explorer, Étapes et site hors scène) | #5580 | `N`, `domaine:campagne` | Lot 0.6a. `EtatDeFouille` et `etapesDuTrajet` paramétrés sur `VoyageursDuTrajet`, durée d'Étape dans `devisDeTrajet` ; la rangée se lit et s'écrit à `sitesVisites`, déjà sur `main`. Bloqué par T4, T6, T8a, T22. Prérequis partagé avec #6498, #5274, **#5602**, **#5595** ; en relation avec **#6505**, #6500. |
| T17 | Noyau : l'expédition qu'un siège accompagne se joue en scène, une seule fois | #5580 | `N`, `domaine:campagne` | Lot 0.6b. Prédicat « aux dés du monde » généralisé de la rencontre à l'affaire ; un tirage, un butin. Bloqué par T8, T11, #5221 (B3). En relation avec #6505. Débloque T14, T16. |
| T9 | Noyau : le but commercer d'une compagnie de l'IA, et l'or de la partie | #5580 | `N`, `domaine:économie` | Lot 0.7. Le transfert (`patchDuTransfert`) et la prise d'offre par une compagnie existent : restent le but, le choix de l'acheteur, et la fonction d'or sur tous les détenteurs. Bloqué par T8 ; prérequis partagé avec #5399, **#5595** ; débloque #6501. |
| T10 | Noyau : le contrat, un objectif porté dont une offre de lieu paie le solde | #5064 | `N`, `domaine:économie` | Lot 0.9a. `Objective` gagne un porteur, **clé (porteur, `id`)**, quatre lecteurs migrés ; échec à l'échéance ; poseur, prix, exclusif sur l'offre. Bloqué par T4, T22 ; débloque T11, T14 ; partage porteur et clé avec T19 : le premier parti les pose. |
| T11 | Noyau : la fabrique de contrats, le but servir, l'engagement auprès d'une compagnie et l'employeur qui paie | #5064 | `N`, `domaine:campagne` | Lot 0.9b. Poseur dynamique seulement (le besoin d'un lieu fixe est une offre à `when`) ; `servir` par `prendreLOffre(…, compagnie)` ; engagement d'un héros, employeur à trancher au design ; paie à poste versée par l'employeur. Bloqué par T10, T8, #6501. Prérequis partagé avec **#5595**. |
| T19 | Noyau : l'Ambition en étapes que le jeu constate | #5580 | `N` | Lot 0.10a. Une étape est un `Objective` porté par un héros, clé (porteur, `id`) ; `finDeSeance` lit le solde au lieu de la coche. Bloqué par T4. Prérequis partagé avec #4924 et #6918 ; partage porteur et clé avec T10. |
| T12 | Noyau : l'Ambition de groupe d'une compagnie de l'IA fixe son but | #5580 | `N`, `projet:chroniques` | Lot 0.10b. L'étape en cours donne but et cible à `ordreDeLIA`, les poids du profil décident sans elle. Bloqué par T19, T8, T9, T11. Prérequis partagé avec **#5595**. |
| T14 | Lustrie : les six carrières de la tranche, chacune sa place, sa paie et une affaire | `<E>` | `L` | Lot 0.12, #7021. Places dérivées de la compagnie qui embauche, paie en gages (0.9b) ou Revenus (#7147, ordre `travailler`), annonce de l'Ambition de Lustria 81 l.11-27 ; la carte de l'Éclaireur par `etablir-cartes` ; sonde de création d'un Défricheur en 5e collée. Bloqué par T7, T10, T11, T17, T19, #7148, #7147. En relation avec #5358, #6581. |
| T15 | Noyau : une compagnie de l'IA qui ne tient plus rien retourne à la foule | #5580 | `N`, `domaine:campagne` | Lot 0.13. Oubli réglé au projet, jugé à la clôture du tour ; exemptions : place, contrat porté ou posé, grief, détaché employé, expédition ; nom gardé par le fait archivé. Bloqué par T4, T7, #6501, T11. |
| T18 | Noyau : la connaissance par compagnie, la rumeur datée et la carte qui révèle un lieu | #5580 | `N`, `domaine:campagne` | Lot 0.15. Brouillard par compagnie ; rumeur de prix à porteur ; la carte révèle les lieux de son sujet à qui la porte, avec sa date ; l'auteur d'une prise poursuivi. Ouvert : #7023 ; rumeurs de site au jalon 1, #7128. Bloqué par T4, T8, #6501, T22 ; en relation avec #6581. |
| T16 | Lustrie : la tranche jouée à l'hôte texte, puis dans l'hôte 2D (carnet, tableau d'annonces) | `<E>` | `L` | Lot 0.14. Partie rejouée `aventurier.jsonl` ; deux écrans dans l'hôte 2D. Bloqué par T10, T12, T14, T17, T18 ; **la part écran est bloquée par T20**. |
| T20 | Maquettes : le tableau d'annonces, et le carnet qui montre contrats et Ambition | `<E>` | `domaine:UX`, `domaine:primitives-UI` | Deux maquettes à valider sur carte par le fil de la maquette commune. Constat : `validees.json` n'a que `carnet-carnet`, sans contrat ni Ambition. **Débloque T16 (b).** |
| T21 | Lustrie : la colonie passe à la partie de campagne (un seul calendrier) | `<E>` | `L`, `domaine:campagne` | Dette de A : après la séparation, le projet porte le cycle d'interludes de la colonie et le tour de la tranche, contre M1. Bloqué par T5 ; porté au jalon 2. |

**Tickets repris, sans en ouvrir** : #5221 (B3, lot 0.3) ; #6501 (lot 0.8, corps à réécrire au reste mesuré : registre,
hostilité par grief, second canal absorbé, relève en règle optionnelle) ; #6497 et #6499 à #6509 (soldés ou
réétiquetés en A4 ; pour #6500, l'Attendu « rangée gardée » se solde sur `sitesVisites`, sonde de l'audit à coller).
**Corps à réécrire** : #6335, réduit à `patrouiller`, « Bloqué par T8a ». **Non repris** : #4924 (son reste est la
saisie au créateur) ; #6581 (la tranche ne l'attend plus) ; #1067 (la dette de `resolveClash`, qu'aucun lot
n'aggrave). **Liés, non touchés** : #5982, #5595, #5602, #6505, #5358.

## 8. Symboles du jalon 0, après l'audit du neuf

L'audit (`audit-du-neuf-r3.md`) a jugé les trente lignes de la révision 3 et six éléments que le plan employait sans
les déclarer (31 à 36). La colonne « Verdict » est le sien ; la dernière dit ce que le lot fait, canonique nommé. Les
lignes 37 à 44 sont les symboles que **cette révision** change ou fait naître après l'audit : ils n'ont pas de
verdict, et leur lot rejoue l'audit sur eux avant son codeur.

| # | Lot | Élément | Verdict de l'audit | Ce que fait le lot, et sur quel canonique |
|---|---|---|---|---|
| 1 | 0.2 | cause, part « règle » | **EXISTE** | emploie `SourceDuFait` (`journal.ts:77`), entité `regle` ou `activite` (`types.ts:594`, `:606`) ; rien ne naît |
| 2 | 0.2 | cause, part « origine », identité d'un fait | ÉTENDRE (pré-lecture NEUF réfutée) | pose sur l'entrée le rang que compte déjà `lignesAuJournal` (`etat.ts:707`, `noyau/journal.ts:15`) ; aucun id parallèle |
| 3 | 0.2, 0.4 à 0.15 | genres neufs de `FaitDuTour` | ÉTENDRE | étend l'union (`journal.ts:176-187`), rédigée par `src/hote/journal.ts` |
| 4 | 0.3 c | clôture d'entre-deux d'une compagnie à poste | ÉTENDRE, branche tue | `devisDeCloture` (`verdictsDInterlude.ts:1572`) dégagé de `party` **et** de `Jeu.interlude` : l'état d'entre-deux par membre en paramètre ; la paie de `payerLeTravail` vaut Revenus pris |
| 5 | 0.4 | Puissance d'une compagnie | ÉTENDRE, donnée tue | `mightModifiers` (`mass-battle.json:67`, `index.ts:816`) gagne une Condition par rangée ; base 30 (M3) ; une fonction, lue aussi par `forcesHostiles` |
| 6 | 0.4 | rapport de rencontre résumée | **PATRON-DETTE** | second producteur de `RapportDeRencontre` (`tourDeCampagne.ts:885`) ; le dé par `openWorldTest` (`rollSeam.ts:946`) ou l'étape à table `worldOwner` (`sites.ts:266`) ; **aucun appelant neuf de `resolveClash`** (#1067, `registre-jets.md:91`) |
| 7 | 0.4 | champ de `ReglageDuTour` | ÉTENDRE | `ReglageDuTour` (`tourDeCampagne.ts:116`) et `refusDuReglageDuTour` (`:136`) |
| 8 | 0.6a, 0.7, 0.9b | buts `explorer`, `commercer`, `servir` | ÉTENDRE | `BUTS_DE_CAMPAGNE` (`journal.ts:166`), `CANDIDATS` (`:369`), `VALEURS` (`:390`), `ordres.buts`, `save.ts:437` ; l'acte de `commercer` et de `servir` existe (ligne 34) |
| 9 | 0.6a | motif gardé à la compagnie | ÉTENDRE | `Compagnie.pilotage` (`etat.ts:544`) reçoit le motif de `TourDeCampagne.motifs` (`:104`) ; `save.ts:437` |
| 10 | 0.6a | expédition résolue par affaire | ÉTENDRE, patron non nommé | `EtatDeFouille` (`sites.ts:107`) et `etapesDuTrajet` (`travelPostes.ts:167`) paramétrés sur `VoyageursDuTrajet` (`travelFlow.ts:417`) ; aucun second type |
| 11 | 0.6a | rangée de site gardée au lieu | **EXISTE** | ne se construit pas : lit et écrit `sitesVisites` (`etat.ts:612-613`) ; dépendance au reste de #6500 retirée |
| 12 | 0.6b | prédicat « aux dés du monde » | ÉTENDRE | `rencontreAuxDesDuMonde` et `siegesDeLaRencontre` (`tourDeCampagne.ts:960`, `:969`) paramétrés par les compagnies |
| 13 | 0.7 | vente entre compagnies | **EXISTE** | ne se construit pas : `patchDuTransfert` (`carrier.ts:120`), `debitBourse`, `creditBourse` ; restent le but et le choix de l'acheteur |
| 14 | 0.7, 0.1 | or de la partie | NEUF | une fonction pure qui compose `bourseDeLaCompagnie` (`bourseFlow.ts:181`), dépôts, caisses ; deux lecteurs |
| 15 | 0.8 | registre de griefs, à la place de `poursuites` | ÉTENDRE, second canal tu | `poursuites` (`etat.ts:615`) change de forme, consommateurs migrés ; `trappings.consequences` (`sites.ts:202-203`) absorbé |
| 16 | 0.8 | force et portée sur l'entrée de poursuite | ÉTENDRE | `poursuiteDuPillageSchema` (`defs/activities.ts:203`), deux champs |
| 17 | 0.8 | levée de réponse | ÉTENDRE | `poserUneCompagnie` (`tourDeCampagne.ts:182`), `lieuDeLaLevee` (`:840`), `leverLesCompagnies` (`:858`) : une levée déclenchée, même pose |
| 18 | 0.8 | état de la puissance | NEUF | une lecture pure, aucun stockage, sur `tenants`, `attitudes`, la Puissance (5), l'or (14), le registre (15) |
| 19 | 0.9a, 0.10a | `porteur` d'un `Objective` | ÉTENDRE | `Objective` (`etat.ts:326`) ; voir la ligne 37 pour la clé |
| 20 | 0.9a | relecture des Conditions au porteur | ÉTENDRE, branche tue | `solderLesObjectifsAtteints` (`combatEffects.ts:3311-3314`) passe le porteur à `conditionCtxDe(s, compagnie)` ; les drapeaux : 0.16 (ligne 43) |
| 21 | 0.9a | poseur, prix au solde, exclusif ou ouvert | ÉTENDRE | `offreSchema` (`offre.ts:40-51`), `prixSchema` et son `payeur` (`mecanique.ts:647`) |
| 22 | 0.9b | fabrique de contrats | ÉTENDRE (pré-lecture NEUF réfutée) | le besoin d'un lieu fixe est une offre à `when` (`champsDAcces`, `offre.ts:46`), en donnée du paquet ; seul le poseur dynamique est du code |
| 23 | 0.9b | engagement d'un héros auprès d'une compagnie de l'IA | ÉTENDRE | `changerDeCompagnie` (`actionsDuNoyau.ts:217`), `candidatsOfferts` (`engagement.ts:302`) ; l'employeur : ligne 42 |
| 24 | 0.10a | catalogue des étapes d'Ambition | NEUF (dataset) | une donnée sur `conditionCondCtxSchema` |
| 25 | 0.10a | fin de séance qui lit le solde | ÉTENDRE | `finDeSeance` (`modeleDeProgression.ts:146`), cases (`:88`), `choixDeFenetre.ts:149` |
| 26 | 0.10b | but de l'IA tiré de l'étape en cours | ÉTENDRE | `ordreDeLIA` (`tourDeCampagne.ts:429`), `ordres` (`profilsDeCompagnie.ts:53`) ; forme partagée avec #5595 |
| 27 | 0.13 | oubli d'une compagnie | ÉTENDRE | second motif de `dissoudreLesCompagnies` (`tourDeCampagne.ts:821`, `:829`) ; le nom : ligne 40 |
| 28 | 0.15 | drapeaux de connaissance d'une compagnie | ÉTENDRE | le point unique `conditionCtxDe` (`bourseFlow.ts:207`) ; porté par 0.16 (ligne 43) |
| 29 | 0.15 | rumeur datée | ÉTENDRE, deux prémisses fausses | `tradeRumours` (`etat.ts:1009`) gagne un porteur ; `heardDay` est la date ; pas de vieillissement pour la rumeur de prix ; pas de stockage au journal |
| 30 | 0.5, 0.1 | paquet et banc du projet | NEUF au projet | forme d'Ubersreik et de Chroniques ; voisin : `equilibrage-lustrie.ts` |
| 31 | 0.2, 0.13, 0.15, 0.1 | chronique durable des faits du tour | ÉTENDRE, prémisse tue | une archive sauvegardée sur le patron d'`objectifsSoldes` (`etat.ts:675`), en 0.2 (ligne 40) |
| 32 | 0.6a | temps d'une Étape pour une compagnie | ÉTENDRE | la durée d'Étape entre dans `devisDeTrajet` (`travelFlow.ts:442`) ; une seule durée de trajet |
| 33 | 0.3 | la période de quatre semaines | ÉTENDRE | quotient de `semaineCourante` (`gages.ts:19`), règle optionnelle maison, pas nommée « mois » |
| 34 | 0.7, 0.9b | une compagnie de l'IA prend une offre de lieu | **EXISTE** | ne se construit pas : `prendreLOffre(…, compagnie)` (`actionsDuNoyau.ts:386`), `delegationDuPlan.ts`, `jouerPourLIA` |
| 35 | 0.9a | échéance passée, échec | ÉTENDRE | seconde issue de `solderLesObjectifs` (`combatEffects.ts:3297`), par `ScheduleSpec` (ligne 44) |
| 36 | 0.12, 0.9b | place et paie d'une carrière | ÉTENDRE | `Compagnie.travail`, `payerLeTravail` (`etat.ts:549`, `travailDesCompagnies.ts:88`) gagnent établissement et employeur payeur (ligne 42) |
| 37 | 0.9a, 0.10a | clé (porteur, `id`) d'un `Objective` | **à auditer au lot** | `setObjective` (`combatEffects.ts:2312`), `solderLesObjectifs` (`:3298-3305`), `clearObjective` (`:2322`), `chapitreRecap.ts:70` migrés |
| 38 | 0.8 | hostilité née d'un grief ; détenteur lu sur le porteur | **à auditer au lot** | seconde source du prédicat `hostilite` (`tourDeCampagne.ts:483-486`) ; `MotifDeLIA.cible` reste un lieu ; le fait `grief déplacé` naît à `patchDuTransfert` |
| 39 | 0.15 | carte qui révèle ; date de naissance d'un objet à sujet de lieu ; porteur d'une rumeur | **à auditer au lot** | lecture des sacs au point des drapeaux ; date par `ContexteDeNaissanceDObjet` (`items.ts:141`) sur `ItemInstance` (`types.ts:1159`) |
| 40 | 0.2 | archive des faits du tour, rang sur l'entrée | **à auditer au lot** | patron d'`objectifsSoldes` ; puits unique `ecrireAuJournal` ; `save.ts` |
| 41 | 0.3 | état d'entre-deux par membre passé au devis | **à auditer au lot** | paramètre de `devisDeCloture` ; `Jeu.interlude` reste celui du groupe |
| 42 | 0.9b | employeur d'un héros engagé ; payeur d'un poste | **à auditer au lot** | `Combatant.patron` et `gages` (`types.ts:1507`, `:1510`) ou la réserve ; `Compagnie.travail` |
| 43 | 0.16 | drapeaux d'une compagnie | **à auditer au lot** | champ de `Compagnie`, lu à `conditionCtxDe` ; le groupe garde `s.flags` |
| 44 | 0.9a | issue d'échec d'un objectif archivé | **à auditer au lot** | `objectifsSoldes` dit l'issue ; le récap ne lit que les atteints |

**Citations corrigées** : `Favor` est à `src/engine/favor.ts:19` (pas `:46`) ; `financerUneExpedition` est à
`src/data/schemas/grammaire/mecanique.ts:1181` ; la fonction de refus de case est à `choixDeFenetre.ts:149`.

**Ne naissent pas** : `defricheur-5e` et ses niveaux (0.11 retiré) ; un état de contrat distinct de `Objective` ; une
validation d'Ambition distincte du solde de `quand` ; un code de la dépense de fin d'entre-deux distinct de
`devisDeCloture` ; un poids de grief dans `ordreDeLIA` ; une rangée de site par compagnie ; un transfert d'objet ou un
acte d'achat propres à l'IA ; un id de fait parallèle au rang ; un modificateur de Puissance en code ; un champ
« détenteur » recopié au registre des griefs ; un drapeau « lieu connu par carte » ; un job non bloquant dans
`ci.yml`.

## Hors périmètre de ce plan

- Le dessin de l'interface : il revient au fil de la maquette commune (T20).
- Les Entreprises tenues par l'IA (#5481 E, F), le Guet et la justice, le crime organisé (#5361), le voyage fluvial
  (#6516) et la météo de Lustrie (#6498) : jalon 1 ou leurs tickets.
- La refonte de l'écriture des combattants et le coût de l'entretien de l'horloge : #5982.
- La dette de `resolveClash` hors de la porte des jets : #1067.
- La forme des schémas d'évolution de l'IA (#5595) et l'intendance d'une expédition (#5602) : leurs tickets, prérequis
  partagés.
- Le sujet écrit en donnée d'une carte vendue ou trouvée, et la carte du Gardechamps : #6581.
- Les révisions 1 à 3 de ce plan : remplacées.

## 9. Réponse au jugement r1

Chaque correction a été relue contre le dépôt à `8bb1339a3e0c`, les tickets (API REST) ou `Source/`.

| # | Correction | Sort | Où, ou pourquoi |
|---|---|---|---|
| 1 | Rendre l'audit du neuf | **Rendu depuis** | Préparé à la révision 3, rendu par un auditeur neuf (`audit-du-neuf-r3.md`) et intégré à la révision 4 : section 10. |
| 2 | Retirer 0.11 et T13 | **Intégrée** | Sonde du juge rejouée : `defricheur offerte 5e: true`. 0.11 et T13 retirés ; sonde de création en 0.12, sans test qui nomme l'entrée. La mesure d'une classe « carrières de supplément » n'est ouverte que si cette sonde échoue. |
| 3 | Un lot pour l'expédition jouée avec le héros | **Intégrée** | Lot 0.6b, ticket T17. |
| 4 | #5982 au graphe, et la question au porteur | **Intégrée** | Graphe, lot 0.1, T3, section 6, décision 2. Profil relu au commentaire du 2026-12-09 de #5982. |
| 5 | 0.8 réaligné sur Lustria 85 | **Intégrée** | Lignes 27, 33, 39, 45, 51 relues au `Source/`. Portée par objet, réponse par la levée, butin de Pahuax contraint en 0.5. |
| 6 | 0.2 : la cause étend `SourceDuFait` | **Intégrée, précisée** | La règle est un `SourceDuFait` dont l'entité est de `kind: 'regle'` (`types.ts:594`). `RuleId` n'est pas retenu : il référence la règle d'une `ModLine` (`ruleRefs.ts`, six emplois), pas d'un fait. |
| 7 | 0.10a sur `Objective`/`quand` et `finDeSeance` ; ticket propre | **Intégrée** | Une étape est un `Objective` porté ; T19 ouvert, #4924 non repris (son reste est bloqué par #3009). |
| 8 | 0.3 (c) : CRB 048 l.53 entre dans `cloreLInterlude` | **Écartée pour sa prémisse, suivie pour sa direction** | La règle est déjà jouée : `cloreLInterlude` débite `devis.gaspillages` (`interludeFlow.ts:1663` ; `verdictsDInterlude.ts:1522` ; test « avant le gaspillage », `interlude-flow.hors-store.test.ts:241`, CRB 044 l.25). Le grep du juge cherchait la réf, absente du commentaire. Reste suivi : un seul code, `devisDeCloture`, pour le groupe et la compagnie ; la réf nue manquante s'ajoute. |
| 9 | Banc : plafond de 60 s, ligne 3, or total, seuil à cinq graines | **Intégrée** | Section 4. Délai commun relu : `DELAI_DE_TEST_MS = 15_000` (`partition.mjs:147`). |
| 10 | Graphe : chemin critique, 0.4 → 0.3, dessin, #6335, #6581 | **Intégrée** | Graphe refait sur le texte des lots ; 0.4 ne dépend plus de 0.3 ; #6335 découpé (T8a) ; #6581 sur T14. |
| 11 | Fidélité dite : état de la puissance, négociant, sterk | **Intégrée** | État de la puissance en 0.8 (lecture pure) ; négociant et sterk à la fin de la section 3, lignes de la vision à l'appui. |
| 12 | Questions Q1, Q3, Q4, Q5 | **Intégrée autrement** | Q1 : retirée, la vision tranche (l.890) ; aucun verbatim n'est ajouté, la révision ne cite aucun message. Q3 et Q4 : plutôt que des dérogations, les lots suivent la vision (0.15, 0.8). Q5 : retirée, le lot 0.14 fixe ce que l'annonce dit. Q6 : retirée, la vision nomme le jeu. |
| 13 | Tickets : liens, `type:système`, maquette, dette | **Intégrée** | Section 7 : liens #5595, #5602, #5982, #6505, #5358 ; colonne Labels, vérifiés à l'API ; T20 (maquettes) ; T21 (dette de la colonie). Parent de T13 : sans objet. |

## 10. Réponse au jugement r2 et à l'audit

Chaque point a été relu contre le dépôt à `8bb1339a3e0c`, la vision ou l'API REST avant d'être intégré. Aucun n'est
écarté sur le fond ; trois sont intégrés autrement que proposé, et c'est dit.

### Les dix corrections du jugement r2

| # | Correction | Sort | Où, et preuve relue |
|---|---|---|---|
| 1 | BLOQUANT : la carte objet n'a aucun lot | **Intégrée, construite** | 0.15, avec ses tests ; T18. Vision l.919 et l.571 relues. L'objet à sujet existe (`trappings.json` `carte`, `specsSource: lieuxDeLaCarte` ; `items.ts:141` ; `flowCore.ts:338`) : restent « révèle » et la date. Corps de #6581 relu : il ne porte ni l'un ni l'autre. La phrase « ne déroge sur aucun point » est récrite (section 6). |
| 2 | 0.8 : la réponse ne peut pas viser le détenteur | **Intégrée, par la seconde branche du juge** | `MotifDeLIA.cible: RefDeLieu` (`tourDeCampagne.ts:94`), `CANDIDATS.chasser` (`:373`), `hostilite` (`:483-486`) relus. Le grief devient une source d'hostilité au prédicat unique ; la cible reste un lieu, relu au registre à chaque tour. Test de rencontre et preuve par mutation en 0.8. Réaudit au lot. |
| 3 | Clé d'`Objective` par le seul `id` | **Intégrée** | Clé (porteur, `id`) en 0.9a, les quatre lecteurs nommés (`combatEffects.ts:2312`, `:2322`, `:3298-3305` ; `chapitreRecap.ts:70`, relus). Tests des deux porteurs en 0.9a et 0.10a. Réaudit au lot. |
| 4 | Banc : quatre tours, délai de 15 s, canari puis `ci.yml`, « une graine seule » | **Intégrée** | Section 4. `DELAI_DE_TEST_MS = 15_000` (`partition.mjs:147`), `jobsRequis` (`gatesDeCi.mjs:383-390`) et `canari.yml:12-14` relus. |
| 5 | Lustria 85 l.51 : la relève est une latitude du MJ | **Intégrée** | 0.8 : règle optionnelle maison, point de départ une relève ; le test suit la règle, active puis inactive. |
| 6 | Décision 1 mal posée ; T8a à la première vague | **Intégrée** | Section 6, décision 1 : la prise, pas l'ouverture ; #6586, #5982, #6639 et #6163, #6497 cités par ticket et date, sans verbatim. Commentaires relus à l'API pour #6586 (2026-12-10), #5982 (2026-12-09), #6163 et #6639 (2026-12-12). T8a et T22 en première vague. |
| 7 | Graphe : reste de #6500, 0.12 ← #6581, 0.1 vert → 0.14, #6577 fermé | **Intégrée** | `sitesVisites` relu (`etat.ts:612-613`) : dépendance retirée de 0.6a et de T8. `etablir-cartes` relu (`activities.json`, EDOC p.34) : 0.12 n'attend plus #6581. Graphe et texte alignés : 0.14 n'attend pas 0.1 vert. #6577 relu fermé à l'API, #6574, #6575, #6576, #6578, #6579 ouverts. |
| 8 | Oubli : le lien avec un personnage ; état de la puissance : biens et but en cours | **Intégrée** | 0.13 (exemption et test) ; 0.8 (les biens par la fonction d'or, le but au jalon 1) ; fin de la section 3. Vision l.483-485 et l.68-69 relues. |
| 9 | 0.3 (c) : la paie à poste et `didRevenus` | **Intégrée** | 0.3 (c), test et preuve par mutation. Rejoint l'audit 4. |
| 10 | Décision 2 : la minute est une borne maison | **Intégrée** | Section 6, décision 2, et « Le réglage » de la section 4. Vision l.926-927 relue. |

Mineurs du jugement : `Favor` et `financerUneExpedition` recités (section 8) ; la liste de départ porte T8a.

### L'audit du neuf, élément par élément

| # | Verdict | Sort | Où |
|---|---|---|---|
| 1 | EXISTE | Suivi | 0.2 emploie `SourceDuFait` |
| 2 | ÉTENDRE | Suivi | 0.2 : le rang de `lignesAuJournal`, pas d'id neuf |
| 3 | ÉTENDRE | Suivi | 0.2 |
| 4 | ÉTENDRE, branche tue | Suivi | 0.3 (c) : devis dégagé de `Jeu.interlude`, état par membre en paramètre |
| 5 | ÉTENDRE, donnée tue | Suivi | 0.4 : `mightModifiers` à Condition par rangée |
| 6 | PATRON-DETTE | Suivi | 0.4 : porte du jet de monde, aucun appelant neuf de `resolveClash` ; garde d'exclusivité au test |
| 7 | ÉTENDRE | Suivi | 0.4 : `refusDuReglageDuTour` nommé |
| 8 | ÉTENDRE | Suivi | 0.6a, 0.7, 0.9b : `VALEURS` et `save.ts:437` nommés |
| 9 | ÉTENDRE | Suivi | T8a : `Compagnie.pilotage` |
| 10 | ÉTENDRE, patron non nommé | Suivi | 0.6a : `VoyageursDuTrajet` |
| 11 | EXISTE | Suivi | 0.6a : la rangée ne se construit plus ; #6500 soldé pour cet Attendu en A4 |
| 12 | ÉTENDRE | Suivi | 0.6b, inchangé |
| 13 | EXISTE | Suivi | 0.7 : `patchDuTransfert`, aucun transfert neuf ; lot et T9 réduits et renommés |
| 14 | NEUF | Confirmé | 0.7 : composition des parts existantes |
| 15 | ÉTENDRE, second canal tu | Suivi | 0.6a (drapeaux de la compagnie qui prend) et 0.8 (canal absorbé par le registre) |
| 16 | ÉTENDRE | Suivi | 0.8 : `poursuiteDuPillageSchema` nommé |
| 17 | ÉTENDRE | Suivi | 0.8 |
| 18 | NEUF | Confirmé | 0.8 : lecture pure, complétée des biens |
| 19 | ÉTENDRE | Suivi | 0.9a, avec la clé du juge |
| 20 | ÉTENDRE, branche tue | Suivi | 0.16, lot neuf : les drapeaux lus à `conditionCtxDe` sont ceux du porteur |
| 21 | ÉTENDRE | Suivi | 0.9a : `prixSchema.payeur` nommé |
| 22 | ÉTENDRE | Suivi | 0.5 et 0.9b : offre à `when` en donnée ; code pour le seul poseur dynamique |
| 23 | ÉTENDRE, choix laissé au design | Suivi | 0.9b : les deux branches nommées, hypothèse de départ dite, réaudit au lot |
| 24 | NEUF | Confirmé | 0.10a |
| 25 | ÉTENDRE | Suivi | 0.10a : `choixDeFenetre.ts:149` |
| 26 | ÉTENDRE | Suivi | 0.10b |
| 27 | ÉTENDRE | Suivi | 0.13 : second motif de la dissolution ; le nom par l'archive |
| 28 | ÉTENDRE | Suivi | 0.16 puis 0.15 |
| 29 | ÉTENDRE, deux prémisses fausses | Suivi | 0.15 : `heardDay`, stockage en état, pas de vieillissement de la rumeur de prix |
| 30 | NEUF au projet | Confirmé | Section 4 : voisin `equilibrage-lustrie.ts` nommé |
| 31 | ÉTENDRE, prémisse tue | Suivi | 0.2 : archive sauvegardée ; survie de la cause (0.2), du nom (0.13), de la rumeur (0.15) dite dans chaque lot |
| 32 | ÉTENDRE | Suivi | 0.6a : durée d'Étape dans `devisDeTrajet` |
| 33 | ÉTENDRE, choix laissé au design | Suivi | 0.3 (d) : quotient de `semaineCourante`, règle optionnelle, pas nommé « mois » |
| 34 | EXISTE | Suivi | 0.7 et 0.9b : `prendreLOffre(…, compagnie)` et la délégation |
| 35 | ÉTENDRE | Suivi | 0.9a : seconde issue du solde, `ScheduleSpec` |
| 36 | ÉTENDRE | Suivi | 0.9b : employeur payeur sur `Compagnie.travail` ; 0.12 l'emploie |

**Intégré autrement que proposé** :
- **Juge 2** : des deux voies offertes (cible du motif qui désigne une compagnie, ou hostilité née du grief), la
  seconde seule est retenue. La première ne suffit pas : sans hostilité, `campsDe` ne forme aucune rencontre même
  quand la compagnie levée atteint le détenteur (`tourDeCampagne.ts:495`). La seconde suffit, puisque les candidats de
  `chasser` se lisent sur les forces hostiles.
- **Audits 20 et 28** : plutôt que de porter les drapeaux par compagnie dans 0.9a ou 0.15, un lot 0.16 les pose une
  fois ; trois lots les lisent.
- **Audit 15** : le détenteur d'un grief n'est plus stocké, il se lit sur le porteur de l'objet. L'audit demandait
  que le registre « suive le transfert unique » ; ne rien recopier le fait par construction.

**Écarté** : rien. La seule correction écartée de ce plan reste la 8 de la ronde 1 (section 9), que le juge de la
ronde 2 a confirmée.

## 11. Tickets ouverts le 2026-12-15

| Code | Ticket | Titre |
|---|---|---|
| T1 | #7005 | ÉPIQUE — Lustrie : une vie dans un continent qui ne vous attend pas |
| T2 | #7006 | Lustrie : naître en projet et se séparer de Grisefosse (phase A) |
| T3 | #7007 | Lustrie : le banc de mesure de la tranche, vingt graines sur dix mois |
| T4 | #7008 | Journal : chaque fait du tour de campagne porte sa cause, et la chronique se sauvegarde |
| T5 | #7009 | Noyau : le tour d'une semaine, et la clôture d'entre-deux d'une compagnie à poste par le devis commun |
| T6 | #7010 | Noyau : l'issue d'une rencontre du tour sans siège se tire des forces relatives |
| T7 | #7011 | Lustrie : le paquet de la tranche (Skeggi réduit, Cast Away, Pahuax) sur la partie de campagne |
| T22 | #7012 | Noyau : une Condition évaluée pour une compagnie lit les drapeaux de cette compagnie |
| T8a | #7013 | Compagnies de l'IA : le but et la cible d'une compagnie gardés d'un tour à l'autre |
| T8 | #7014 | Noyau : une compagnie de l'IA mène une expédition vers un site (but explorer, Étapes et site hors scène) |
| T17 | #7015 | Noyau : l'expédition qu'un siège accompagne se joue en scène, une seule fois |
| T9 | #7016 | Noyau : le but commercer d'une compagnie de l'IA, et l'or de la partie |
| T10 | #7017 | Noyau : le contrat, un objectif porté dont une offre de lieu paie le solde |
| T11 | #7018 | Noyau : la fabrique de contrats, le but servir, l'engagement auprès d'une compagnie et l'employeur qui paie |
| T19 | #7019 | Noyau : l'Ambition en étapes que le jeu constate |
| T12 | #7020 | Noyau : l'Ambition de groupe d'une compagnie de l'IA fixe son but |
| T14 | #7021 | Lustrie : les six carrières de la tranche, chacune sa place, sa paie et une affaire |
| T15 | #7022 | Noyau : une compagnie de l'IA qui ne tient plus rien retourne à la foule |
| T18 | #7023 | Noyau : la connaissance par compagnie, la rumeur datée et la carte qui révèle un lieu |
| T16 | #7024 | Lustrie : la tranche jouée à l'hôte texte, puis dans l'hôte 2D (carnet, tableau d'annonces) |
| T20 | #7025 | Maquettes : le tableau d'annonces, et le carnet qui montre contrats et Ambition |
| T21 | #7026 | Lustrie : la colonie passe à la partie de campagne (un seul calendrier) |
