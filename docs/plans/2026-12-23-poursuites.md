# La poursuite, là où les livres la demandent

Ticket: #511

Atlas : `docs/raw/4e/deplacement.md` (LDB 15 l.86-108), `docs/raw/4e/combat.md` (AA 10 l.422-434), `docs/raw/4e/hors-la-loi.md`
(DSLF 104 l.17), CRB 032 l.79-138, CRB 035 l.33. Socle : `engine/pursuit.ts`, `noyau/pursuitFlow.ts`, `noyau/sequenceCore.ts`.

## Cadrage

- **Demande de laurent, 2026-12-22** : « D ailleurs en terme général, le système de poursuite intervient quand ? », puis, la
  réponse étant qu'aucun jeu livré ne l'ouvre : « Ça serait bien qu il soit utilisé la ou il est demandé oui ».
- **But réel** : la poursuite du livre se joue quand la règle l'appelle, sans scène écrite pour elle.
- **Critère de fini** : trois parcours de noyau à graine. Des héros fuient un combat de rencontre, sont poursuivis, sèment
  leurs poursuivants ou sont rattrapés et le même combat reprend ; un chasseur de primes poursuit sa cible qui fuit ; un
  adversaire en fuite est poursuivi par les héros qui le veulent. Chacun en 4e et en 5e.
- **Ne change pas** : l'Effet `startPursuit` et son contenu ; le seuil de déroute des adversaires (décision de laurent) ;
  aucun écran neuf (la poursuite se joue déjà par la séquence de jets et l'étape de choix) ; la poursuite navale (MDG 13).
- **Irréversible** : rien.

## Inventaire : où les livres système ouvrent une poursuite

| Lieu | Aujourd'hui | Geste |
|---|---|---|
| Rompre le combat, « son opposant veut toujours l'Engager » (AA 10 l.422-434 ; CRB 035 l.33) | la sortie par le bord clôt le combat, sans suite | L1 (4e), L3 (5e) |
| Un recherché qui « turn heel and run, starting a pursuit by the Bounty Hunter » (DSLF 104 l.17) | un Test d'Athlétisme opposé | L2 |
| Les adversaires qui rompent, l'autre sens de la même règle | la déroute clôt en victoire | L4 |
| Talents « Cible d'une Poursuite » (AA 13 l.68 ; CRB 021 l.161, l.278, l.510, l.538, l.628, l.656) | le seul AA | L3 |
| Pister qui fuit activement (CRB 029 l.193, « may instead » ; LDB 09 l.413, « peut aussi ») | Pistage étendu | inchangé : l'alternative est facultative |
| Fuir devant le Guet (DSLF 084 l.45) | son Athlétisme, que le livre nomme | inchangé : le livre dit un Test, non une Poursuite |
| Middenball, marquage (Middenheim 08 l.178) | la variante rapide de NADJ | inchangé |
| Reconnaissance ratée d'une bataille de masse (ADE II 08 l.100-101) | sa table | inchangé, sa table dit déjà la capture |
| Scènes d'aventure (UA, NADJ, EIC) | `startPursuit` | couche scénario, à l'adaptation de chacune |

## Modèle

Audit du neuf et jugement sur les règles (instances neuves, 2026-12-23) intégrés : chaque point nomme ce qu'il étend.

1. **Deux camps de coureurs.** `PursuitPayload` porte `fuyards` et `poursuivants` : chacun une liste de coureurs, `{ id }`, un porteur réel lu
   par `porteurParId`, ou un figurant (`PursuitFoe`). Tout porteur réel a sa rangée, interactive si un siège la tient (`jetSurfaced`), au Test de
   la règle qui lui revient : Athlétisme à pied, Chevaucher en selle, au Mouvement de sa monture (AA 10 l.299 ; LDB 15 l.108) ; un cavalier et sa
   monture font un coureur. Le camp dont un siège tient un coureur choisit (LDB 15 l.94), et n'importe quel membre des fuyards peut s'arrêter
   (AA 10 l.301) ; l'autre suit sa `PursuitPolicy`.
2. **La suite** : une `ClotureDePoursuite` portée par la charge utile, que `denouer` joue avec le verdict (`VerdictDePoursuite` : rejoints ou non,
   qui courait encore, qui a été abandonné et face à qui). `encounter` devient la clôture `ouvrirLaRencontre`. Verbes neufs : `reprendreLeCombat`,
   `jugerLaTraque`. Toute issue joue la suite, la borne de manches comprise, qui vaut les poursuivis semés (maison).
3. **Combat (L1).** `checkBattleOver` et `finishCombatEnd` constatent `campEnFuite` ; s'il reste un fuyard qui n'est pas déjà semé
   (`BattleState.semes`) et un adversaire qui poursuit, la poursuite s'ouvre avant tout report, une cascade ouverte la différant comme la victoire.
   Ni bataille de masse, ni combat sans issue de plateau. Semés : leurs ids entrent dans `semes`, et `cloreSansHeros` clôt par le chemin
   d'aujourd'hui. Rattrapés : ils rentrent par une seule porte `rentrerDansLaRencontre` (l'inverse de `sortirDeLaRencontre`, que `shipwreck.ts`
   adopte), à une case libre près de leur sortie, leurs poursuivants à leur contact ; leur bande quitte `BattleState.bandes` ; `advanceTurn` rend
   la main. Un sacrifié (l.94) rentre face à qui s'est arrêté ; les poursuivants qui ont continué sortent de la rencontre, les autres fuyards sont
   semés ou rattrapés selon la fin de la course ; un retardataire que nul n'a arrêté est semé. S'il tombe, les autres étant sortis : la fuite.
4. **Distance de départ (L1).** `BattleState.avance`, celle du dernier qui a rompu ce tour, posée aux issues de `sacrifier` (un point par
   Avantage dépensé), de l'Esquive et de `completeFlee` (`AVANCE_DE_RUPTURE`, `engine/pursuit.ts`), purgée par `etatDeTourNeuf`. Sans rupture ce tour, l'écart au plus proche adversaire qui poursuit, en Mouvements de marche de celui-ci, borné de 1 à 8
   (LDB 15 l.90 ; maison). Le camp court ensemble : ceux sortis plus tôt ont l'avance du dernier sorti (maison).
5. **Qui poursuit (L1, maison)** : les adversaires qui tiennent leur camp (`tientSonCamp`), ont un Mouvement, ne sont pas Brisés. Aucun : la fuite réussit. « Quitter le combat » vaut le choix d'être la Cible (AA 10 l.424).
6. **Traque (L2).** Sommation perdue à charge légère : la séquence s'ouvre entre les membres debout de la compagnie et la cible, Distance 4 (le
   milieu de 1 à 8 ; maison) ; rattrapée, elle se rend (`remplirLeMandat`) ou se bat (`refuser`), au choix de son siège, un
   PNJ se battant (LDB 15 l.94) ; semée, `fuir`. Le reste des chasses du tour attend la suite de la poursuite. Armes empêtrantes : DSLF 104 l.19. La paire de Tests opposés d'aujourd'hui reste où aucun siège
   ne tient un coureur (une poursuite que personne ne joue, maison), et en 5e entre deux camps de joueurs (CRB 032 l.87).
