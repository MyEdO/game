---
paths:
  - "hotes/godot/cibles/**"
  - "hotes/kit/**"
  - "hotes/pions/**"
  - "projets/*/src/ui/**"
  - "projets/*/cibles/**"
  - "scripts/maquettes/**"
  - "projets/malepierre/**"
---

# Maquettes et cibles d'écran (`hotes/godot/cibles/`)

- **Les maquettes validées font foi, l'hôte s'adapte** (fiche `user-doctrine-maquettes-font-foi-l-hote-s-adapte`). Une maquette se valide avant son branchement visuel dans la page ; le contrat générique du noyau avance sans l'attendre. Après validation, la trame que le jeu produit s'oppose à la trame cible pour guider la migration.
- **Une maquette est autonome** : aucun import du jeu, aucune capture de ses planches ; seule exception, un état de gabarit se type sur les zones de l'hôte par `import type` seul, jamais un import en valeur (plan de #5236, https://github.com/MyEdO/game/issues/5236#issuecomment-7381037813). Son JSON porte les données (valeurs, ids, états, mots), jamais la disposition, qui vit au rendu. Elle montre la cible des livres, même quand le moteur ne la joue pas ; une information importante que le jeu montre et qu'elle ne sait pas exprimer est un manque de la maquette.
- **Une maquette validée ne s'écarte qu'avec l'accord de Clément** (fiche `user-doctrine-ecart-a-une-maquette-validee`, #6286). Est validé ce que `cibles/validees.json` inscrit, chaque état avec le lien de la décision datée de Clément ; seule sa validation l'écrit, et la passe (`npm run godot:maquettes`) refuse un état qui s'en écarte ; ni un juge, ni une « lecture appliquée », ni un arbitrage écrit par un Claude (`propositions/kit.md`, `propositions/dispositions.md`), ni un design « jugé » ne valident. L'écart signalé n'existe pas : un écran, un gabarit ou une retouche du kit qui changerait le rendu d'une maquette validée s'arrête sur ce point et le pose à Clément sur carte de décision, capture avant/après jointe ; le lot avance sur le reste. Le choix du 2026-11-18 (fiche `user-doctrine-maquettes-jugees-cedent-aux-arbitrages-de-design`) ne vaut que pour la croix de la fiche du héros. Une maquette non validée se dit « proposée », jamais « validée » ni « jugée ».
- **Tout écran se compose des pièces en scène** : `docs/ecrans.md` (fiche `user-doctrine-un-seul-kit-celui-des-scenes`).
- **L'argent se montre par ses pièces**, jamais par le nom ni l'abrégé de sa monnaie : chaque nombre à côté d'un disque d'or, d'argent ou de cuivre, les sommes d'une colonne alignées pièce sous pièce (fiche `user-doctrine-argent-montre-par-ses-pieces`). Toute somme écrite dans un texte y passe d'elle-même (`mettreEnForme`, `hotes/kit/survols.ts`) ; une pièce du kit qui reçoit un montant appelle `argentEnPieces` (`hotes/kit/argent.ts`).
- **Le défaut de toute décision d'interface est ce que font Rogue Trader et le genre** (fiche `user-doctrine-reference-rt-par-defaut-deviation-validee`) : rendu, geste, libellé, état vide, désactivé ou refusé. Le brief demande ce que fait Rogue Trader ici et ce que fait le genre, et prend leur réponse. Une déviation ne se justifie que par une contrainte propre (règle WFRP, accessibilité, coop) et passe par une validation de l'utilisateur à l'écran avant commit. Un principe abstrait ne s'implémente jamais en inventant une forme, et une annotation de maquette n'est pas une spec de rendu. Une question d'interface dont la cible ou le genre ont la réponse ne se pose jamais à l'utilisateur en arbitrage : seule la déviation lui revient, à l'écran.
- **Une information récurrente s'identifie par son icône et se détaille au survol** (fiche `user-doctrine-icone-identifie-survol-detaille`) : réserves, compteurs et jetons portent une icône dans une case de largeur fixe, leur nom et leur détail dans la bulle ; les influences d'un jet (modificateurs, talents, états) se lisent au survol du seuil, jamais en badge permanent. Un coût, une valeur qui décide d'un choix, reste écrit. Les autres éléments verbeux se relèvent dans l'interface d'autres jeux, puis se jugent à la page des maquettes.
