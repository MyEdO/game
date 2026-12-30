# Propositions : l'éditeur de campagne (2026-11-17, #3935)

Compte rendu des états dessinés pour l'éditeur de campagne et la halle vue en coop (#4411). Contenu lu au code
(`src/hote/`, `src/noyau/`, `server/`, `src/i18n/messages/fr/`), jamais le design d'un écran existant. Les écrans vivent
dans `sources/maquettes/`, chacun la liste de ses états au format de `sources/maquettes/maquette.ts`, dessinés par
`sources/rendu.html` (`node scripts/maquettes/rendre.mjs <écran> <sortie.png> --format 16:9 [--etat <état>]`) : `halle`
(`la-main`), `editeur-de-scene` (`porte`, `outil-terrain`, `supprimer`) et `editeur-carte-du-monde`. Les deux éditeurs
s'écrivent en zones de l'éditeur (`ZonesDeLEditeur`, `src/hote/editeur/zones.ts`), que le kit monte
(`GABARITS.edition`) comme l'éditeur web : Clément a adopté ce rendu le 2026-12-14
(https://github.com/MyEdO/game/issues/6789#issuecomment-7692374121) ; `maquettes/editeur.ts` porte le cadre commun aux
deux documents. L'esquisse de la scène vit dans `sources/outils/editeur.js`.

Textes repris du jeu : libellés de `src/i18n/messages/fr/` (`coop.*`, `refus.decideParUnAutreSiege`,
`ecran.editeur.*`) ; scènes, lieux et routes de `projets/jeu-de-role/campagnes/diligence/diligence-projet.json`.

Exemples chiffrés, sans valeur de règle : code de partie « K7M2QX », bourses de
la halle vue en coop, « Feuillet 9 sur 15 ».

L'éditeur prend les pièces du kit (`barreDEdition`, `voletsDEdition`, `inspecteurDEdition`).

## coop-la-main
- État `la-main` de l'écran `halle` : la halle vue du siège d'un invité, la page de l'achat composée par l'hôte. « La main est à l'hôte » (qui la tient, ce qu'il fait, le code de la partie)
  à la place de la rumeur ; les gestes sur la bourse et la cale sont en fer, avec la raison du jeu : « L'hôte seul engage la bourse et la cale du groupe. »
  (`src/noyau/intentionsDeSiege.ts:152-163`, `src/noyau/halle.hors-store.test.ts:130`).
- « Bourses du groupe » montre la part de chacun sans − ni + (`bourse({ reglable: false })`) : l'invité ne règle rien.
- Chaque héros du bandeau dit qui le joue : « Lena (vous) » en laiton, les autres en fer, « Otto » marqué du sceau du
  réseau, en reconnexion.
- Qui tient la main : `src/noyau/netOwnership.ts:714` (le concerné de la modale, sinon le combattant actif, sinon
  l'hôte).
- À valider : « la main » posée à la place de la rumeur, sur tout écran joué à plusieurs ; la page qui défile quand
  elle est composée, sa raison au pied ; le nom du joueur sous chaque héros du
  bandeau ; les gestes de l'hôte montrés en fer à l'invité, avec leur raison ; l'invité voit la composition de l'hôte
  en direct.

## editeur-scene
- État `porte` de l'écran `editeur-de-scene`.
- Un plan de travail, pas un lieu. Barre : projet, documents « Scène », « Carte du monde », « Narratif », les réglages du
  projet, « Annuler », « Rétablir », « Copier », « Coller », « Dupliquer », « Enregistrer », « Tester la scène »
  (`zonesDeLEditeur`, `src/hote/editeur/vues.ts`).
- À gauche, un volet à onglets « Scènes » et « Outil » (« Lieux », « Routes », « Outil » sur la carte) : les quatre
  scènes du projet Diligence, « Nouvelle scène », « Dupliquer la scène », « Retirer la scène » ; palette des quinze
  outils du jeu, « Sélection » armé.
- Au centre : la scène vue de dessus, quadrillée, couches (« Couche 0 », « Couche 1 », « Ajouter une couche »,
  « Retirer cette couche » fermée pour le rez), Nord, les ronds du zoom au coin ; une porte choisie, surlignée. Le plan
  est une esquisse, pas le relevé de la scène.
- À droite, l'inspecteur de la porte : Type, Fermée au départ, Porte secrète, Difficulté de Perception, Découvrable
  depuis, Matériau, Apparence, Escaladable, « Supprimer » ; « Déclencheurs (1) », « Dialogues (0) », « Rencontres (0) » ;
  la validation.
- Pied : « Arête 14, 8 E · couche 0 · porte · Mur à ossature en bois » (`zonesDeLaScene`, `editeur.pointee`).

## editeur-carte-du-monde
- Même plan de travail, document « Carte du monde ». À gauche : « Lieux (4) », « Ajouter un lieu », « Routes (3) »
  avec distance et modes, outils « Sélection », « Lieu », « Route », « Point d'intérêt ».
- Au centre : la carte « La route d'Altdorf », le plan de la zone `editeur.carte` dessiné et annoté par le kit comme
  dans l'éditeur web (`annoterLePlan`, `hotes/kit/elements.ts`) : les quatre lieux à leurs positions du projet, leur
  symbole, leur nom en cartouche, trois routes à sens unique et leur distance (« 40 km → »), la rose, les ronds du
  zoom ; au pied, « 4 lieux · 3 routes ».
- Inspecteur du lieu : « Nom », « Scène », « Plan du lieu », « Établissements (0) », « Ajouter un établissement », sa
  route, sa distance et son sens (« 40 km → ») ; « Autres propriétés », « Logique de la carte », la validation.

## editeur-outil-terrain
- État `outil-terrain` de l'écran `editeur-de-scene` : l'outil « Terrain » armé dans la palette, rien de choisi. L'inspecteur
  porte les options de l'outil : « Pinceau » (1×1, 3×3 armé, 5×5, « Rectangle ») et « Terrains », les vingt-six de
  `src/data/terrains.json`, « Pavés » armé. Sous la palette, le « Calque de référence » replié. Sur le plan, le pinceau de 3×3 sous le pointeur et les cases déjà
  peintes ; au pied, « Case 10, 16 · couche 0 · Terre battue · 0 m » (`ecran.editeur.pointee`).
- Gestes (`options`, `src/hote/editeur/`) : `{ geste: 'outil', outil: { mode: 'terrain', terrain } }`,
  `{ geste: 'pinceau', taille }` (1, 3, 5), `{ geste: 'rectangle', actif }`.

## editeur-supprimer
- État `supprimer` de l'écran `editeur-de-scene` : un personnage choisi sur le plan (« Gustav », nom d'exemple). Inspecteur de l'entité
  (`inspecteurDEntite`, `src/hote/editeur/pion.ts`) : « Nom », « Fiche », « Orientation », « Couche », « Inventaire »,
  « Copies » et « Poser une troupe » (formulaire `troupe`), « Carrière », « Rencontres (0) », « Autres propriétés »,
  puis « Supprimer » au pied (`{ geste: 'supprimer' }`).
- Sur le plan, « Retirer cette couche » est fermée pour le rez, sa raison au survol (« Le rez ne se retire pas »,
  `ecran.editeur.couche.rez`).

## Non dessiné
- Éditeur : document « Narratif », les options des outils autres que « Terrain » (même gabarit), l'architecture
  (`corps`, `batir`, `baie`), les calques (`planche`, `calque`, `caler`), validation avec défauts.
