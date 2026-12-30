---
paths:
  - "hotes/pions/**ombat*"
  - "hotes/kit/**"
  - "src/noyau/dispositionConsole.ts"
  - "src/noyau/actionRegistry.ts"
---

# Écrans de combat et cadres

- **La barre n'a pas de pages et rien n'y glisse** : six rangs fixes (`combat.rapides`), toujours en vue, que le joueur garnit, échange et vide (`garnirLEmplacement`) ; l'exhaustif vit aux listes des pastilles de choix. Une case dont rien ne s'offre plus reste à son rang, refusée avec sa raison. Fiche `user-arbitrage-barre-materialisee-et-sans-pages`.
- **Une case vide ne porte aucun mot** : une alvéole creuse sans libellé, que dessine le composant (`caseLibre`), jamais le site ; une aide n'y paraît que pendant un geste de placement ou d'édition. Fiche `user-arbitrage-case-vide-sans-mot-libre`.
- **Une case ou une pastille refusée reste propre** (icône, nom, touche, voile) : sa raison se dit au survol ou au focus, dans la bulle du thème (`infobulle_refus` des composants `case`, `bouton`, `pastilleDeBouton`), jamais en texte sous son nom. Fiche `user-arbitrage-raison-de-refus-au-survol-jamais-inline`.
- **Une case garnie porte son nom ; un sort, un contour** à la couleur de son Domaine ou de son dieu (`dessinDuSort`). #7801.
- **Le survol suit Rogue Trader** : une cible valide à portée montre sa carte de jet au pion (nom, valeur à battre, dégâts), sans verbe de manœuvre ; une cible invalide ou une case non peinte ne montre rien au survol, le refus se dit au clic. Une manœuvre (Charge) s'arme, jamais au survol. `src/noyau/targetingModes.ts`. Fiche `user-arbitrage-survol-rt-strict-refus-au-clic`.
- **Hors de la barre ouverte** (`projection.combat.barre.forme` `spectatrice`, `etatDeLaBarre`) **et à l'ouverture du combat**, le meuble ne montre que l'arche de l'actif : portrait, nom, Blessures (un hostile en teinte de son camp), jauges du tour, États. Ni jeux d'armes, ni emplacements, ni offres, ni fin du tour. Sa boîte garde sa place au pixel, sa matière s'éteint ; le bandeau de phase se centre au-dessus de l'arche ; hors de l'arche, le clic tombe sur le plateau. Fiche `user-arbitrage-tour-adverse-console-spectatrice-jamais-pont-entier`.
- **L'ouverture du combat suit le round 0 de Rogue Trader** : le splash plein écran COMBAT ! ou EMBUSCADE ! se garde, puis le message de phase et « Commencer le combat » se centrent en haut de la carte, le meuble en forme spectatrice ; aucune phase de déploiement improvisée. Fiche `user-arbitrage-round0-forme-rt-et-splash-conserve`.
- **Équipage, rôles de marche et stations à bord sont un seul roster** : même composant, même règle partout. Il montre ce que le joueur a épinglé (`affecterAuRoleABord`, `affecterAuRoleDeMarche`, `affecterALaStation`), les autres héros vont au banc, et le jeu dit sa déduction quand il la joue (Test d'équipage, cascade d'Étape). Deux déductions qui divergent s'unifient au noyau, jamais par un écran qui diverge. Fiche `user-arbitrage-stations-a-bord-deux-rosters-empiles`.
- **Une aide à l'écran est un descripteur mécanique** (faits et valeurs du moteur) **ou un verbatim court** ; l'aide longue renvoie au Codex, l'enjeu est une donnée éditable keyée. Un livre neuf entre par curation pure : un écran qui exige du code pour accueillir ses jets est raté. Fiche `user-doctrine-aide-verbatim-livre-n-plus-1-par-curation`.
- **Un cadre récurrent a un seul rectangle, partout** (socle 960 × 152, fenêtre 960 × 212, même bas ; cartouche de lieu, journal, colonnes) : le contenu s'adapte au cadre (défilement, pages, onglets), jamais l'inverse. Table `CADRES` de `hotes/godot/cibles/propositions/sources/rendu.js`, `dispositions.md` ; le relevé `bouge` de `rendre.mjs` refuse un cadre qui varie, un élément mobile porte `data-mobile`. Fiche `user-doctrine-boites-fixes-d-un-ecran-a-l-autre`.
- **Deux écrans qui partagent une structure** (cadre, titre, gestes, journal, groupe) **partagent la même pièce du kit**, prototype compris ; une même donnée se montre par un seul élément de `src/hote/ecran/`. Fiche `user-doctrine-ecrans-jamais-decorreles-ni-dupliques`.
