# Prendre des prisonniers

Ticket : #7707

Sources : LDB 18 l.44-46 ; LDB 09 l.124 ; DSLF 085 l.5-21, 086 l.7-13, 095 l.5-15 ; ADE II 08 l.124 ; MSRC 14 l.98 ; LDB 40 l.29, AA 06 l.221-223 et
CRB 054 l.41 (Myrmidia) ; MDG 11 l.64 (Stromfels) ; EDOC 11 l.55 et Middenheim 01 l.535 (otages) ; AU2 44 l.11 (100 PA de rançon, scénario).
Audité et jugé par un juge neuf le 2026-12-24, amendé sur ses seize points.

## Cadrage

- **But** : un vaincu peut finir vivant aux mains du vainqueur, qui le garde, le nourrit et décide de son sort ; les siens peuvent le
  reprendre. Vaut pour tous, héros compris, au tour de campagne.
- **Fini** : capture en fiche et en nombre ; cinq sorts (rançon, échange, enrôlement, liberté, justice) ouverts au joueur et joués par l'IA ;
  poste vacant d'un chef captif, qui le reprend ; héros pris, racheté, évadé ; écran sur maquette validée.
- **Ne change pas** : la justice et ses peines, la chasse à l'homme, l'issue d'une rencontre, la loyauté des chefs, la faim d'une place.
- **Le RAW** : aucun livre ne chiffre une rançon ni la reddition d'une troupe hors d'un scénario. DSLF 086 l.11 en dit une « exorbitante » pour
  un noble ; LDB 18 l.46 laisse choisir entre la mort et l'État Inconscient, et réserve la Mort subite à qui n'importe pas.

## Modèle

1. **Un captif en fiche est un détenu** (`Detenu`) : `captif?: { gardien?: IdDeCompagnie }`, à la geôle `poste`. Absent : la justice le tient. `gardien` absent :
   le lieu où il est. Sa rançon est son `amende`, payée par `payerLAmende` et versée à qui le garde. Une issue d'évasion propre au captif ne fait pas de lui un hors-la-loi.
2. **Des hommes en nombre qui se rendent sont comptés au lieu** : `EtatDesPostes.prisonniers`, chaque lot à son effectif ; un chef de poste y est un lot d'un
   homme, qui garde son poste et son nom. Un membre d'une garde (`Compagnie.garde`), qui ne dure que sa rencontre, va toujours au lot.
3. **Qui est pris**, à `suivreLIssue` après la détrousse et les mandats, quand le vainqueur fait des captifs :
   - chaque membre vivant, à terre et resté là, du camp vaincu ; hors de ceux que la justice ou un chasseur prend déjà ;
   - un tué par les pertes d'une bataille qui commande un poste ou tient un Statut d'Or est Inconscient plutôt que mort (LDB 18 l.46) ;
   - la garnison d'une enceinte prise d'assaut, ou sans refuge : ADE II 08 l.124 la dit détruite si elle ne fuit pas, elle se rend, sans jet, et la
     moitié seulement de ses derniers défenseurs meurt au Round qui lui ôte sa Puissance ; hors d'une
     enceinte, elle se replie. La troupe d'une compagnie battue en rase campagne fuit (ADE II 08 l.124) : elle n'est pas prise.
4. **La conduite** : `factions.captifs` (`rancon` ou `enrolement`) ; absente (bêtes, mutants, cultes) : elle n'en fait pas, et n'en est pas faite. Une compagnie
   tenue par un joueur en fait toujours et peut toujours être prise.
5. **Garder et nourrir**, à la clôture (`noyau/captifs.ts`) : un homme en garde cinq, ceux de trop s'échappent ; chaque jour coûte la nourriture
   de chacun (LDB, 10 sc) à la caisse d'une ville gouvernée, au tenant en personne, ou à la compagnie ; une faction nourrit hors de la partie ; non nourris, ils
   s'échappent. Gardien dissous ou battu, lieu repris par les leurs : libres. Des hommes libres rejoignent un lieu des leurs (`rejoindreUnLieu`).
6. **Décider**, au gardien ou à qui commande le lieu en s'y tenant : `rancon` (quatre semaines de revenu, douze pour un Statut d'Or), `enrolement` (Commandement
   opposé au Calme, un essai par semaine ; une troupe donne Bonus de Sociabilité + DR hommes, LDB 09 l.124), `liberation`, `justice` (un détenu en fiche qui a
   un délit, ou un mandat du lieu, jugé aussitôt, sa prime versée), `echange` (l'IA accepte si elle reçoit au moins ce qu'elle rend). Les siens paient la rançon, et le captif tente l'évasion, une fois par semaine au tour.
7. **Qui paie** : le captif et sa compagnie ; pour un lot, les compagnies de sa faction ; à défaut, la caisse d'une ville gouvernée que tient la faction.
8. **L'IA** : rançonne d'emblée ; deux factions qui se tiennent des captifs les échangent ; au bout de quatre semaines, elle enrôle si c'est sa conduite, dans sa compagnie ou parmi les hommes du lieu, sinon
   renvoie. Un héros de joueur est toujours rançonné, puis renvoyé.
9. **Le poste** : un chef captif, ou un héros chef pris, laisse son poste vacant (`viderLePoste`). Le chef libre le reprend si les siens tiennent encore le lieu,
   et son successeur redevient un homme ; sinon il rentre dans le rang au refuge le plus proche. Un héros le reprend par `prendreLePoste`.

## Lots, chacun sur le système qu'il étend

1. Donnée : `factions.captifs` ; règle `prisonniers-de-guerre` (Tests, valeurs) ; issues d'évasion d'un captif.
2. Capture : `suivreLIssue`, `subirLesPertes` (`tourDeCampagne.ts`), `rendreLaGarde` (`garde.ts`), `videeParLaMort`, `retirerLaCompagnie` ; save.
3. Clôture : `cloreLeTour` ; versement au gardien dans `payerLAmende`.
4. Verbes et IA ; faits du journal.
5. Écran « Prisonniers », gabarit `commerce`, après accord sur maquette ; la carte d'un héros pris dit sa rançon (`ligneDeLaGeole`).

## Valeurs maison

Quatre et douze semaines de revenu ; un garde pour cinq ; quatre semaines de captivité ; qui est pris aux pertes d'une bataille ; la conduite d'une faction.
