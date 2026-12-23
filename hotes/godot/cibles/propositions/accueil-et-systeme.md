# Propositions : accueil et système (2026-11-16, #3935)

Compte rendu des huit écrans, sans cible écrite. Contenu lu au code, pas le design. Sources au dépôt : huit écrans de
`sources/maquettes/`, sauf `nouvelle-partie` et `chapitre`, propres au jeu de rôle (`projets/jeu-de-role/cibles/maquettes/`), chacun la liste de ses états au format de `sources/maquettes/maquette.ts`, dessinés par
`sources/rendu.html` (`node scripts/maquettes/rendre.mjs <écran> <sortie.png> --format 16:9 [--etat <état>]`) : `accueil`,
`nouvelle-partie` (`pretires`, `roster`, `coeur`, `coop`), `sauvegardes` (`sauvegardes`, `combat`), `menu-de-la-partie`,
`options` (`options`, `chance`, `verrou`), `chapitre` (`ouverture`, `fin`) et `fin-de-seance` ; `maquettes/systeme.ts`
porte l'instant et la séance qu'ils partagent. Les décors (la crête au couchant, la salle commune, l'auberge-relais,
Altdorf au matin, le jeu assombri) et les feuilles de la famille vivent dans `sources/accueil-et-systeme/` ; le grand
titre libre et la colonne des entrées sont des pièces du kit (`hotes/kit/ouverture.ts`, `ouverture.css`).
Premières maquettes : chaque « À valider » attend l'utilisateur.
- À valider (#4585) : le grand titre libre a une taille (80) et une grille pour l'accueil, le menu de la partie et le
  chapitre (sur-titre, nom, filet, suite ; au chapitre la toile et le corps), monté de 20 ; la fin de chapitre porte le
  nom de la campagne et son tome comme l'ouverture ; la colonne des entrées pose sous la principale l'instant qu'elle
  reprend (la dernière sauvegarde à l'accueil, l'instant de la partie au menu, qui le portait sous son titre).

Pièces neuves : registre relié et ses signets ; contrôles de réglage (oui/non, réglette, segments, pas-à-pas) ;
affiche et avis cloués ; feuillet de sauvegarde ; titre gothique en dégradé laiton ; case à cocher et son octroi
(`seance.js`, `seance.css`, communs aux deux écrans de fin de séance).

## accueil
- La compagnie de dos sur une crête, Altdorf au couchant, la comète à deux queues ; titre gothique doré ; trois
  entrées de jeu en plaques ; les outils en pastilles libellées en bas à droite.
- Entrées : Continuer (l'entrée `reprendre`), Jouer, Jouer en ligne, Combat, Atelier, Éditeur, Compendium (`src/hote/accueil.ts:37-45`),
  Options (`:83`) ; titre `menu.title` (`src/i18n/messages/fr.ts`).
- Au kit (`GABARITS.accueil`, `hotes/kit/ouverture.ts`) : le titre et « Continuer » sur la sauvegarde la plus récente
  viennent des zones `accueil.titre` et `accueil.reprise` (`zonesDeLEcranTitre`, `src/hote/accueil.ts:64`), les outils
  de la `place` `outils` des entrées ; le décor est la `decor` de `TitreDuJeu`, des couches de paysage que chaque jeu nomme.
- « Continuer » charge la dernière sauvegarde, dite sous la plaque ; « Reprendre » reste la fin d'un arrêt de jeu.
- À valider : sur-titre et sous-titre ajoutés ; « Continuer » en premier et armé (le code liste « Jouer » d'abord) ;
  l'entrée `reprendre` ouvre aujourd'hui le panneau des sauvegardes (`EntreeDeLAccueil`, `src/hote/elements.ts`) : l'hôte doit
  servir le chargement de l'emplacement le plus récent ; hiérarchie jeu et outils ; état « aucune sauvegarde » non
  dessiné.

## nouvelle-partie
- La salle d'une auberge-relais : le groupe attablé, une chaise libre, les voyageurs à recruter debout avec leur
  étiquette ; les campagnes en avis cloués, l'avis choisi déplié avec « Lancer » ; bandeau avec « Renvoyer » et
  « Place libre ». L'écran se ferme par la croix. L'écran est au kit (`hotes/kit/compagnie.ts`) ; la salle est son décor
  (`sources/accueil-et-systeme/nouvelle-partie.js`).
- Entrées : pré-tirés (`groupe.pretires` de `zonesDeLaPartie`, `src/hote/groupe.ts`, `src/data/pregens.json`), onglets Pré-tirés et Mes personnages,
  « Créer un personnage », « Importer un personnage… » (`groupe.import`), « Recruter », « Renvoyer », « Lancer » ;
  campagnes (`groupe.campagnes`, `projets/jeu-de-role/contenu.ts`) et campagne publiée (`src/hote/bibliotheque.ts`).
- État `roster` : onglet « Mes personnages » ; sous « Recruter » du personnage pointé, deux
  pastilles « Exporter » et « Supprimer » (`{roster:{exporter}}`, `{roster:{retirer}}`, `groupe.roster`, `src/hote/groupe.ts`).
- État `coop` : la « Place libre » porte le choix de son siège
  (`affecterLEmplacementAuSiege(emplacement, siege)`, `siegesOfferts`, `src/noyau/sieges.ts` ; refus « Cet emplacement est déjà
  occupé. », « Ce siège n’est pas à la table. »), décidé par l'hôte seul.
- Dans ces deux états, « Modifier » à côté de « Renvoyer » ouvre la création sur le héros :
  `{creation:{geste:'ouvrir', args:[heroId]}}` (`herosDuGroupe`, `src/hote/ecran.ts`), au brouillon de son entrée de
  roster, sinon à celui de `draftFromHero` (`src/noyau/creation/brouillon.ts`) ; l'engagement le remplace en place
  (`remplacerLeHeros`, `src/noyau/partyFlow.ts`), sous la même entrée de roster. Fermé quand une création est en cours ou
  que le héros est d'un autre siège, absent une fois la partie en cours.
- À valider : cinq voyageurs visibles à la fois ; espèce absente de l'étiquette ; « Modifier » vaut pour tout
  l'écran, l'image de base est laissée telle quelle ; noms de personnages et de joueurs d'exemple ; textes ajoutés
  (« La Compagnie », « Place libre », « Siège ») ; nom de campagne publiée d'exemple.

## sauvegardes
- Quatre feuillets sur la table, l'automatique d'abord : ce que la sauvegarde porte, rien d'autre (lieu en
  gothique, date impériale, heure réelle : `src/noyau/persistance/save.ts:26-34`) ; avis de retrait scellé.
- Entrées : emplacements (`src/hote/sauvegardes.ts:32-34`, `:139`), Charger si plein (`:146`), Sauvegarder sur les
  manuels (`:147`), avis de retrait (`:153`).
- Monté par le gabarit `sauvegardes` du kit (`hotes/kit/sauvegardes.ts`) sur les zones `sauvegardes.*` de l'hôte
  (`zonesDesSauvegardes`, `src/hote/sauvegardes.ts`) : chaque emplacement plein porte sa sauvegarde en `page` ; le
  cartouche lit l'instant de la partie ouverte à la `page` du menu de la partie (`partie.menu`, `src/hote/groupe.ts`) ;
  la page web des jeux de gestion le monte de même (`hotes/pions/pageDeGestion.ts`) (#7160).
- État `combat` : chaque « Sauvegarder » fermé, « Impossible de sauvegarder en plein combat. »
  au survol (`MESSAGE_DU_REFUS`, `src/hote/sauvegardes.ts`) ; chez l'invité, « Seul l’hôte de la partie sauvegarde. ».
- À valider : état sans partie non dessiné.

## menu-de-la-partie
- Le jeu flouté et assombri ; la colonne de l'accueil : Sauvegardes, Options, Jouer en ligne, Quitter la partie
  (`src/hote/groupe.ts:72-75`). Aucune plaque de fin de séance : le scénario l'ouvre (#5295).
- Monté par le gabarit `menu` du kit (`hotes/kit/ouverture.ts`) : le nom du menu et l'instant de la partie (`partie.menu`),
  ses gestes à leur dessin (`partie.gestes`, `zonesDeLaPartie`, `src/hote/groupe.ts`), le sur-titre et l'heure de la
  dernière sauvegarde automatique (`partie.pause`, `zonesDeLaPause`, `src/hote/sauvegardes.ts`, zone du kit que Godot ne
  lit pas) ; « Reprendre » et le rond du coin sont le geste local de la page qui referme le menu (#7160).
- À valider : geste « Reprendre » absent du jeu ; sur-titre « Partie en pause » ; colonne à gauche plutôt qu'au
  centre.

## options
- Le gabarit `options` du kit (`hotes/kit/options.ts`, dessiné par `hotes/kit/options.css`) monte l'écran sur les zones
  des réglages de l'hôte (`zonesDesReglages` et `zonesDeLaPageDesReglages`, `src/hote/reglages.ts`) ; la page web le
  monte par le même gabarit.
- Préférences sur un volet de bois toujours visible (son, volumes, cadence de combat, dés fixés :
  `src/noyau/preferences.ts:36-83`) ; règles maison dans un registre relié, quinze signets (un domaine chacun, avec
  son compte), douze règles par feuillet ; l'aide se déplie sur la règle pointée ; une règle modifiée passe au rouge
  avec « Défaut » (`src/hote/reglages.ts:59-92`, `docs/regles-optionnelles.md`).
- À valider (#4585) : chaque signet a la boîte de l'ouvert (176) ; un signet fermé ne montre que ses 160 premiers.
- À valider (#4585) : l'étiquette d'un voyageur de la salle a une largeur fixe de 148.
- À valider : un signet par domaine ; douze règles par feuillet ; libellés lisibles des options de liste (le jeu
  montre les ids) ; volumes en pourcentage ; « hors du livre » marque une valeur que le livre laisse au MJ et que le jeu
  fixe (le tag `maison` de la donnée).
- État `verrou` : en combat, chaque contrôle de règle est fermé ; la raison du noyau au survol
  (`refus.reglesVerrouilleesEnCombat`, `src/hote/reglages.ts:224-225`) ; chez l'invité, « L’hôte règle les règles maison. ».
  Les préférences restent ouvertes.
- État `chance` : signet « Destin & Résistance », règle `chance-en-cours-de-session` sur `manual`
  (`src/data/reglesOptionnelles.json:128-147` ; LDB 17 l.47) et sa plaque « Regagner la Chance maintenant »
  (`restaurerLaFortune()`). Besoin : `zonesDesReglages` sert `OptionalRule.action` en bouton quand la règle vaut
  `action.when`. Les valeurs `off | manual | auto` sont celles que le noyau sert en libellé (`reglages.ts:62`).

## ouverture-de-chapitre
- État `ouverture` de l'écran `chapitre`, composé par le gabarit `chapitre` du kit (`hotes/kit/chapitre.ts`) sur la fenêtre
  `ouverture` (`textesDuChapitre`, `src/hote/chapitre.ts`).
- Carton plein écran : l'auberge-relais, les deux lunes, la diligence ; sur-titre, titre, tome, chapitre sur toile
  rouge, texte du chapitre (`projets/jeu-de-role/campagnes/diligence/diligence-projet.json`, clé `ouverture`) ; la compagnie au bandeau ;
  « Commencer ».
- À valider : la page source non mentionnée ; texte posé
  sur l'image plutôt que sur parchemin.

## fin-de-seance
- Composé par le gabarit `seance` du kit (`hotes/kit/seance.ts`) sur les zones `seance.*` (`zonesDeLaSeance`,
  `src/hote/seance.ts`) : le gain en tête du feuillet est celui que `terminerLaSeance` créditera (`gainsDeLaSeance`,
  `src/noyau/partyFlow.ts`), chaque case est celle que l'édition du héros ouvre. Au-delà de quatre héros, les feuillets se
  serrent.
- Par-dessus le jeu assombri : un feuillet par héros avec ce qu'il a écrit (Motivation,
  Ambitions à court et à long terme), ses trois cases et ce que chacune octroie, sa Détermination sur son maximum, et
  en tête ce que la séance lui vaut ; le groupe en bande, ses deux cases ; « Terminer la séance » ; la croix referme
  sans rien octroyer. Une Ambition cochée ouvre le champ de la suivante.
- Règles : les cases d'un héros, et ce que chacune lui octroie, sont celles de son modèle de progression
  (`ModeleDeProgression.finDeSeance`, `src/engine/modeleDeProgression.ts`, lu par `recompenseDeLaSeance`,
  `src/engine/session.ts`) : en 4e, Ambitions personnelles et de groupe à court et à long terme, Motivation
  (LDB 05 l.795-799, l.837-841 ; LDB 17 l.81) ; en 5e, le progrès réel vers l'Ambition,
  constaté par le jeu : une partie 5e passe ses séances sans cette fenêtre (CRB 017 l.23 ; #7315). La Chance revient à la séance suivante
  (LDB 17 l.41). Libellés des cases : `verbe.finDeSeance.*`.
- Ouverte par le scénario (Effet `sessionEnd`, récap de chapitre, #5295). Verbes : `fenetreChoisir('finDeSeance', axe, booléen, heroId?)` par case, au siège MJ,
  `fenetreValider('finDeSeance')` sur « Terminer la séance », `fenetreFermer('finDeSeance')` sur la croix,
  `ecrireLHistorique(membreId, { ambitionShort | ambitionLong | motivation })` pour le champ que le modèle du héros ouvre
  (`CASE_DU_CHAMP_D_HISTORIQUE`, `src/engine/modeleDeProgression.ts`).
- À valider : la croix plutôt que la plaque « Continuer » du jeu (`verbe.finDeSeance.fermer`) ; Motivations et Ambitions d'exemple, celles
  de LDB 05 l.443, l.776-778, l.786-788 ; la
  retraite du héros à l'Ambition à long terme accomplie (LDB 05 l.800) n'est pas offerte, le jeu ne l'a pas.
- Verbe qui manque : l'Ambition de groupe n'est écrite nulle part (ni champ d'état, ni verbe) : l'écran ne montre que
  ses cases ; l'écrire et la réécrire demande un verbe neuf.

## fin-de-chapitre
- État `fin` de l'écran `chapitre`, pendant de l'ouverture : Altdorf au petit matin, le titre de clôture sur toile rouge et son sous-titre
  (`projets/jeu-de-role/campagnes/diligence/diligence-projet.json`, `sousTitre` de `clotures`), « Ce que la route retiendra » (les objectifs soldés et les
  PX du chapitre), « Lieux révélés », « Tombés en chemin » (`src/noyau/chapitreRecap.ts:34-68`, `chap.*`) ; dessous, la
  fin de séance que le récap ouvre : une colonne par héros et celle du groupe, les mêmes cases que `fin-de-seance` ;
  « Clore le chapitre » et « Plus tard ».
- Verbes : `fenetreChoisir('finDeSeance', …)` par case, `fenetreValider('finDeChapitre')` sur « Clore le chapitre »
  (termine la séance, consomme la clôture, borne le chapitre suivant : `chapitreRecap.ts:105-112`),
  `fenetreFermer('finDeChapitre')` sur « Plus tard » (ajourne, rien n'est appliqué : `:118`).
- À valider : un seul écran quand le jeu en fait deux volets (`chap.poursuivre`) ; les Ambitions écrites absentes des
  colonnes, lisibles sur `fin-de-seance` ; le champ de l'Ambition suivante (`ecrireLHistorique`) n'y est pas ;
  « +140 PX » d'exemple ; l'état de l'invité (« Masquer », `refus.decideParUnAutreSiege`) non dessiné.
