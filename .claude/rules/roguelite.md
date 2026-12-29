---
paths:
  - "projets/roguelite/**"
---

# Projet roguelite (`projets/roguelite/`)

- Contrat commun : `.claude/rules/projets.md`. Ses manques du noyau vont sous l'épique #4899. Son hôte n'adapte que la présentation (achats par pas de +5, envoyés au noyau en Augmentations) et envoie au noyau ce qu'il attend. Fiche `user-arbitrage-roguelite-noyau-d-abord`
- Les lots sans fichier commun partent en même temps, en worktree isolé s'ils se croisent, chacun avec son budget ; un plantage ou une règle cassée en jeu se corrige aussitôt par un agent, sans attendre de feu vert. Le brief d'un dessin part de l'écran existant ; son modèle est celui de `.claude/skills/orchestrer-des-agents/calibrage.md`. Fiche `user-arbitrage-roguelite-conduite-des-lots`
- Ses outils : `npm run roguelite:construire` (le jeu sous `dist/roguelite/`, ignoré par git) et `npm test -- projets/roguelite` (sa suite).
- La CI joue sa suite avec celle du dépôt, et sa construction en file (job `pages` de `.github/workflows/ci.yml`).
- Épique #4947 (label `projet:roguelite`) : le jeu arrêté, la publication de l'artefact, les lots et les arbitrages, en commentaires ou en fiche `user-arbitrage-roguelite-*`. Un lot part de « Le jeu tel qu'il est arrêté » de #4947.
- Sa composition (règles et modifications d'entrées) vit dans `JEU_DU_ROGUELITE` (`projets/roguelite/src/noyau/partie.ts`) ; ses offres (carrières, sorts, équipement, prix, adversaires) dans `projets/roguelite/src/jeu/valeurs.ts` jusqu'à #5218 ; un lecteur d'entrée reçoit le catalogue de la partie (`cat`) en paramètre. `projets/roguelite/CATALOGUE.md` se régénère par `npx tsx projets/roguelite/catalogue.ts` dans le commit qui change l'une ou les autres.
- Il n'est plus maintenu (Clément, 2026-12-29 : « Ces contrôles d écran de l enfer alors que roguelite n est plus maintenu ») : aucun contrôle d'écran ne le garde, sa suite et sa construction seules.