7. **5e (L3)**, choisie par `coeurDeLaPartie`, dans la même séquence, par une phase d'ouverture : Test opposé du poursuivant le plus rapide et du
   fuyard le plus lent (patron `seul`, `issueOpposee`) ; le palier Stupéfiant d'écart ou un Mouvement double closent ; sinon les Facteurs (0 à 3) et un
   Obstacle par héros, rangée d'une table de `tables.json` à voies `ou` (`tableStep`, `jouerLaRangee`), son issue rendue à la séquence par une op, sur
   le modèle de `pister`. Réussites exigées : tous, la moitié arrondie au-dessus, un seul (compte dans `clore`). Dense ou ouvert : champ neuf de
   `milieux.json`, lu par `milieuxAuSite`. Un Obstacle franchi à 6 DR ou plus aide un autre coureur, un équipement
   approprié aide le sien (l.112-114). Rattrapés, ceux qui ont franchi leur Obstacle choisissent de partir ou de rester ; semés, un poursuivant
   qui a franchi le sien garde une attaque sur le plus lent (l.122-126). Des rattrapés ne quittent plus ce combat tant que leurs poursuivants tiennent
   (l.122). Talents : valeur `poursuite` de `contexteDeTestSchema`, bonus en `testMod` à `unite: 'dr'`, et le canal de Mouvement d'AA 13 l.68 pour
   ceux qui en donnent (CRB 021 l.161, l.538) ; aucun booléen par Talent.
8. **Adversaires en fuite (L4).** `campEnFuite` se lit pour les deux camps : la déroute d'une bande et la sortie d'un adversaire isolé. Il ouvre,
   avant `finishVictory`, un `choiceStep` : poursuivre ou laisser partir (défaut). Rattrapés, ils rentrent par la même porte, leur bande retirée.
   Semés : la victoire d'aujourd'hui, et un recherché sorti en fuyant n'est pas pris (`suivreLIssue`).

## Textes que le code dément alors

`actions.json` `sortie-du-combat` (`maison`) en L1 ; `regles.json` `chasse-a-l-homme` (`maison`) en L2.

## Lots

L1 modèle à deux camps, combat 4e. L2 traque. L3 5e et talents. L4 adversaires en fuite. Une PR, un commit par lot, chacun avec son test de parcours
(`src/noyau/*.hors-store.test.ts`) ; Atlas et `raw.manifest.json` (`4e/combat#conversion-combat-poursuite`) dans L1.

## Hors du lot

- Poursuite complexe (AA 10, « Les Poursuites complexes ») : règle optionnelle d'AA, non demandée ; la colonne « complexe » ne se lit pas.
- Complications de poursuite (LDB 15 l.113-119) : option, non demandée.
- Batailles de masse (`massBattle.combatScene`) et combats navals : leur repli a ses propres règles.
