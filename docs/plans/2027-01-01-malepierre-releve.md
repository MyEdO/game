# Malepierre : relève du 1er janvier 2027

Suite de la PR #8060, sur la branche `claude/project-thread-pv70cn` (un seul commit de travail, à reprendre et à découper). Épique
de suite : #7875 ; pièges : #8113. Laurent demande aucun ticket neuf : tout se consigne sur ces deux-là.

## Ce que laurent a tranché (verbatim, 2027-01-01, heure de Paris)

Réglage des jets, une option maison de confort (#390), à coder :

- 08:49 « une option maison de confort pour ne jouer que les jets « importants » », « regrouper certains jets post bataille » : une
  cadence « L'essentiel » entre Manuel et Rapide, celle de Malepierre par défaut à tout niveau ; la semaine 0 reste en Manuel.
  Les jets défilent seuls, leur résultat au-dessus du personnage. L'arrêt vient après le dé seulement : une perte que la Chance peut
  sauver, un coup qui peut mettre un des siens hors de combat, un vrai choix (Destin, parer ou esquiver à chances proches).
  Après la bataille, un seul écran : tous les jets lancés d'un coup, une ligne par homme, on touche la ligne pour dépenser sa Chance.
- 08:52 « On a déjà passé certain jet en arrière plan, il faudrait les soumettre au réglage » : Manuel les redemande, L'essentiel les
  garde en fond sauf échec rattrapable qui compte, Rapide les joue seul. Le bilan les dit dans tous les cas.
- 08:53 « le test peut être réussi mais l’opposition rate » : c'est l'opposition perdue qui compte, pas le dé.
- 08:57 boutons chiffrés : « Avantage · 39 → 63 % · 1 Chance », « Relancer · 45 % · 1 Chance ».
- 09:00 « la vraie valeur en % de l’opposition selon le mode de difficulté » : en Découverte toujours ; en Aventure contre un
  adversaire déjà vu se battre ; en Cité maudite ses propres chances seulement. Jamais ses propres chances cachées.
- 09:01 « Met pas du texte inutile comme de m emporte… on va se perdre » : « 52 % », rien d'autre ; le détail au survol.
- 09:02 « si on affiche que notre jet, faut afficher différemment pour indiquer qu on en sait rien » : connu, un seul chiffre or, en
  grand ; inconnu, son chiffre plus petit et gris près de son visage, les épées croisées, un grand « ? » sur le visage d'en face.
  **Lui montrer les deux, à l'ordinateur et au téléphone, avant de les garder.**

La liste de chaque jet et de ce que fait le réglage : <https://claude.ai/artifact/Kw31EpY9mvBTUjBHMwwUCn> (lire ses commentaires avant de coder).

Autres demandes : des bulles dans l'ordre et un ennemi en vue dès le début du premier combat (« je pensais que le premier combat était
guidé », 08:23) ; « Rien en dure, tout en json, data driven, catalogue, flow et ops » ; chaque étrangeté vue se dit ; les plafonds de durée
des essais ne se relèvent pas (carte du 09:47, « Non, seulement raccourcir »).

## Où se branche « L'essentiel »

- `CADENCE_MODES`, `cadenceAuto`, `cadenceAutoCombat` : `src/engine/cadence.ts` ; lus aussi par `src/noyau/netOwnership.ts`,
  `src/noyau/coop.ts`, `src/hote/partie.ts`.
- Trois arrêts après le dé : `jouerLeJetDeLEtape` (`src/noyau/combat/combatAuto.ts`), entre `jetLancer` et `jetValider` ;
  `stepAutoResolved` et `willAutoResolve` (même fichier) ; les jets sans fenêtre, `piloteImmediat` (`src/noyau/cascade.ts`),
  `surfaceDeLEtape` et `surfaceRow` (`src/noyau/rollSeam.ts`), `routeBandByPilot` (`src/noyau/finDeCombat.ts`).
