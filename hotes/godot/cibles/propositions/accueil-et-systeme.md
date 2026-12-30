# Propositions : accueil et système (2026-11-16, #3935)

Compte rendu du chapitre, sans cible écrite. Contenu lu au code, pas le design. Source propre au jeu de rôle
(`projets/jeu-de-role/cibles/maquettes/chapitre.ts`, états `ouverture` et `fin`), au format de `sources/maquettes/maquette.ts`,
dessinée par `sources/rendu.html` (`node scripts/maquettes/rendre.mjs <écran> <sortie.png> --format 16:9 [--etat <état>]`). Ses
décors (l'auberge-relais, Altdorf au matin) et sa feuille vivent dans `sources/accueil-et-systeme/` ; le grand titre libre est une
pièce du kit (`hotes/kit/chapitre.ts`, `chapitre.css`).
- À valider (#4585) : la fin de chapitre porte le nom de la campagne et son tome comme l'ouverture.

## ouverture-de-chapitre
- État `ouverture` de l'écran `chapitre`, composé par le gabarit `chapitre` du kit (`hotes/kit/chapitre.ts`) sur la fenêtre
  `ouverture` (`textesDuChapitre`, `src/hote/chapitre.ts`).
- Carton plein écran : l'auberge-relais, les deux lunes, la diligence ; sur-titre, titre, tome, chapitre sur toile
  rouge, texte du chapitre (`projets/jeu-de-role/campagnes/diligence/diligence-projet.json`, clé `ouverture`) ; la compagnie au bandeau ;
  « Commencer ».
- À valider : la page source non mentionnée ; texte posé
  sur l'image plutôt que sur parchemin.

## fin-de-chapitre
- État `fin` de l'écran `chapitre`, pendant de l'ouverture : Altdorf au petit matin, le titre de clôture sur toile rouge et son sous-titre
  (`projets/jeu-de-role/campagnes/diligence/diligence-projet.json`, `sousTitre` de `clotures`), « Ce que la route retiendra » (les objectifs soldés et les
  PX du chapitre), « Lieux révélés », « Tombés en chemin » (`src/noyau/chapitreRecap.ts:34-68`, `chap.*`) ; la
  compagnie au bandeau ;
  « Clore le chapitre » et « Plus tard ».
- Verbes : `fenetreValider('finDeChapitre')` sur « Clore le chapitre »
  (termine la séance, consomme la clôture, borne le chapitre suivant : `chapitreRecap.ts:105-112`),
  `fenetreFermer('finDeChapitre')` sur « Plus tard » (ajourne, rien n'est appliqué : `:118`).
- À valider : un seul écran quand le jeu en fait deux volets (`chap.poursuivre`) ;
  « +140 PX » d'exemple ; l'état de l'invité (« Masquer », `refus.decideParUnAutreSiege`) non dessiné.
