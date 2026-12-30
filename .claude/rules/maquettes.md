---
paths:
  - "hotes/kit/**"
  - "hotes/pions/**"
  - "projets/*/src/ui/**"
  - "projets/malepierre/**"
---

# Écrans et maquettes

- **Tout écran se compose des pièces en scène** : `docs/ecrans.md` (fiche `user-doctrine-un-seul-kit-celui-des-scenes`). Son modèle est un écran déjà fait de ce document.
- **Le dépôt ne porte aucune maquette** : un écran se propose construit, sur des données fixes, par des captures à 1280 × 720 (fiche `user-doctrine-maquettes-en-16-9`) et à 390 × 844. Il montre ce que disent les livres, même quand le moteur ne le joue pas encore ; une information importante du jeu qu'il ne sait pas dire est un manque de l'écran (fiche `user-doctrine-maquettes-font-foi-l-hote-s-adapte`). Le contrat générique du noyau avance sans l'attendre.
- **Un écran que Clément a validé ne change qu'avec son accord** (fiche `user-doctrine-ecart-a-une-maquette-validee`, #6286). Ne valident ni un juge, ni une « lecture appliquée », ni un arbitrage écrit par un Claude. L'écart signalé n'existe pas : une retouche qui changerait cet écran s'arrête sur ce point et le pose à Clément sur carte de décision, capture avant et après jointe ; le lot avance sur le reste. Un écran qu'il n'a pas validé se dit « proposé », jamais « validé » ni « jugé ».
- **L'argent se montre par ses pièces**, jamais par le nom ni l'abrégé de sa monnaie : chaque nombre à côté d'un disque d'or, d'argent ou de cuivre, les sommes d'une colonne alignées pièce sous pièce (fiche `user-doctrine-argent-montre-par-ses-pieces`). Toute somme écrite dans un texte y passe d'elle-même (`mettreEnForme`, `hotes/kit/survols.ts`) ; une pièce du kit qui reçoit un montant appelle `argentEnPieces` (`hotes/kit/argent.ts`).
- **Le défaut de toute décision d'interface est ce que font Rogue Trader et le genre** (fiche `user-doctrine-reference-rt-par-defaut-deviation-validee`) : rendu, geste, libellé, état vide, désactivé ou refusé. Le brief demande ce que fait Rogue Trader ici et ce que fait le genre, et prend leur réponse. Une déviation ne se justifie que par une contrainte propre (règle WFRP, accessibilité, coop) et passe par une validation de l'utilisateur à l'écran avant commit. Un principe abstrait ne s'implémente jamais en inventant une forme. Une question d'interface dont le genre a la réponse ne se pose jamais à l'utilisateur en arbitrage : seule la déviation lui revient, à l'écran.
- **Une information récurrente s'identifie par son icône et se détaille au survol** (fiche `user-doctrine-icone-identifie-survol-detaille`) : réserves, compteurs et jetons portent une icône dans une case de largeur fixe, leur nom et leur détail dans la bulle ; les influences d'un jet (modificateurs, talents, états) se lisent au survol du seuil, jamais en badge permanent. Un coût, une valeur qui décide d'un choix, reste écrit. Les autres éléments verbeux se relèvent dans l'interface d'autres jeux, puis se jugent sur l'écran construit.
