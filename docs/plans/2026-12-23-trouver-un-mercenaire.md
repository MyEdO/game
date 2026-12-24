# Trouver un mercenaire (MyEdO/game#7489)

Ticket : #7489

Source : LDB 75 l.5-7 (engager toute Carrière, au Statut), LDB 23 l.110-126 et CRB 048 l.86-96 (Consulter un expert), TAV 09 l.7, 21 à 23 (clients
d'une taverne).

Jugé une ronde le 2026-12-23 : quatre bloquants, sept majeurs, sept mineurs, intégrés ci-dessous.

## Cadrage

- **Demande** (Clément, 2026-12-23, 07 h 20 UTC) : « Propose moi des choses qui semblent cohérent, et pas "créais ton mercenaire sur mesure pour tes
  propres besoins". Je sais juste qu'il existe une activité pour chercher un expert ». Puis, à 11 h 12 UTC : « En général un fil de laisse aucun reste ».
- **But réel** : on prend qui est là. En taverne on voit qui cherche du travail et son prix, sans choisir ni métier ni Niveau ; pour un savoir précis,
  l'Activité présente une vraie personne, que l'on peut engager ; le lieu borne ce qu'on trouve.
- **Critère de fini** : dans une taverne tirée, un client qui se loue entre au groupe à ses gages, avec son nom et sa fiche, et n'est plus à la
  taverne ; attendre fait venir d'autres clients ; l'expert trouvé a un nom et un métier, borné par la taille du lieu, et s'engage de même ; le
  beau parleur se présente comme un expert, et rien à l'écran ne le trahit. En 4e et en 5e, par la seule donnée.
- **Ne change pas** : les gages (`noyau/gages.ts`), leur paie, le départ impayé, la paie double du danger ; `confierUneActivite`.
- **Écarté** : ni guilde, ni annonce, ni recherche par Carrière : aucun livre lu n'en parle.

## Existant

| Besoin | Existant |
|---|---|
| Faire entrer quelqu'un à gages, première semaine d'avance, refus de composition | `recruterLeHeros(heros, compagnie, { aGages: true })`, `refusDeRecruter`, `avanceDesGages` (`noyau/partyFlow.ts`) |
| Une personne par profil, carrière et Niveau | `HerosEngage` `{ fiche: { ref, parcours } }` ; la forme `{ profil, carriere, niveau }` de `confierUneActivite.executant` et des artisans |
| La carrière sous l'édition de la partie | `carriereSousLEdition` |
| Un nom tiré de l'espèce | `generateName` (`engine/names.ts`), déjà lu par `sceneNpc.ts` |
| Clients d'une taverne, offres par rangée tirée | générateur `taverne-du-vieux-monde`, `sortie.apports[].parRangee[].offres` |
| Relire et relancer un tirage gardé | `relire`, `relancer` (`noyau/generateur.ts`), `rangeesVues` (`noyau/lieuEnVue.ts`) |
| Expert connu | op `expertTrouve`, Condition `expertConnu`, `Combatant.expertConnu` ; Relance experte : op `freeReroll` |
| Une prise unique | `unique` d'une action de scène, `marquerActionJouee` |

## Modèle

**Un engagé est un membre du groupe** : la branche `{ fiche }` d'`herosDeLEngagement` rend un héros (`kind: 'heros'`), et la fiche gagne `nom` et `sexe`.
C'est le profil de mercenaire de LDB 75 l.7. Ses jets, sa place et ses lignes de journal sont ceux d'un membre.

**L'Effet `engagerAGages`** : `{ personne: { profil, carriere, niveau } }`, ou `{ personne: 'expert' }`. Il recrute à gages (`recruterLeHeros`) dans la
compagnie qui prend l'offre, la carrière sous l'édition de la partie, sous un nom tiré de l'espèce. Un seul verdict, exporté, dit son refus : le
recrutement puis l'avance (groupe plein, bourse trop légère). L'offre qui le porte montre les gages de la semaine (`gagesHebdo`), lus de la personne.

**En taverne** : les rangées de clients qui se louent apportent leur offre. L'ogre (TAV 09 l.7), puis, valeur maison, les clients seuls que rien n'attache :
braconnier, coupe-bourse (sous le métier qu'il se donne), médecin, baladin. Ni une bande, ni une famille, ni les gens d'un autre.
- *Parti* : l'établissement note sur son tirage les étapes dont le client est parti ; leurs apports ne se posent plus, « Parler au… » compris.
- *Attendre* : une offre de quatre heures joue `engendrer` avec `relance`, les étapes de clients à retirer du tirage gardé ; la marque des étapes
  relancées s'efface. L'ogre engagé, étape de particularité, ne revient pas.

**L'expert** : `Combatant.expertConnu` devient la personne, `{ profil, carriere, niveau, nom, sexe, engage? }`. L'op `expertTrouve` porte une personne fixe (l'ancien
de LSS 41 l.85), sinon la tire sur la table `experts` : 1d4 plus la taille du lieu. Connu, l'Activité offre de le consulter ou d'en chercher un autre,
qui le remplace. « Engager votre expert » n'use aucune Activité, joue `engagerAGages`, et se refuse tant que l'engagé est au groupe ou en réserve.

**Le beau parleur** (LDB 23 l.118 : « vous ne saurez jamais si vous avez trouvé la perle rare ») : un Test de Flow `secret` se tire sans fenêtre, sans
influence, sans événement, et n'écrit qu'une ligne « jet caché ». Les deux branches tirent la même personne, au même Niveau, aux mêmes gages, dans les
mêmes mots. Seule la Relance experte diffère : `trompeuse`, elle tire deux dés et n'en montre qu'un, le pire. La fiche et le Codex la disent comme
la vraie.

## Valeurs maison, révisables

| Situation | Valeur |
|---|---|
| Quels clients se louent | la liste ci-dessus, en donnée |
| Gages de l'ogre, qui « cost a fortune in fresh meat » et déserte (TAV 09 l.7) | ceux de son Statut ; sa désertion n'est pas jouée |
| Durée du contrat | la semaine, reconduite ; se renvoie quand on veut |
| Niveau d'un client, d'un expert | 1 pour un métier de Bronze, 2 sinon ; 3 pour un expert, vrai ou faux |
| Métiers d'experts | ceux de LDB 23 l.122, et l'herboriste au village ; sans le Magister, dont les sorts ne se tirent pas (omission à l'Atlas) |
| Sorcier patenté de TAV 23 | ne se loue pas, même raison |
| Conseil d'un beau parleur (« carte blanche » au MJ) | sa relance trompe ; il ouvre comme un vrai les Activités qui exigent un expert, dit dans leur `maison` |

## Persistance

`expertConnu` change de forme, le tirage gardé gagne ses départs : `FORMAT_SAVE` suit, l'ancienne sauvegarde est refusée
(`.claude/rules/persistance.md`). Lecteurs à migrer : `flowCore.ts` (`=== true`), `verdictsDInterlude.ts`, `ops.ts`.

## Audit du neuf

| Naissance | Pourquoi l'existant ne suffit pas |
|---|---|
| Effet `engagerAGages` | aucun Effet ne recrute : `openCharacterCreator` ouvre l'assistant, `confierUneActivite` ne fait entrer personne |
| départs notés au tirage, `relance` | `unique` marque une action de scène ; les offres d'une taverne se recomposent de ses dés ; `relancer` n'a pas d'entrée en partie |
| `expertConnu` en personne, table `experts` | un booléen n'a ni nom ni métier ; un Contact (`contacts.json`) est une sorte par lieu, sans nom ni carrière |
| Test `secret`, relance `trompeuse` | `masque` se lève ensuite et laisse fuir l'issue par les influences ; `freeReroll` garde toujours le second jet |

## Lots

1. L'engagé membre du groupe, `engagerAGages`, départs et attente en taverne, offres des clients, gages montrés sur l'offre ; Atlas, scénario « Taverne
   tirée au sort » étendu, documentation d'auteur.
2. L'expert en personne, la table, « Engager votre expert », « en chercher un autre », le Test secret et la relance trompeuse, 4e et 5e ; Atlas, tests.
