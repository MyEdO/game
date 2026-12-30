# Faire un écran

Tout écran d'un jeu ou d'un outil se compose des **pièces en scène** du kit (`hotes/kit/`, fichiers en `*DeScene.ts`,
classes `gs-…`). Un écran neuf n'a pas d'autre modèle, et n'écrit ni balise ni style chez lui.

## Trois couches

1. **Le projet** (`projets/<nom>/`) fournit des données et des mots, jamais de disposition : sa partie, ses réglages, ses
   verbes. `Bouton`, `Ligne` et `Entite` (`src/hote/elements.ts`) les portent.
2. **L'hôte** (`src/hote/`, puis `hotes/pions/`) en fait la vue d'un écran (`VueDe…`), monte la page et joue les gestes.
3. **Le kit** (`hotes/kit/`) dessine cette vue. Il n'importe que des types de `src/hote`.

## Choisir sa page

| Ce que l'on fait | Point de départ |
|---|---|
| Un jeu avec sa partie | `pageDeCampagne` (`hotes/pions/pageDeCampagne.ts`), ses mots, ses touches et sa barre dans `enScene` ; exemple complet : `projets/malepierre/page.ts` |
| Un outil qui liste, ouvre et règle des personnages ou des rencontres | `pageDAtelier` (`hotes/pions/pageDAtelier.ts`) ; exemple : `projets/atelier-pnj/page.ts` |
| Un autre outil | sa page à `hotes/pions/`, composée des pièces ci-dessous |

Le projet construit sa page par `construireUnePage` (`scripts/web/construire-une-page.mjs`), au thème `campagne` ou, pour un
outil, `atelier`. Tout autre dossier d'écrans que `hotes/kit` et `hotes/pions` lui est refusé à l'import et à la construction.

## Écrans déjà faits

Avant d'en dessiner un, chercher celui qui montre déjà la même chose. Chacun est une fonction du kit, qui reçoit sa vue.

| Écran | Fichier du kit |
|---|---|
| Le lieu en plein écran, la conversation, la barre au pied | `grandeScene.ts` |
| La carte où l'on choisit où aller, la fiche d'un lieu à droite | `citeDeScene.ts` |
| Une fiche de personnage, ses onglets, la chose pressée à droite | `ficheDeScene.ts` |
| Le groupe debout, celui que l'on choisit à droite | `compagnieDeScene.ts` |
| Un comptoir : rayons, chose choisie, panier | `comptoirDeScene.ts` |
| Un lieu tenu, ses services par onglet | `domaineDeScene.ts` |
| Un commerce de lieu, des soins, une nuit, une taverne, un métier | `commerceDeScene.ts`, `soinsDeScene.ts`, `nuitDeScene.ts`, `taverneDeScene.ts`, `metierDeScene.ts` |
| Une réserve et ce que l'on peut en faire | `reserveDeScene.ts` |
| Un choix qui attend | `fenetreDeScene.ts` |
| Un jet | `jetDeScene.ts` |
| Une route, ses rencontres et ses étapes ; la carte du monde | `routeDeScene.ts`, `carteDuMondeDeScene.ts` |
| Un moment en plein écran | `momentDeScene.ts` |
| Un bilan, une semaine, un départ | `bilanDeScene.ts`, `semaineDeScene.ts`, `departDeScene.ts` |
| Un carnet, un récit | `carnetDeScene.ts`, `recitDeScene.ts` |
| Le combat | `combatDeScene.ts` |
| Des rencontres à régler | `rencontreDeScene.ts` |
| Créer un personnage, une bande, choisir un niveau | `creationDeScene.ts`, `personnageDeScene.ts`, `fondationDeScene.ts`, `niveauDeScene.ts` |
| L'accueil d'un jeu, une partie en ligne, le choix d'une faction | `accueilDeScene.ts`, `enLigneDeScene.ts`, `factionDeScene.ts` |
| Le menu, les options, les sauvegardes, un signalement | `menuDeScene.ts`, `optionsDeScene.ts`, `signalementDeScene.ts` |
| Un registre que l'on filtre, le Compendium | `registreDeScene.ts`, `compendiumDeScene.ts` |
| Une page d'essai : des cartes par groupes, que l'on cherche | `plancheDeScene.ts` |

## Pièces

`hotes/kit/piecesDeScene.ts` les porte toutes : `panneauDeScene` (le panneau à liseré), `appelDeScene` (le grand bouton, son
prix au bout), `carteDeScene`, `ligneDeScene` et `listeDeScene` (ce qui se choisit), `outilsDeScene` et `barreDeScene`,
`ongletsDeScene`, `tuileDeScene`, `pucesDeScene`, `curseurDeScene`, `reglageDeScene`, `rechercheDeScene`, `bourseDeScene`,
`gainsDeScene`, `peinture` (l'icône peinte).

- Une somme : `argentEnPieces` (`hotes/kit/argent.ts`).
- Une touche ou un outil du pied : `COMMANDES` (`hotes/kit/commandes.ts`), où une icône hors du registre ne se compile pas.
- Une icône : son dessin peint naît à `hotes/pions/objetsPeints.ts` ou `hotes/pions/signesPeints.ts`.
- Le détail : au survol (`data-bulle`, `hotes/kit/survols.ts`), jamais en phrase permanente.

## Ajouter

1. Une pièce qui manque s'ajoute à `piecesDeScene.ts`, ses états à la planche (`hotes/kit/planche.ts`), et tout écran la reçoit.
2. Un écran qui manque : sa fonction dans un fichier `<sujet>DeScene.ts` du kit, sa vue typée, son entrée à la table `Gabarits`
   (`hotes/kit/gabarits.ts`) que `monterLeGabarit` lit, puis sa pose (`poserLEcran`, `hotes/kit/pose.ts`).
3. L'écran se regarde construit, à 1280 × 720 et à 390 × 844, à côté d'un écran déjà fait (`.claude/rules/maquettes.md`).
