---
paths:
  - "projets/atelier-pnj/**"
---

# Projet atelier-pnj (`projets/atelier-pnj/`)

- Contrat commun : `.claude/rules/projets.md`.
- Épique #5743 (label `projet:atelier-pnj`), qui porte les arbitrages de l'utilisateur, verbatim datés, et la publication.
- Un outil sans partie : un PNJ de l'atelier est une entité personnage du schéma de Scène ; la page n'écrit que l'entité et montre toujours la fiche que rend le noyau (`ficheEditee` puis `ficheDuCombattant`), ou ses fautes (`fautesDeLEntite`), par sa façade `atelier.ts`. Aucune règle de jeu dans la page.
- Ses outils : `npm run atelier-pnj:construire` (sa page, `page.ts`, sous `dist/atelier-pnj/`, ignoré par git, jouée par le job `roguelite-recette` de la CI ; chaque fichier construit sous 16 Mo) et `npm test -- projets/atelier-pnj` (sa suite).
- La page se publie en artefact claude.ai, avec ses fichiers, à la même URL que l'atelier d'origine, sur accord de l'utilisateur seulement.
