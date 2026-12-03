---
paths:
  - "projets/chroniques/**"
---

# Projet chroniques (`projets/chroniques/`)

- Contrat commun : `.claude/rules/projets.md`.
- Épique #5580 (label `projet:chroniques`).
- Ses outils : `npm run chroniques:construire` (la page d'observation sous `dist/chroniques/`, ignoré par git, jouée par le job `roguelite-recette` de la CI), `chroniques:recette` (son lot, `projets/chroniques/recettes/lot.mjs`, qui joue en natif sur son entrée du pont `godot.ts`, en rendu réel avec `-- --rendu`, le parcours `carte` de `hotes/godot/recette.mjs` : la carte du monde du Reikland dans Godot, capturée sous `dist/chroniques-recettes/carte/`, job `jeu-de-role-recette` de la CI) et `npm test -- projets/chroniques` (sa suite).
- Sa carte du Reikland, ses lieux, ses routes, son décor et la scène de rencontre de chaque lieu : son paquet MANUSCRIT `projets/chroniques/chroniques-projet.json` (#5631), sa seule campagne, que remet son contenu (`contenu.ts`) à sa partie (`partie.ts`, `paquetDuJeu`) et à son entrée du pont (`godot.ts`).