- Déjà là : `enjeuDuTest` (`src/hote/rencontre.ts`), `fermetureDeLaRelance` (`src/noyau/fluxDeJet/fermetures.ts`), le `stake` de chaque étape.
- Forcés par Malepierre (`projets/malepierre/reglages.json`, `tour`) : `entretienDOffice`, `desDuMondeDOffice`, `reperageDOffice`.
- Toujours cachés : initiative, critiques et agonie, repérage, éclaireurs, infiltration, pistage secret, maladies, butin.
- Seuls le chef et ses lieutenants ont de la Chance. En ligne, une bataille entre joueurs impose le Manuel.

## Outils

- Jouer la page par commandes : `scripts/recette/partie-tenue.mjs` (son en-tête dit tout). C'est lui que jouaient les trois testeurs
  (nouveau joueur 11,5, critique 13, vétéran 14 sur 20) : <https://claude.ai/artifact/XXtCT582v3SfWuBV6XfAkV>.
- Le temps d'un départ : `npx esbuild scripts/recette/banc-d-ouverture.ts --bundle --platform=node --format=esm --outfile=/tmp/banc.mjs &&
  node /tmp/banc.mjs`. L'empreinte de chaque partie ne change pas quand on accélère sans rien changer. Avec `--cpu-prof`, où va le temps.
- Version d'essai de laurent : <https://claude.ai/artifact/EjgY7aZBrvUTjPF44sAfmd>, au code d'avant la correction de la cadence Rapide.

## Durée des essais

`npm test` borne chaque projet (`scripts/test/budgets-de-la-suite.json`). La CI découpe la suite en trois parties, chacune jugée sur ses
fichiers mesurés et sur la durée de tête des autres (`scripts/test/partition.mjs`, `jugerLeTravail`). Ce qui coûte :

- un départ de campagne distinct (graine, factions, niveau), 2 à 5 s : `PARTIE_RETENUE` et la graine 1 le partagent ;
- une bataille jouée au clic : des vaincus à 1 Blessure et sans Capacité de Combat (`quiSeBat`, `bataille-entre-joueurs.test.ts`), sinon
  ils se soignent et la bataille dure vingt Rounds ;
- une page ouverte et redessinée : plusieurs constats sur la même page plutôt qu'une page par constat.

Pas plus de trois `vitest` d'un worker à la fois sur 16 Go, et `tsc` seul (10 Go).

## Où en est la fenêtre de jet (pourcentages)

Écrite, prouvée en partie, à finir dans cet ordre :

1. Rejouer `src/noyau/chances-en-vue.hors-store.test.ts` (9 verts ; celui des localisations corrigé, pas rejoué) puis
   `hotes/kit/fenetreDeScene.test.ts` (essai du connu et de l'inconnu, jamais lancé).
2. Refaire les quatre images et les montrer à laurent avant de garder : copier `2027-01-01-malepierre-releve/images-des-jets.test.ts.txt`
   en `projets/malepierre/suites/zzjet.test.ts`, la lancer, l'ôter, puis lancer `images-des-jets.mjs.txt` ; regarder que les visages ont la même
   taille et que le chiffre n'est pas coupé au téléphone. Ces deux fichiers se suppriment ensuite.
3. `tsc`, surtout `src/noyau/chancesEnVue.ts` (`testCompte`, `emporterSous`), puis les voisins : `combatDeScene`, `ecranDeCombatVivant`,
   `reserves`, `en-scene`, `fenetreDAttaque`, `fenetreDeDefense`, `defense-au-charme`, `avantage-achete-par-la-chance`, la recette de Malepierre,
   Lustrie `joueur`, roguelite `chances-du-*`.

Douteux : le coût de la liste des localisations à chaque rendu ; « déjà vu » compte les combats finis, pas celui en cours ; la relance d'une
incantation n'a pas de pourcentage ; les niveaux ne disent pas ce réglage au joueur ; le survol d'une cible dit encore « X % de réussir »
(`src/hote/projection.ts`), que laurent a demandé d'ôter.
