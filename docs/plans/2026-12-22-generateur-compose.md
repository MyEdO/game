# Générateur composé en catalogue, sortie « PNJ » (#7489, fiche 42)

Ticket: #7489

Plan du 2026-12-22, branche `chantier/7489`, jugé et audité le même jour. Livre la fiche 42 ; débloque la fiche 01 de #7489 et la fiche 30 de #7495.

## But et critère de fini

Une entrée de catalogue décrit une suite d'étapes. Chacune tire une table, garde son résultat sous un nom, et peut lire
une étape antérieure pour son modificateur ou pour choisir sa table. L'entrée déclare sa sortie. Fini quand la DoD de la
fiche (commentaire 7957603737 de #7489) est tenue par des tests.

## Ce qui existe et sert tel quel

- Registre des tables tirables : `tableStepDef` (`src/noyau/cascade.ts`). Y sont déjà les tables de `tables.json` à
  `enjeu` et rangées à `id` (`tablesDeLOperation`, `src/noyau/combatEffects.ts`), les Tableaux des Races
  (`especesAleatoires`, LDB 04 l.93-101) et des Carrières, une table par colonne (`carrieresAleatoires`, LDB 05
  l.214-299), déclarés par `src/noyau/creation/creationEnCours.ts`.
- Lecture pure d'une table : `roulerDe` et `lireLaTable` (`cascade.ts`, à exporter), sous la def que rend
  `tableStepDef(id, cat)`, avec `mod`, `clamp: 'plage'` et dé posé.
- Porte des jets : `tableStep` à `worldOwner`, `openSequence`, applier de `TABLES.appliers`, suite du Flow tenue par
  `meta.differeLaSuite`. Patron joué : `ouvrirLaDecouverte` (`src/noyau/sites.ts`), dés en chaîne :
  `operationsDuMondeDe` (`combatEffects.ts`).
- `species.refCareer` (colonne de carrières) et `species.profilStandard` (profil du bestiaire).
- PNJ de scène à parcours : `SceneEntity.creature`, `.appearance`, `.carrieres`, jugés par `refusDuPnjDeCarriere`. Son
  nom et ses détails se tirent déjà sur son id (`sceneNpc.ts`).
- Geste d'atelier sur le personnage sélectionné : `troupe` (`src/noyau/edition/session.ts`, `src/hote/editeur.ts`).

## Ce qui naît

1. **Lecture d'une étape** `{ etape, parRangee: { <rangée>: valeur } }` : la valeur que donne une étape antérieure, rangée par
   rangée. Une seule forme pour le modificateur d'un dé, le Niveau et le sexe d'un PNJ ; elle vaut pour toute table, et la
   rangée de `tables.json` ne change pas de forme.
2. **Dataset `src/data/generateurs.json`** (`entite`, type `generateur`, exposé au Compendium) :
   `{ id, label, source | maison, etapes: [{ id, label, tirage, mod? }], sortie }`.
   - `tirage` : `{ sur: 'table', table }`, une référence typée (`refTypee`) à `tables.json` ou aux Tableaux des Races
     (`especesAleatoires`, type neuf de `ref.ts`) · `{ sur: 'selon', etape, tables: { <rangée>: table } }` (la table dépend
     d'une étape antérieure) · `{ sur: 'carrieres', etape }` (colonne `refCareer` de l'espèce tirée).
   - `mod` : une lecture d'étape, à valeurs entières, dé effectif ramené dans la plage de la table (`clamp: 'plage'`).
   - `sortie` : `{ genre: 'pnj', espece, carriere, niveau, sexe }`, les deux premiers l'id d'une étape, les deux autres
     une lecture d'étape (1 à 4 ; `sexeSchema`) · `{ genre: 'affaire' }`.
   - Refusé au chargement : table, étape ou rangée citée absente ; étape lue qui n'est pas antérieure ; `selon` qui ne
     couvre pas chaque rangée de l'étape lue ; table non tirable (sans `enjeu` ou sans ids) ; sortie dont l'étape ne rend
     pas la sorte voulue (espèce à `profilStandard` et `refCareer`, carrière). Le jugement se passe du jeu branché : `issueDeTable` et les
     collections, jamais `tableStepDef`.
3. **Tirage durable** `{ generateur: { id }, des: { <étape>: dé naturel } }`, un schéma partagé : champ facultatif
   `tirage` d'une entité de scène et d'un objectif (`Objective`). Il s'écrit dans la partie avec la sortie.
4. **Cœur pur `src/noyau/generateur.ts`** : `tirer(gen, rng, cat, des?)` rend `{ des, rangees }`, les rangées toujours
   relues des dés au catalogue `cat` (jamais celui du processus : une table de projet compte). `relancer(gen, des, etape,
   rng, cat)` ne change que ce dé : les autres étapes gardent le leur, relu sur la table que l'étape relancée leur donne.
   `avecLePnj(ent, gen, tirage, cat)` rend l'entité réécrite, ou sa faute : `creature`, `appearance.species` et `.sex`,
   `carrieres`, `tirage` ; les autres corps en partent (`statblock`, `presetId`, `heros`, `vehicule`, `engin` : la liste
   d'auteur existante, `PROFILS_D_AUTEUR`, exportée et non recopiée), avec `combat.gabarits`, la tenue et les choix de
   carrière ; place, nom d'auteur, dialogue, faction et marchand restent. La
   carrière tirée passe par `carriereSousLEdition` ; le résultat est jugé par `refusDeLEntite` avant d'être posé. Les
   lots B et C l'appellent.
5. **Effet de scène `engendrer`** `{ type, generateur: { id }, entityId? }`, `entityId` (`ref(PERSONNAGES_DE_LA_SCENE)`) exigé par une sortie « PNJ » et
   refusé par une autre. Une étape de table par étape du générateur, à la porte des jets, chacune poussée pendant
   l'applier de la précédente (jamais rendue par `insert`, qui rejouerait la suite du Flow trop tôt), d'id
   `idDansLaSequence`, tenant `meta.differeLaSuite`, les dés relus sur les étapes sœurs (`desDeLaGrappe`), chaque
   rangée dite au journal par `rangeeCommune`, l'enjeu propre au générateur. La dernière
   écrit la sortie :
   - `pnj` : `avecLePnj` sur l'entité, sa fiche gardée oubliée par un seul geste, extrait de
     `combatPlacement.ts` (`fichesDesPnj` et `pnjsHeberges`). Refusé, et dit, si l'entité est absente, en
     bataille ou hébergée (`pnjsHeberges`), à l'ouverture comme à la dernière étape (`entreeDeConsequencePerdue`) ;
   - `affaire` : un objectif d'id du générateur, à son titre, dont le texte dit chaque étape et son résultat
     (`poserLObjectif`), que l'Effet `clearObjective` solde.
6. **Geste d'éditeur** sur le personnage sélectionné : « Tirer » d'un générateur à sortie « PNJ » ; sur une entité à
   `tirage`, « Relancer » une étape, et « Figer », qui retire `tirage`. Tout est au document, donc à l'historique. L'écriture
   passe par `sceneAvecLEntite`. La graine d'un dé se dérive (`fluxDerive`, `hashSeed`) de l'entité, du générateur et des dés en place.
7. **Données livrées** : `pnj-de-l-empire` = Races aléatoires (`races-ldb`, LDB 04 l.91-101), Carrières aléatoires de la
   colonne (LDB 05 l.204-299), Niveau (1d6 : 1, 1, 2, 2, 3, 4), Sexe (1d2). Les deux dernières tables sont taguées
   `maison` : la valeur du Niveau est celle déjà arbitrée pour l'atelier (`NIVEAUX_DU_HASARD`, MyEdO/game#5817).
8. **Scénario de test** : un PNJ sans carrière dont le dialogue joue `engendrer`.

## Choix d'ingénierie, révisables

- La sortie « établissement » naît avec la fiche 01, son premier lecteur. « affaire » est la seconde sortie, jouée par le
  générateur à quatre étapes des tests.
- « Avec sa graine » : le dé naturel de chaque étape dit plus que la graine, puisqu'il permet de relancer une étape seule.
- L'atelier des PNJ garde son propre tirage (`tirageDuHasard`, #7426, #7427, #7504, #7507) ; seul son Niveau se lit
  désormais dans la table livrée ici, et la constante `NIVEAUX_DU_HASARD` part.
- Le remaniement du contremaître reste à la PR #7479, qui le joue déjà par des ops de Flow.

## Lots

| Lot | Fichiers | Preuve |
|---|---|---|
| A. Donnée et cœur pur | `defs/generateurs.ts`, `grammaire/ref.ts`, `generateurs.json`, `tables.json` (2 tables), `src/data/index.ts`, `overrides.ts`, `donnees.manifest.json`, Codex (`registry.ts`, `fr.ts`), `defs-scenes/scene.ts` (`tirage`), `cascade.ts` (export), `src/noyau/generateur.ts`, `projets/atelier-pnj/atelier.ts` (Niveau) | fixture à quatre étapes (`selon`, `mod`) : même graine, même sortie ; relance d'une étape ; refus au chargement ; deux cœurs d'édition ; table de projet ; entité à autre corps |
| B. En jeu | `defs-scenes/effets.ts`, `src/noyau/engendrer.ts`, `pendings.ts`, `tablesDuJeu.ts`, `combatEffects.ts` (registre), `etat.ts` (`Objective.tirage`), `stakes.json`, `fr.ts`, scénario | cascade jouée, dé posé, suite du Flow après la dernière étape, sauvegarde au milieu et à la fin, PNJ en bataille ou hébergé refusé, sortie « affaire » |
| C. Éditeur | `edition/session.ts`, `src/hote/editeur.ts`, `CONTRAT.md`, `fr.ts` | tirer, relancer, figer, annuler ; refus d'un geste non offert |

B et C partent de A et sont disjoints (`fr.ts` excepté, sections séparées). Clôture : vocabulaire régénéré, typecheck,
tests du périmètre, `npm run docs:check`.
