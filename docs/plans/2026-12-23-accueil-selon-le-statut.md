# L'accueil d'un lieu selon le Statut (MyEdO/game#7489, fiche 02)

Ticket : #7489

Source : GMB 33 (« We Don't Serve Your Kind »), livre VO autorisé pour un système que la VF n'a pas. Atlas : sujet neuf de
`docs/raw/4e/psychologie.md`. Jugé une ronde le 2026-12-23 : quatre bloquants, quatre majeurs, cinq mineurs, intégrés ci-dessous.

## Cadrage

- **But réel** : entrer chez des gens d'un autre rang se remarque. Un gueux dans un palais, un noble dans un bouge y sont des intrus, et
  s'habiller, apprendre l'étiquette ou se faire connaître devient un choix avant de pousser une porte.
- **Critère de fini** : dans un même établissement, trois héros à 0, 1 et 2 crans rendent ses gens de son rang sans réaction, à Préjugé, à
  Animosité ; sans le Savoir-vivre du lieu, un cran de plus, et la Haine à trois ; tout cesse à la sortie et quand le Statut change ; le
  joueur lit la raison avant d'entrer et sur place ; une seconde table, aux effets différents, se joue par la donnée.
- **Ne change pas** : un établissement sans Échelon ; les modificateurs de Statut d'un Test social (LDB 08), qui restent ceux de la règle.

## Existant

| Besoin | Existant |
|---|---|
| Échelon des gens d'un établissement | `PlaceService.echelon`, déjà lu par `echelonDuLieu` (`noyau/bourseFlow.ts`) |
| Écart de deux Statuts, déguisement et disgrâce compris | `ecartDeStatuts('echelon', …)`, `actorStatus(c, cat, devant)` (`engine/social.ts`) |
| Un Trait psychologique dérivé et sa Cible individu | `PsychTrait`, `ciblePsy.individu` (`engine/psych/ciblage.ts`) |
| La fiche d'un PNJ de scène, dérivée à chaque lecture | `ficheDuPnjDeScene`, `ficheExigeeDuPnjDeScene` (`noyau/monde/sceneNpc.ts`), que lisent l'exploration, les Tests et la pose d'un combat |
| Une bande d'écarts bornée | `plageOuverteSchema`, `findTableEntry` |
| Refus d'un geste avec sa raison | `RaisonDuRefus` ; une Psychologie qui interdit d'interagir est dite par `aucunTestSocialEnvers` (LDB 21 l.39) |
| Effacer l'hostilité quand on s'est fait connaître | une Condition, qui lit déjà jauges, drapeaux et réputation |

## Modèle

**La table, au catalogue** : une entrée de `tables.json`, `kind: 'parValeur'`, source GMB 33 : 1 → Préjugé, 2 → Animosité, 3 et plus → Haine,
chaque rangée par l'op `grantPsychTrait`, `envers: 'porteur'` (admis pour ces rangées comme il l'est pour les Qualités). Le schéma refuse dans une
table d'accueil toute op que l'accueil ne jouerait pas. Un établissement peut en nommer une autre, sur le patron de `PlaceService.evasion`.

**L'établissement** : à côté d'`echelon`, `savoirVivre` (le groupe du Talent Savoir-vivre qu'on y parle) et `habitue` (une Condition lue sur le
visiteur : vraie, on l'y connaît, et l'écart ne compte plus).

**L'écart d'un visiteur** (`ecartDAccueil`, moteur, pur) : la valeur absolue de l'écart d'Échelon, plus un cran si le lieu a un Savoir-vivre que le
visiteur n'a pas (GMB 33 l.25, constante du calcul). L'Échelon est celui qu'il montre aux gens du lieu.

**L'accueil du groupe** (noyau, pur, une fois par lecture d'état) : pour l'établissement de la scène du groupe, la rangée de chaque héros présent.
Vide si la scène lue n'est pas celle du groupe, ou si l'établissement n'a ni Échelon ni scène.

