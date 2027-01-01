# Malepierre : relève du 1er janvier 2027

Ticket: #7875

Suite de la PR #8060. Épique de suite : #7875 ; pièges : #8113. Laurent demande aucun ticket neuf : tout se consigne sur ces deux-là.


Autres pièces : [les carrières](https://claude.ai/artifact/EpyKzvbaETPFUrG7Y519d6), [l'audit](https://claude.ai/artifact/LLnxWXhVxXHanzkyDzznwx),
[la réponse sur le studio des cinématiques](https://github.com/MyEdO/game/pull/7996#issuecomment-8267038704).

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

Coupes repérées, pas faites :

- `magie` (102 s) : un seul départ à la graine 1, et la bataille arrêtée dès que les lanceurs attendus ont incanté ; à trois contre trois,
  vert contre les morts-vivants et les peaux-vertes, à régler contre le clan Eshin et le culte ;
- `en-ligne` : arrêter l'essai de la semaine 0 dès « fonder la mienne », « un autre soir » quand la table attend Marc, deux réouvertures au lieu
  de cinq ; `affaires-en-ligne` et `en-ligne` sur la table de `tableEnLigne.testkit.ts` ;
- `bataille-en-ligne` : vérifier « l'une après l'autre au même lieu » à l'ouverture, arrêter la boucle de Carl quand plus rien n'arrive ;
- `campagne`, « trois bandes » (34 s) à deux membres par bande ; `reserve`, « pleine et gardée » (20 s) ;
- dans le jeu, la page de la semaine : `eprouver` (`src/hote/semaine.ts`) évalue chaque valeur de chaque choix quand une seule ouverte suffit ;
  la création d'une recrue (`porterParLeBudget`, `src/noyau/monde/planDuNiveau.ts`) simule deux fois chaque étape de son plan.

Pas plus de trois `vitest` d'un worker à la fois sur 16 Go, et `tsc` seul (10 Go).

## Ce qui reste des testeurs

« Calme 55 » (la voix du chef n'est jamais écrite), la rançon « payée par un mort », une phrase d'effet par geste, annoncer bataille ou
fouille et l'effectif, « 11 » coupé au téléphone. La relance d'une incantation n'a pas de pourcentage, et les niveaux ne disent pas le
réglage des chances.

## Équilibrage, à part (mesures du banc de campagne, avant ces corrections)

- À effectif égal, 7 graines sur 8 ne laissent aucun survivant au groupe.
- Force des bandes rapportée à celle de Mordheim : Peaux-Vertes 2,4, clan Eshin 2, Morts-Vivants 1,6, Répurgateurs 1,5.
- À revoir aussi : le Talent Guerrier né des recrues, les esclavagistes, les 100 PX gagnés sans combattre.
