# L’interlude de Malepierre dans le kit commun

Ticket: #5742

La [maquette approuvée le 3 décembre](https://github.com/MyEdO/game/issues/6286#issuecomment-7457031817) et la page construite sont comparées à 1280 × 720. La première image est une copie JPEG du PNG `interlude-interlude-en-ville` conforme au [registre](../../../hotes/godot/cibles/validees.json). La validation visuelle de la page reste ouverte.

| Maquette validée | Partie jouable |
| --- | --- |
| ![Interlude à Bögenhafen](maquette.jpg) | ![Revenus sélectionnés pour le chef de la bande](activite.jpg) |

## Rejouer le parcours

Sur la page de recette construite avec `npm run malepierre:construire`, reprendre une bande de cinq membres, graine 12. Entrer au bourg, ouvrir l’interlude et résoudre les jets. Ouvrir puis quitter [l’échoppe](achats.jpg). Passer aux activités, sélectionner le deuxième membre dans le socle et ouvrir la banque. Ouvrir sa fiche, la fermer et vérifier que le dépôt lui appartient toujours. Sélectionner le chef à gauche, choisir Activités puis Revenus, recharger et vérifier le choix. Lire la perte annoncée avant de clore et retrouver la bande. Le test DOM est dans [page.test.ts](../../../projets/malepierre/suites/page.test.ts).

## Écarts à examiner

- Le bourg utilise le même dessin que la maquette. Les enseignes donnent accès aux services disponibles dans la partie. Les sept établissements nommés de Bögenhafen et leurs personnages appartiennent à son scénario.
- Le nombre d’activités est écrit avec la dotation de chaque membre. Le socle montre les portraits, blessures et bourses de la bande. Le montant annoncé sous les héros provient du devis de clôture et disparaît si la perte est nulle.
- Sur [mobile à 390 px](mobile.jpg), les cadres s’empilent et les choix défilent dans leur panneau. La capture montre le premier écran.
- La recette de l’ensemble des phases et le relevé des frictions du ticket restent à terminer.
