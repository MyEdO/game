---
paths:
  - "**/*.test.ts"
  - "**/*.test.mjs"
  - "**/*.testkit.ts"
---

# Fixtures de test

- Un test DÉCLARE ses porteurs et ses entrées : `combattantDeTest` (`src/engine/combattantDeTest.testkit.ts`), une `FicheDeHeros` littérale passée à `heroDeFiche`, une entrée de fixture posée par le seam du registre lu à l'appel. Il ne dépend jamais d'une donnée éditable (`src/data/*.json`, prétirés compris) : ni `pretire(...)`, ni assertion qui nomme une entrée réelle et son contenu. Le paquet d'un jeu (campagne, carte) n'est jamais une fixture du commun (#4903). `user-arbitrage-tests-jamais-sur-donnee-data-driven`
- Un test qui a besoin d'une scène la CONSTRUIT : authoring ASCII (`src/noyau/monde/asciiMap.ts`) ou scénario sous `src/scenes/test-scenarios/`, jamais une scène qu'un jeu utilise. `user-arbitrage-tests-sur-scenes-dediees-jamais-sur-scenes-utilisees`
- Sur un dataset ou des scènes livrés, seules les gardes GÉNÉRIQUES sont licites : parse du schéma, références résolues, invariants joués sur TOUTES les entrées. Proscris le cardinal vivant d'un stock ou d'un magasin, la lecture d'un magasin partagé entre sessions (tmpdir, `.git/suivi`), la mutation en place d'un registre importé et la photographie d'une donnée éditable (murs, pièces, scènes). Un chiffre vivant va au message de diagnostic. La fidélité d'une transcription au livre se prouve par une sonde jouée au rendu, pas par un test committé.
