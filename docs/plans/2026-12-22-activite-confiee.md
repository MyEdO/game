# Activité confiée à un mercenaire (#7489, fiche 03)

Ticket: #7489

Plan du 2026-12-22, jugé et audité le même jour, branche `chantier/7489-confiee`, empilée sur `chantier/738` (PR #7487) dont elle reprend l'exécutant
(profil, carrière, Niveau) et sa fiche jetée à l'interlude.

## But et critère de fini

L'argent achète du temps : pendant l'aventure, un héros paie un mercenaire qui mène une Activité ou l'y aidera ; le
résultat tombe à l'interlude suivant. Fini quand la DoD de la fiche 03 (commentaire 7957605827 de #7489) est tenue par
des tests et jouée dans un scénario de test.

## Règle

- « Each NPC can help with, or even carry out, specific Endeavours on the Characters' behalf, for a price. Their services
  can be engaged both during the Between Adventures phase, or while the Characters are otherwise occupied with an
  adventure. » (*Hirelings of the Old World* 02 l.17)
- Aider : « changes them from a Challenging (+0) to an Average (+20) Test but requires the employing Character to
  accompany him » (HOW 09 l.7). Mener : l'exécutant fait le Test, l'employeur ne dépense aucune Activité (HOW 02 l.17, HOW 09 l.7).
- Le revers est propre au mercenaire (HOW 09 l.9, HOW 14 l.7). LDB 75 l.7 : les Mercenaires « assignés à des tâches
  autonomes complexes » peuvent demander un Test.
- Le prix est celui du mercenaire : LDB 75 l.5 ou sa fiche.

## Ce qui existe et sert

- Un marché payé : l'offre (`offreSchema`, `prix`, `flow`), prise par `conclureLaPrise`.
- La file de l'interlude suivant : `pendingOrders` (`etat.ts`), sauvée, keyée par héros, vidée par `ouvrirLInterlude`.
- Aider : l'op `modificateurDActivite` (`activites`, `mod`, `uneFois`), jouée sur l'intermède en cours.
- Une étape jetée par un PNJ né de la donnée : `monoStep` et la fiche de `etapesDeLaCommande` (PR #7487). Reprise d'une
  sauvegarde, sièges et coop : l'étape se résout d'office, aucun siège ne tient le PNJ.
- Les branches d'un Test sous le DR et la Maladresse : `runFlow(branche, libellé, sl, porteur, maladresse)`, patron de
  `testsDeScene.ts`. `testDeChacun` et `testOppose` les perdent : ils ne servent pas ici.
- Le Flow d'une Activité, son enjeu et la Taille du lieu : `flowDeLActivite`, `activityStakeRef`.

## Ce qui naît

1. **Exécutant commun** : `artisanDeCommandeSchema` devient `executantSchema`, sa forme inchangée ; une seule fonction fait
   naître un PNJ sans case et nommé, pour la commande d'artefact, le marin de rôle (`membreDuBord`, `shipCrew.ts`) et
   l'Activité confiée.
2. **`delayedEffect` à l'interlude suivant** : `auProchainInterlude: true`, l'un ou l'autre avec l'échéance d'horloge. Il
   écrit `{ genre: 'flow', heroId, flow, label, cancelFlag? }` dans `pendingOrders` ; `scheduledEffects` ne change pas. Le héros
   est le porteur du Flow, sinon le meneur, qui a payé le prix de l'offre (`prixHorsChoix`). À l'ouverture, après
   `purgeAdventureEffects` et `set({ interlude })`, chaque Flow se joue sous son héros par `jouerFlowEntier`. Héros mort ou
   parti : la perte se dit au journal. Vivant mais en réserve d'une compagnie : l'entrée reste en attente, comme un ouvrage.
3. **`modificateurDActivite.pctDuCout`** : variation du coût en argent d'une Activité, jumelle de `pctDuTuteur`, lue par
   `coutDeReputation` (HOW 14 l.7). Sans rangée source, un modificateur d'Activité se dit sous le libellé de son lot (le
   mercenaire), et non « événement de la période ».
4. **Effet `confierUneActivite`** `{ type, activite: { id }, executant, revers?: Flow }`, refusé hors interlude à la prise :
   l'Activité jouée pour le porteur du Flow, jetée par l'exécutant, sans composition ni dépense d'Activité. Une étape
   `monoStep` au `purpose` de l'interlude, titrée de l'Activité et de l'exécutant, à l'enjeu de l'Activité, sa Difficulté jugée sur
   l'exécutant (`resoudreFlowTest` sous `ccDuTesteur`). Son applier joue la branche du verdict, puis `revers`, sous le DR et la
   Maladresse du jet, portés par l'employeur. Refusé à la prise si l'Activité n'est pas de l'édition de l'employeur
   (`offertASonEdition`).
   Refusé par la validation de scène, qui lit les prédicats de composition sans les recopier : une Activité sans Flow, dont
   le Flow n'est pas un Test simple, ou dont la composition demande un choix ; un `revers` qui porte un Test (l'employeur le
   jetterait à la place du mercenaire).
