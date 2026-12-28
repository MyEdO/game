---
paths:
  - "src/engine/**"
  - "src/noyau/**"
---

# Moteur et flux du noyau

- Avant d'ajouter un champ, un drapeau ou une capacité à une op ou à une entité, lis ses champs : lequel le dit déjà ? Un drapeau ou une capacité neuve est suspect par défaut. Un cas propre à un porteur d'un concept général est un trou de socle à remonter, jamais une garde de donnée. `src/engine/ops.ts`, `docs/vocabulaire-mecanique.md`
- Mesure une duplication à une question : un appelant peut-il VIOLER l'invariant ? Si oui, extrais la primitive ET retire le geste optionnel qui permettait la faute (le paramètre devient la valeur déjà résolue, la fonction ne re-tire rien). Fiche `user-doctrine-verrou-par-construction`
- Porte un système combat-only hors combat en rendant `battle`-nullable le flux EXISTANT, jamais par un flux parallèle ; un fichier dédié n'est admis que s'il ne réutilise que des résolveurs purs, sans logique d'effet à copier : `actorIn`/`inBattleId`, `touchActors`, sortie unique `finishPlayerAction`. `src/noyau/monde/combatants.ts` `src/noyau/combatOrParty.ts` `src/noyau/combat/registre.ts`
- Un adversaire ou un participant est une ENTITÉ À FICHE (compétences, effets, bourse, États) ; une valeur nue n'est qu'une forme SUPPLÉMENTAIRE pour les figurants, jamais la seule. Une valeur nue trouvée à sa place se résorbe dans le chantier courant (#1318).
- Portée, adjacence, empreinte et surbrillance d'un cavalier se mesurent sur la géométrie de sa MONTURE ; un résultat nul ferme la cascade d'attaque. `combatGeomOf` `attackGeomOf` (`src/noyau/mount.ts`)
- Perdent leur tour propre (`sansTourPropre`, `src/noyau/mount.ts`) la bête attelée sans dressage de guerre et, au cœur 4e seul, la monture chevauchée Nerveuse ou sans ce dressage. LDB 14 l.182 ; AA 09 l.44-46 ; CRB 115 l.274 ; SWC 05 l.157
- Un payload d'op typé (`DETTE_OPS`) porte ses références EMBOÎTÉES `{ id }`, jamais à plat : `comptes:plage` refuse la référence à plat. #1468
- Tout dé entre par la porte unique des jets (`openRoll`, `src/noyau/rollSeam.ts`), qui décide seule de sa surface : l'objet choisit la porte (un Test, celle de Test ; tout autre dé, table et dispersion compris, celle de dé de monde), jamais le site. Seule varie la forme mécanique (mono ou multi, table, dé posable), dérivée de la requête ; aucune taxonomie ni exemption (« magnitude », « auto-résolu », « pureté du moteur », « invariance RNG », « journalisé suffit »), et un dé hors porte est une dette. Fiches `user-doctrine-forme-canonique-unique-jets`, `user-arbitrage-de-de-monde-affiche-comme-un-critique`
- Un effet, une conséquence ou une valeur de règle se déclare au champ de donnée qui la porte (`docs/vocabulaire-mecanique.md`, `src/data/schemas/`), lu par une couture générique ; un `if (id === …)` porteur de règle est un défaut à résorber. Fiche `user-doctrine-maximum-data-driven`
- Une primitive n'est un modèle qu'après avoir tourné en jeu, quel que soit son nombre d'usages ; sinon un lot de vérification (registre, donnée, résolution, moteur, UI, recette) passe avant d'empiler dessus. Réparer un socle migre ses porteurs. Fiche `user-doctrine-socle-non-joue-reparer-emmene-ses-porteurs`
- Un navire est un combattant (coque à Blessures, reddition, prise) : une lacune navale (cible de `GameOp` ou de miracle, fiche d'unité, bandes de portée) se câble sur ce modèle, sans rouvrir la direction. Fiche `user-arbitrage-navires-combattants`
- La barre déduite s'écrit une fois dans le héros (`Combatant.barre`, `materialiserLaBarre`) par la seule porte `poserDansBarre` : une entrée jamais posée (`connues`) va au premier rang libre, vider laisse un trou (`null`), poser une entrée déjà rangée échange les deux cases, rien ne glisse. `src/noyau/dispositionConsole.ts`. Fiche `user-arbitrage-barre-materialisee-et-sans-pages`
