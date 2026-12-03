---
paths:
  - "projets/chroniques/**"
---

# Projet chroniques (`projets/chroniques/`)

- Contrat commun : `.claude/rules/projets.md`.
- Épique #5580 (label `projet:chroniques`).
- Ses outils : `npm run chroniques:construire` (la page d'observation sous `dist/chroniques/`, ignoré par git, jouée par le job `roguelite-recette` de la CI) et `npm test -- projets/chroniques` (sa suite).
- Sa carte du Reikland, ses lieux, ses routes, son décor et la scène de rencontre de chaque lieu : son paquet MANUSCRIT `projets/chroniques/chroniques-projet.json` (#5631), qu'ouvre `partie.ts` par `campagneDuPaquet` et `paquetDuJeu`.
