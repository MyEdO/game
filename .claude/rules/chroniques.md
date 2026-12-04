---
paths:
  - "projets/chroniques/**"
---

# Projet chroniques (`projets/chroniques/`)

- Contrat commun : `.claude/rules/projets.md`.
- Épique #5580 (label `projet:chroniques`).
- Ses outils : `npm run chroniques:construire` (la page d'observation sous `dist/chroniques/`, ignoré par git, jouée par le job `roguelite-recette` de la CI) et `npm test -- projets/chroniques` (sa suite).
- Son seul affichage est sa page : la carte du monde dessinée par `pions` (`hotes/pions/carte.ts`), dans le kit. Aucune entrée Godot (#5737).
- Sa carte du Reikland, ses lieux, ses routes, son décor, ses compagnies de départ, la scène de rencontre de chaque lieu et la scène de route : son paquet MANUSCRIT `projets/chroniques/chroniques-projet.json` (#5631), sa seule campagne, que remet son contenu (`contenu.ts`) à sa partie (`partie.ts`, `paquetDuJeu`).
- Son temps ne passe que par le tour de campagne (`jouerLeTourDeCampagne`, `src/hote/tour.ts`), sous le profil et le réglage du tour que déclare `contenu.ts` (#5585).
