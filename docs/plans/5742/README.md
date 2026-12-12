# L’interlude et le tour de combat de Malepierre dans le kit commun

Ticket: #5742

La [fondation](fondation.jpg) place les candidats face à la bande. Une fois la [compagnie constituée](compagnie.jpg), le recrutement rejoint les membres, les haltes sont à part et le menu donne accès à la cadence. Ouvrir la roue du menu de partie pour sauvegarder ou charger.

La [maquette approuvée le 3 décembre](https://github.com/MyEdO/game/issues/6286#issuecomment-7457031817) et la page construite sont comparées à 1280 × 720. La première image est une copie JPEG du PNG `interlude-interlude-en-ville` conforme au [registre](../../../hotes/godot/cibles/validees.json). La validation visuelle de la page reste ouverte.

| Maquette validée | Partie jouable |
| --- | --- |
| ![Interlude à Bögenhafen](maquette.jpg) | ![Revenus sélectionnés pour le chef de la bande](activite.jpg) |

## Rejouer le parcours

Lancer `npm run malepierre:construire && node scripts/recette/malepierre.mjs`. Le premier parcours exerce la fondation, la sauvegarde, une reprise en bataille et le retour à la bande. Le deuxième contrôle l’interlude à trois largeurs. Le troisième exerce la préparation et la [défense en paysage](defense-paysage.jpg) à 667 × 320.

Sur la page de recette construite avec `npm run malepierre:construire`, reprendre une bande de cinq membres, graine 12. Entrer au bourg, ouvrir l’interlude et résoudre les jets. Ouvrir puis quitter [l’échoppe](achats.jpg). Passer aux activités, sélectionner le deuxième membre dans le socle et ouvrir la banque. Ouvrir sa fiche, la fermer et vérifier que le dépôt lui appartient toujours. Sélectionner le chef à gauche, choisir Activités puis Revenus, recharger et vérifier le choix. Lire la perte annoncée avant de clore et retrouver la bande. Le test DOM est dans [page.test.ts](../../../projets/malepierre/suites/page.test.ts).

## Écarts à examiner

- Le bourg utilise le même dessin que la maquette. Les enseignes donnent accès aux services disponibles dans la partie. Les sept établissements nommés de Bögenhafen et leurs personnages appartiennent à son scénario.
- Le nombre d’activités est écrit avec la dotation de chaque membre. Le socle montre les portraits, blessures et bourses de la bande. Le montant annoncé sous les héros provient du devis de clôture et disparaît si la perte est nulle.
- Sur [mobile à 390 px](mobile.jpg), les cadres s’empilent et les choix défilent dans leur panneau. La capture montre le premier écran.
- La recette humaine des frictions du ticket reste ouverte. Dans la création, conserver le nom proposé ou saisir un nom puis valider. Avant la bataille, ouvrir [Rang au départ](formation-mobile.jpg) et choisir Devant ou Derrière pour chaque membre. Le second clic efface la consigne. Sans consigne, la formation initiale est conservée.

## Tour de combat manuel

La [maquette des raccourcis validée le 6 décembre](https://github.com/MyEdO/game/issues/6296#issuecomment-7465279251) et le premier tour de Malepierre sont comparés à 1280 × 720.

| Maquette validée | Partie jouable |
| --- | --- |
| ![Tour avec les raccourcis de la magicienne](tour-cible.jpg) | ![Premier tour manuel de la bande](tour.jpg) |

Sur la même bande, ouvrir le [menu de la partie](options.jpg), choisir Manuel, reprendre puis livrer la bataille. [Avant cette modification](tour-avant.jpg), il fallait faire défiler le panneau de droite pour terminer le tour. Le socle garde les actions principales visibles et range les autres offres sous Gestes. Les raccourcis vides de ce héros ne prennent aucune place. Le portrait indique les Blessures restantes et leur maximum. La fin du tour est indépendante du menu.

Réduire la largeur à [390 px](tour-mobile.jpg). Vérifier que le personnage actif reste dans le champ. Cliquer sur Fin du tour sans avoir dépensé l’action, vérifier la demande de confirmation, ouvrir et refermer Gestes, puis confirmer.

Le plateau et les portraits viennent de la partie. Le compteur du round et du tour occupe le coin gauche. La roue de droite réunit les options de combat et de son. Les commandes de lecture sont réservées au déroulement automatique et au visionnage. À gauche, l’ordre du tour affiche les deux camps et leurs Blessures. Sur téléphone, il se déplie sur demande. Lors d’une défense, les Blessures du héros concerné restent visibles au-dessus du plateau. La fenêtre de combat du kit présente l’assaillant et sa cible, les valeurs et les gestes disponibles à chaque étape. Au [tour adverse](tour-adverse.jpg), le socle indique le combattant actif. Voir aussi la [fenêtre à 390 px](jet-mobile.jpg).

| Avant le lancer | Résultat et choix |
| --- | --- |
| ![Jet caché](jet-cache.jpg) | ![Résultat du jet](jet-resolu.jpg) |
