---
paths:
  - "projets/*/page.ts"
  - "projets/*/construire.mjs"
  - "projets/lustrie/skeggi-page.ts"
  - "projets/roguelite/src/main.ts"
  - "scripts/web/construire-une-page.mjs"
---

# Page web d'un projet

- Le projet fournit des données typées et les actions de jeu ; l'hôte monte la page, gère les événements du navigateur et interprète les choix ; le kit fournit les gabarits, les primitives et les styles. La page lit les projections de `src/hote`.
- **Montage** : un jeu de campagne par `pageDeCampagne` (`hotes/pions/pageDeCampagne.ts`), plusieurs campagnes au choix par `choixDeCampagne` (`hotes/pions/choixDeCampagne.ts`), un atelier par `pageDAtelier` ou `pageDAtelierDeVille` ; `hotes/ancien/` ne sert qu'à Grisefosse et à l'éditeur de campagne. Exemple le plus court : `projets/chroniques/page.ts`, qui importe sa partie et son contenu et les donne à `pageDeCampagne`.
- **Construction** : `construire.mjs` passe à `construireUnePage` (`scripts/web/construire-une-page.mjs`) la racine, la sortie, la façade, le point d'entrée, le titre et la clé de thème. Le thème édition sert aussi à la recette de l'éditeur.
- **Partie joueur** : la propriété facultative `joueur` en apporte le contenu. Elle a sa propre sauvegarde, et ses décisions ne modifient pas le monde en observation.
- **Ajouter une vue** : choisis la famille de page et fournis ses données, libellés, refus et actions. Zone manquante : étends le contrat de l'hôte et le gabarit (`hotes/kit/gabarits.ts`). Dessin neuf : la primitive et ses états vont à la planche (`hotes/kit/planche.ts`), les variations au thème commun.
- **Frontières** : un projet n'importe jamais le kit directement ni ne porte de feuille de style, de document HTML, de scène ou de thème local (`scripts/guards/lib/couches.mjs`). Vérifie séparément les gestes du projet et le rendu de l'hôte.
- **Recette du kit** : `node scripts/recette/kit-commun.mjs`, Chromium installé, construit les pages et joue les recettes que le fichier nomme ; il ne met pas à jour le registre des images validées.
