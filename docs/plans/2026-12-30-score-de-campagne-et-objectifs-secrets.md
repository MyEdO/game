# Score de campagne et objectifs secrets

Ticket: #7486, #5278

Mesuré à `f0359a51c0`. Audité et jugé une ronde (AMENDER) ; les amendements sont dans le texte. Une seule PR porte les
deux tickets.

## 1. Le score de campagne (#7486)

### Inventaire

- Une jauge nommée (`src/data/jauges.json`, `src/engine/jauges.ts`) porte un score, sa base, ses facteurs et ses
  paliers à passifs. Aucun de ses porteurs n'est une partie. `Jeu.reputations` et `Jeu.ententes` sont des jauges
  tenues envers une faction, une par faction ; l'allégeance est un seul axe entre deux camps, et
  `2026-12-25-diplomatie.md` l'en a sortie.
- L'op `jauge` (`opJaugeDe`, `valeursDOp.ts:934`) la déplace, sur un combattant ou la coque seulement.
- `testMod` porte un DR sur la Sociabilité, sous `when: { kind: 'interlocuteur', groupes }`.
- La Popularité d'un lieu, l'autre score du ticket, est livrée (#7745).
- `mass-battle.json` compte déjà quatre lignes d'EERC 109 en points de Puissance : c'est la bataille de masse, l'autre
  façon de jouer le siège. L'option numérique est la jauge.
- La mémoire d'une bande s'échange par `MemoireDeCompagnie` (`etat.ts:936`, `partDesCles.ts:143`).
- Un Test qui connaît la fiche de l'autre partie (`adversaire`) n'en lit pas les Groupes : trois Carrières, quatre
  lignes de table et une Entreprise bornées à un Groupe ne jouent que si l'auteur redit `vsGroups`.

### Lots

1. **Porteur `campagne`**. L'état, `jauges`, vit dans `MemoireDeCompagnie` : `Jeu.jauges` pour la compagnie du groupe,
   `Compagnie.memoire.jauges` pour les autres. Ce porteur refuse la `cadence` et les facteurs à dés.
2. **Op du groupe `jaugeDeCampagne`** (`OPS_DU_GROUPE`, jouée une fois par `opsDuMonde.ts`) : un `delta` en formule, un
   `score`, ou un `facteur`, joués par `jouerLOpDeJauge` sur la compagnie du porteur du Flow.
3. **Condition `jaugeDeCampagne { jauge, paliers }`**, lue par `ctx.monde` au score de la compagnie évaluée, admise aux
   Conditions de carte (`compare` demande un acteur).
4. **Le siège est une jauge** : base 50, les Points de Victoire de la Couronne Rouge en plus, ceux de Diesdorf en moins ;
   son score est la différence que lit la table. Un palier de campagne sans effet ne se dit ni au journal ni au carnet :
   l'issue ne s'annonce pas d'avance.
5. **Passifs** : `passifsDesJaugesDuPersonnage` se généralise au porteur (jauges posées, nom du palier) ; le palier passe
   aux membres de la compagnie par `portes` (`transitionDuJeu.ts:238`).
6. **L'interlocuteur** : `porteeDuSujet` (`skills.ts:272`) lit les Groupes perçus (`groupesPercus`) de l'adversaire à
   fiche quand le Test n'en déclare pas ; sans personne en face, la Condition `interlocuteur` est fausse. Le Marchandage
   donne son marchand à fiche pour adversaire.
7. **Donnée** : `allegeance` et `siege-de-diesdorf` ; quatre Groupes de camp. Un interlocuteur vivant d'aucun des quatre
   camps est neutre. Les DR valent pour tout Test de Sociabilité, comme le dit le livre.
8. **Écran** : le carnet dit le palier d’une jauge posée et ses effets, comme la fiche d’un personnage.
9. Atlas et guide des règles.

### Preuves

L'op déplace le score et passe le palier ; le DR entre au Test face à chaque camp et face à un neutre, Commandement
compris, jamais sans interlocuteur ni sans jauge posée ; un camp dissimulé ne se lit pas ; la Condition ouvre une branche ;
le siège rend ses issues, la ligne « 40 à 49 » dans ses deux dénouements ; le journal n'annonce pas l'issue ; deux
compagnies tiennent deux scores ; la save relit le score et refuse un état mal formé ; un invité reçoit le score.

## 2. Les objectifs secrets (#5278)

### Inventaire

- `Objective.porteur` existe ; `setObjective` le tire de `porteurDuFlow`, donc jamais un héros du groupe.
  `porteurDeLaSorte` choisit déjà entre le héros et son groupe pour une Ambition.
- `when` solde l'objectif, `auSolde` joue sa suite, `montantAuSolde` le paie.
- En ligne, une bande ne reçoit que les objectifs qu'elle porte (`clesFiltrees`). En coop, l'instantané part entier et
  identique à chaque siège (`salon.ts:310`), fenêtre de choix et journal compris.
- Le choix par chacun existe : nœud `choix` à `chacunParmi`.

### Lots

1. **`Objective.secret`** et le champ `secret` de `setObjective`. Un objectif secret posé par le Flow d'un héros lui
   appartient ; sans héros, il est à la partie, et les seules autres bandes l'ignorent. `clearObjective` atteint aussi
   celui du héros porteur.
2. **Une lecture** `objectifsEnVue(s, siege)` : le secret d'un héros n'est vu que du siège qui le tient. Elle sert le
   carnet, qui montre désormais les objectifs des héros du groupe avec leur porteur, la scène et le récapitulatif.
3. **Vue du siège** : une projection pure de l'état, appelée par `salon.ts` avant `instantaneDeLaCoop`, ôte les secrets
   des autres de la pile et de l'archive, et tait leur choix dans les fenêtres ouvertes.
4. **Silence** : la pose, le solde, la ligne de paie et le titre de l'`auSolde` ne nomment pas un objectif secret.
5. **Effet `revelerLesObjectifs`** (`id` facultatif) : lève le secret, de la pile et de l'archive, et le dit à tous ;
   sous un tour de campagne, en fait du tour public. La fin de la partie le joue d'elle-même, et le récapitulatif dit
   alors les objectifs des héros.
6. Save : champ validé ; aucun secret hors de la `SaveGame`.

### Preuves

Une suite à deux sièges : chacun choisit ; l'instantané entier de l'un ne contient jamais ce que l'autre a pris ; la
Condition de l'un le solde sans le dire à l'autre ; la révélation le montre aux deux, par l'Effet et par la fin de la
partie. En ligne, le fait de la révélation atteint une bande qui ne voit pas l'autre.

## Hypothèses

- En coop, l'hôte tient la partie entière : le secret est celui des écrans, pas de sa machine.
- Les options offertes sont publiques ; ce que chacun prend ne l'est pas.

## Hors périmètre

- Les actes du tome 5 qui déplacent l'allégeance, le tour du siège, les portes scellées et les flagellants
  (6 + score) : contenu de #7461.
- La liste des objectifs secrets d'un projet et leurs récompenses : contenu du projet.

## Trouvé en route, corrigé dans le lot

- L'Animosité, le Préjugé et la Haine comptent dans un Test de dialogue face à la fiche du PNJ, sans `vsGroups` déclaré.
- Qui fait face (`contexteDuSujet`) se lit une fois, au montage du jet : pour chacun, en opposé, en secret et à l'aperçu
  des chances, comme pour le jet d'un seul.
- Une bande en ligne rend à la table les secrets révélés chez elle ; le bilan de la semaine range chez nous celui d'un des nôtres.
- La vue d'un siège tait tout ce qui posera un secret plus tard (`sansLesPoses` : suites, branches de Test, échéances), hors des
  options offertes à tous ; le titre d'une intrigue secrète se tait partout.
- Le vendeur d'un billet marchande sur sa fiche, comme un marchand, et la cible d'une intrigue fait face à qui la persuade :
  leurs Groupes et leurs Psychologies comptent.
- Un groupe anéanti révèle les secrets ; à plusieurs bandes, les siens seulement.
