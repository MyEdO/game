---
paths:
  - "projets/**"
---

# Projets (`projets/<nom>/`)

- Un projet (un jeu ou un outil) est une zone fermée de `COUCHES` : aucune autre zone ne l'importe, il n'importe aucun autre projet, et il lit le noyau par sa porte (`src/noyau/index.ts`), `src/hote` et les affichages que sa ligne déclare. Ses ouvertures ne font que décroître (`scripts/guards/ouvertures-des-projets.mjs`, #5198). Aucun projet n'est principal.
- Il naît par `npm run ops:projet -- <nom> --epique <N>` (`scripts/ops/projet.mjs` : point d'entrée, recette, ligne de `COUCHES` sans ouverture, rangée de `docs/architecture.md`, règle `.claude/rules/<nom>.md`), après l'inventaire de ses besoins confronté à `docs/primitives.md` et `docs/vocabulaire-mecanique.md`. Sa `SaveGame` est son seul état durable : aucun état de jeu à côté de celui du noyau (#5197).
- Un lot du projet n'écrit que sous son dossier. Toute action de jeu et toute machinerie vivent au noyau : une couture qui manque va en ticket `projet:noyau`, soldé sur son propre `chantier/<N>` avec les preuves du jeu, et y entre par sa forme générique, en étendant le verbe, l'op ou le sélecteur qui la couvre en partie, jamais par un cas propre au projet (fiche `user-doctrine-noyau-generique-besoins-des-projets`). La capacité née au noyau migre tous ses consommateurs et supprime leurs copies dans le même chantier : aucune demi-migration, aucune boucle provisoire dans le projet en l'attendant (#5197, règles 2 et 5).
- Une règle de jeu reste au noyau et au `Source/`. Prix, paliers, sélections, rythme, cartes et rencontres d'un projet sont des valeurs d'adaptation de la couche scénario du credo : décidées et tracées sur l'épique du projet et au ticket du lot, jamais une règle optionnelle du noyau ni une cérémonie d'arbitrage.
- Un projet compose son jeu sur la bibliothèque commune : ses règles maison et son catalogue (`composerLeJeu`, `src/hote/catalogue.ts`, #4919), son contenu propre entrera aux schémas de la base sous sa source par le livre du projet (#5218). Il ne recopie aucune donnée de la base.
- Sa suite et son typecheck sont ceux du dépôt : `npm run test:perimetre` et `npm run typecheck:fast` le prouvent comme tout code ; sa suite seule se joue par `npm test -- projets/<nom>`. Une construction ou une recette propre au projet a son script (`<nom>:construire`, `<nom>:recette`), joué par un run de la CI ; sa page web se construit par `construireUnePage` (`scripts/web/construire-une-page.mjs`), lue par l'exception `outillage` de sa ligne de `COUCHES`.
- Où vit quoi : le jeu arrêté, ses lots (label `projet:<nom>`) et les arbitrages de l'utilisateur, verbatim datés, sur l'épique du projet que nomme sa règle ; sa conception dans son dossier ou au ticket. La règle `.claude/rules/<nom>.md` ne garde que ce qui lui est propre.