**Les Traits des gens du lieu** : en DERNIÈRE étape de `ficheDuPnjDeScene`, après la fiche gardée, tout Trait dont la `PsychTrait.src` est cette
règle se retire, puis ceux du moment se posent, la Cible étant l'individu. Un combat, une sauvegarde ou un hébergement ne les fige donc pas. Rien
sous un effet `suppressedPsych`, ni quand la fiche porte déjà ce Trait envers lui. Ne réagissent que les gens dont la carrière donne un Statut
(`buildActorView(c).statut`) à l'Échelon du lieu : un PNJ sans carrière n'en a pas.

**Un Trait envers un individu compte hors combat** : `modificateursSociauxPsy` et `testSocialInterdit` reçoivent la source visée (`SourcePsy`) au
lieu d'une liste de Groupes, et le Test que jette un PNJ les lit aussi : l'interlocuteur (`ouvrirLeTestDeLInterlocuteur`), le marchand qui
s'oppose au Marchandage. Le malus porte sur les Tests du PNJ (LDB 21 l.19, l.45) ; ce que paie le visiteur est l'insulte, le refus et le combat.

**L'entrée** : chaque personne touchée jette son Calme (LDB 21 l.9, l.19, l.45), par `openEncounterPsych` étendu aux PNJ de la scène. Un échec rend
son affliction active et se dit au journal : elle insulte le visiteur (LDB 21 l.21, l.50). Un succès : elle le regarde de travers et se tait.

**Le refus** : un PNJ dont une Psychologie interdit d'interagir avec quelqu'un (`aucunTestSocialEnvers`, LDB 21 l.39) ne parle ni ne commerce avec
lui. La conversation s'ouvre tant qu'un héros présent n'en est pas la Cible, et le haï n'y jette ni ne soutient aucun Test ; sinon elle se refuse,
sa raison dite.

**Ce que lit le joueur** : sur la fiche de l'établissement, avant d'entrer, l'accueil de chaque héros touché, lu des Traits effectifs de l'édition,
son écart et ce qui le réduirait (l'étiquette manquante).

## Valeurs maison, révisables

| Situation | Valeur |
|---|---|
| Groupe aux Statuts mêlés | chaque héros a son accueil |
| Étiquette manquante à écart nul | un cran : Préjugé (« count their Status as one step removed, in either direction ») |
| Un cran d'écart en 5e, qui n'a pas de Préjugé | sans effet, et rien n'est annoncé |
| PNJ sans carrière | ne réagit pas ; la validation signale un établissement à Échelon dont aucun PNJ n'a ce Statut |
| Bonne conduite qui efface l'hostilité (« rare and unlikely ») | la Condition `habitue`, à l'auteur |
| Gens modestes qui n'attaquent pas un puissant en public | non joué : aucune agression ne naît de l'accueil seul |
| Statut changé pendant un combat | sans effet jusqu'à sa fin : la fiche est copiée à la pose |

**Omissions tracées à l'Atlas** : les « situations » à Statut (l.23), le tort dans sa propre communauté (l.35).

## Audit du neuf

| Naissance | Pourquoi l'existant ne suffit pas |
|---|---|
| table d'accueil (`tables.json`) | les rangées de Statut donnent des modificateurs de Test, pas un Trait |
| `savoirVivre`, `habitue`, `accueil` d'un établissement | `echelon` seul est posé ; `when` réserve l'accès, il ne dit pas l'accueil |
| `ecartDAccueil`, l'accueil du groupe | `ecartDeStatuts` et `ecartAvecLeLieu` n'ajoutent pas l'étiquette |

## Lot

1. **Moteur et noyau** : schémas et table, écart, accueil, dérivation à la fiche, source visée des Tests sociaux, Calme des PNJ à l'entrée, refus.
   Tests : combat puis sortie puis retour, Statut changé après un combat, PNJ hébergé, 4e et 5e.
2. **Vu et joué** : fiche de l'établissement, Atlas, scénario de test (un établissement d'Or à étiquette, trois héros), documentation d'auteur.
   Aucun établissement des projets n'a de scène à personnages (mesuré sur les neuf `*-projet.json`) : aucun lieu de campagne n'y porte l'Échelon.
