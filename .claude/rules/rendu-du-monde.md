---
paths:
  - "hotes/immersion/**"
  - "hotes/pions/**"
  - "src/noyau/monde/aretes.ts"
  - "src/noyau/monde/volume/**"
  - "src/noyau/lumiereDeLaScene.ts"
---

# Rendu du monde

- **La grille est la vérité du système, le rendu est continu** (fiche `user-doctrine-grille-verite-systeme-rendu-continu`) : la grille porte portées, murs et déplacement. Brouillard, teinte de visibilité, lumière et ambiance s'échantillonnent par sommet, frontières fondues : la bavure sur la case voisine est voulue, et aucune quantification visuelle ne se justifie par la règle par case. Seule exception : la coupe d'étage franche de la vue de dessus.
- **La vue de dessus est une vue tactique de plateau virtuel** (fiche `user-doctrine-vue-top-vue-tactique-vtt`) : tout choix de son rendu se juge lisible comme un plateau de VTT, découvert permanent sans toits occluants, jetons lisibles et cliquables par case, grille tactique, portes et escaliers en affordances. Elle a sa politique propre, le regard `plateau` (`Regard` et `plateauDeLaScene`, `src/noyau/monde/aretes.ts`), jamais une pose de caméra de plus.
- **Un objet posé dans la 3D n'a pas son maillage à lui** : le bâti se verse dans les réserves de `hotes/immersion/bassins.ts`, un décor dans celles de `decorsReunis.ts`, qui trient par cellules de ville ce que l'œil et les murs laissent voir. Une matière au programme retouché y prend sa pose sous `USE_BATCHING`. Ce qu'une image demande à la carte graphique a un plafond (`PLAFOND`, `scripts/recette/plafond-immersion.mjs`), jugé aux lieux les plus chargés d'Ubersreik par `npm run immersion:plafond` et chaque semaine par le canari : un ajout qui le crève s'allège, le plafond ne monte pas (#7374).
