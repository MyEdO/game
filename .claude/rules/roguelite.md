---
paths:
  - "projets/roguelite/**"
---

# Projet roguelite (`projets/roguelite/`)

- Contrat commun : `.claude/rules/projets.md`. Ses manques du noyau vont sous l'épique #4899. Son hôte n'adapte que la présentation (achats par pas de +5, envoyés au noyau en Augmentations) et envoie au noyau ce qu'il attend. Fiche `user-arbitrage-roguelite-noyau-d-abord`
- Les lots sans fichier commun partent en même temps, en worktree isolé s'ils se croisent, chacun avec son budget ; un plantage ou une règle cassée en jeu se corrige aussitôt par un agent, sans attendre de feu vert. Fable ne reçoit que du dessin, sur un écran, avec un brief qui part de l'écran existant, jamais une correction ni de la plomberie. Fiche `user-arbitrage-roguelite-conduite-des-lots`
- Ses outils : `npm run roguelite:construire` (le jeu sous `dist/roguelite/`, ignoré par git) et `npm run roguelite:recette` (le lot de `projets/roguelite/recette/lot.mjs` sur cette construction, dans le Chromium épinglé, `npx playwright install chromium`) ; un script de `recette/` se lance seul pour l'écran touché. Un écran qui change repose sa référence d'images dans le même commit : `node projets/roguelite/recette/images.mjs <dossier> <partie-fixe.json> --poser`, après un premier `npm run roguelite:recette`, qui pose la partie fixe.
- La CI joue sa suite avec celle du dépôt, et sa construction puis son lot de recettes en file (job `roguelite-recette` de `.github/workflows/ci.yml`).
- Épique #4947 (label `projet:roguelite`) : le jeu arrêté, la publication de l'artefact, les lots et les arbitrages, en commentaires ou en fiche `user-arbitrage-roguelite-*`. Un lot part de « Le jeu tel qu'il est arrêté » de #4947.
- Sa composition (règles et modifications d'entrées) vit dans `JEU_DU_ROGUELITE` (`projets/roguelite/src/noyau/partie.ts`) ; ses offres (carrières, sorts, équipement, prix, adversaires) dans `projets/roguelite/src/jeu/valeurs.ts` jusqu'à #5218 ; un lecteur d'entrée reçoit le catalogue de la partie (`cat`) en paramètre. `projets/roguelite/CATALOGUE.md` se régénère par `npx tsx projets/roguelite/catalogue.ts` dans le commit qui change l'une ou les autres.
- Le roguelite est une page web hors de Godot : les règles des écrans Godot ne le visent pas, et la suspension de la recette web (fiche `user-doctrine-recette-web-suspendue-migration-godot`) vise l'interface web du jeu, pas lui. Sa recette navigateur est une preuve de ses lots visibles.
