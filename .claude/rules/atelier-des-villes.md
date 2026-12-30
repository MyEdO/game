---
paths:
  - "projets/atelier-des-villes/**"
  - "scripts/recette/pilote-atelier-des-villes.mjs"
---

# Projet atelier-des-villes (`projets/atelier-des-villes/`)

- Contrat commun : `.claude/rules/projets.md`.
- Épique #7142 (label `projet:atelier-des-villes`).
- Un outil sans partie : la page trace le bâti d'une ville de `src/scenes/villes/` par les opérations du noyau que sa façade `atelier.ts` passe à la porte `hotes/pions/pageDAtelierDeVille.ts` (types par `src/hote/traceDeVille.ts`). Aucune règle de jeu, aucune ville en dur : la page prend `?ville=<id du document>`, sans défaut, et liste les villes servies sans elle.
- Ses outils : `npm run atelier-des-villes:construire` (sa page sous `dist/atelier-des-villes/`, ignoré par git, jouée par le job `roguelite-recette` de la CI) et `npm test -- projets/atelier-des-villes` (sa suite).
- Le plan du livre n'entre jamais au dépôt public ni dans la page publiée : seule une construction locale le dépose, par `-- --plan-local=<png>`. Sans lui, la page s'ouvre sans fond.
- La page lit et écrit la ville au dépôt que sert `node hotes/godot/servir.mjs --web dist/atelier-des-villes --depot <racine>` (`--depot=.` : la ville du dépôt) ; sans dépôt servi, elle n'enregistre rien.
- « Signaler un problème » emporte la ville telle qu'elle est tracée, dépôt servi ou non : `npm run signalement:rejouer -- <fichier>` l'écrit à côté (`<fichier>.ouvrage.json`), à poser en `src/scenes/villes/<id>.json` d'une copie du dépôt, servie par `--depot`.
- Un lot de tracé se joue par `node scripts/recette/pilote-atelier-des-villes.mjs --ville=<id> --depot=<racine> [--remplacer] <lot.txt>` (format en tête du pilote). Ses lignes `*` jouent le volet « Intérieur » (`pilote-atelier-dedans.mjs`) ; un échec laisse `echec.png` dans `--sortie`. Une preuve passe une copie, jamais `--depot=.`.
- `--remplacer` recrée les emprises du lot depuis le lot seul : une emprise présente ornée depuis l'Atelier (ajouts, portail, intérieur) le refuse, et se corrige dans l'Atelier. Un îlot tracé avant l'écriture directe se corrige aussi dans l'Atelier, jamais en rejouant son lot.
- Une maison à ossature en bois (`ossatureBois`) ne porte pas de cheminée (`cheminee: false`), sauf exception voulue, vue dans « Voir en 3D ».
- Le volet « Intérieur » écrit les `batiments` du secteur (`src/data/schemas/grammaire/batiment.ts`) et montre le plan que la 3D lit : une maison sans intérieur décrit garde ses escaliers calculés. Un signalement (pièce ou niveau que rien n'atteint) n'empêche pas d'enregistrer ; un refus, si. Une pièce de cave se trace aussi hors de la façade, et se voûte ; l'outil Couloir trace un souterrain par son axe et sa largeur ; une porte se dérobe derrière une bibliothèque pour une de ses deux pièces. #7949
- Son outil « Poser ce meuble » écrit les `decors` du secteur : dos au mur le plus proche, déplacé et tourné par ses deux poignées (`src/noyau/edition/meublesDuTrace.ts`) ; au rez-de-chaussée, la rue autour de la maison le reçoit aussi. Un meuble devant une porte ou dans un conduit, et un foyer sans conduit, se signalent (`src/noyau/monde/batiment/meubles.ts`), ici comme dans les essais des villes. #7260
- « Réunir » rassemble deux maisons mitoyennes en un bâtiment ; « Ouvrir un mur » fait du bord commun de deux pièces une ouverture, puis un garde-corps, puis une arcade sur ses piliers, puis de nouveau un mur. #7949
- Un marcheur fait 0,36 m de rayon : garder 0,61 m entre une façade et l'axe d'une volée, le pied, la tête ou une porte, et 0,6 m de recul devant chacun ; passage libre, 0,75 m ou plus. Un décor adossé ne se hausse au-dessus du plafond qu'une fois tracé le vide de l'étage ; une suspension demande plus de 3,2 m sous plafond, ou un vide. Chaque valeur d'un ajout est contrôlée dès qu'elle est réglée : une fenêtre reçoit `w`, `h`, `y`, puis `cote`, puis `x`. #7949