5. **Scénario de test** : deux mercenaires en scène, à deux tarifs. L'un mène *Observer une cible* ou y aide (+20), avec un revers
   sur Maladresse. L'autre mène *Dernières nouvelles*, avec un revers sur Échec impressionnant, ou aide à *Réputation*
   (+10, moitié prix). Un interlude s'ouvre ensuite.

Une aide s'écrit : offre à prix, `delayedEffect` à l'interlude suivant, op `modificateurDActivite` (`uneFois`). Une Activité
confiée : offre à prix, `delayedEffect` à l'interlude suivant, `confierUneActivite`.

## Choix d'ingénierie, révisables

- Les quatre mercenaires de HOW sont de la donnée de scénario et attendent l'inscription du livre au registre (#5400) ; le
  scénario de test joue des mercenaires génériques.
- La baisse de prix par la confiance attend la relation des Contacts (#7420), qui en est la source.
- *Réputation* a son résolveur hors Flow : elle s'aide, elle ne se confie pas ; HOW ne la fait qu'aider (l.292).
- Deux revers de HOW n'ont pas de porteur ici et vont au ticket : celui d'Henrietta tombe sur le Test du héros aidé, celui
  de Lantern est un Test du mercenaire hors de toute Activité du catalogue.
- LDB 75 l.7 dit qu'un Test de Commandement « peut » être requis pour une tâche autonome complexe ; HOW n'en demande pas pour une
  Activité. Un auteur qui en veut un pose un nœud `test` avant le `delayedEffect`.

## Difficulté imprimée p. 17, « Easy (+10) »

Valeur maison proposée : +10. Le nom (Facile, +40) et le nombre se contredisent (LDB 12 l.145-148). Le nombre a l'appui d'une
règle générale, le Soutien : « Chaque Personnage qui apporte son soutien octroie un bonus de +10 au Test » (LDB 12 l.189).

## Lots

| Lot | Fichiers | Preuve |
|---|---|---|
| D1 | `grammaire/mecanique.ts`, `interludeFlow.ts`, `shipCrew.ts` | tests de la commande d'artefact et du bord inchangés et verts |
| D2 | `defs-scenes/effets.ts`, `etat.ts`, `combatEffects.ts`, `interludeFlow.ts`, `opsDIntermede.ts`, `verdictsDInterlude.ts`, Codex, `valeursNeuves.ts`, `fr.ts` | file jouée à l'ouverture, sauvegarde relue, héros mort ou en réserve, aide consommée une fois et nommée, Activité dépensée, coût de Réputation |
| D3 | `effets.ts`, `combatEffects.ts` ou module neuf, `validateScene.ts`, Codex, `fr.ts` | Activité non dépensée, Difficulté jugée sur l'exécutant, revers sur Maladresse et sur palier, sauvegarde au milieu, refus, deux éditions |
| E | `src/scenes/test-scenarios/`, `docs/raw/4e/economie.md` | scénario joué de l'offre à la fin de l'interlude |
