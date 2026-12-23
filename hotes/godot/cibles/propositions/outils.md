# Propositions : hors partie et outils (2026-11-17, #3935)

Compte rendu des onze états dessinés (six d'origine, trois ajoutés par l'audit des verbes, deux par l'audit des
dispositions, #4411) pour la coop, l'éditeur
de campagne et le Compendium, des écrans sans image d'intention ni cible écrite. Contenu lu au code (`src/hote/`,
`src/noyau/`, `server/`, `src/i18n/messages/fr.ts`), jamais le design d'un écran existant. Sources au dépôt : quatre
écrans de `sources/maquettes/` et un état de la halle, chacun la liste de ses états au format de
`sources/maquettes/maquette.ts`, dessinés par `sources/rendu.html` (`node scripts/maquettes/rendre.mjs <écran> <sortie.png>
--format 16:9 [--etat <état>]`) : `coop` (`ouvrir`, `salon`), `halle` (`la-main`), `editeur-de-scene` (`porte`,
`outil-terrain`, `supprimer`), `editeur-carte-du-monde` et `compendium` (`consultation`, `atelier`, `index`, `recherche`) ;
Les deux éditeurs s'écrivent en zones de l'éditeur (`ZonesDeLEditeur`, `src/hote/editeur.ts`), que le kit monte
(`GABARITS.edition`, `hotes/kit/gabarits.ts`) comme l'éditeur web : Clément a adopté ce rendu le 2026-12-14
(https://github.com/MyEdO/game/issues/6789#issuecomment-7692374121) ; `maquettes/editeur.ts` porte le cadre commun aux
deux documents. L'esquisse de la scène vit dans `sources/outils/editeur.js`. Le Compendium s'écrit en zones de l'hôte
(`ZonesDuCompendium`, `src/hote/compendium.ts`), que le kit monte, son atelier compris (`GABARITS.compendium`,
`hotes/kit/compendium.ts`) ; `sources/outils/outils.css` ne place que l'aperçu montré ouvert, et la liste n'écrit qu'un
extrait de ses 187 Talents (`extrait`). La coop s'écrit en zones du salon (`ZonesDuSalon`, `src/hote/salon.ts`), que
le kit monte (`GABARITS.salon`, `hotes/kit/salon.ts`).
Premières maquettes de la coop et du Compendium : chaque « choix à valider » attend l'utilisateur.

Textes repris du jeu : libellés de `src/i18n/messages/fr.ts` (`coop.*` l.1419-1441, `ecran.salon.*` l.1484-1495,
`party.slot.invite` l.1286, `refus.decideParUnAutreSiege`, `ecran.editeur.*`, `ecran.compendium.*` l.892-932) ; talent
« Négociateur » verbatim de `src/data/talents.json:3325` ; scènes, lieux et routes de
`projets/jeu-de-role/campagnes/diligence/diligence-projet.json`.

Exemples chiffrés, sans valeur de règle : code de partie « K7M2QX », noms des joueurs (Karl, Lena, Otto), bourses de
la halle vue en coop, « Feuillet 9 sur 15 ».

Pièces neuves : tablée et sièges ; champ de saisie ; cases de code ; feuillets de liste et de fiche du registre.
L'éditeur prend celles du kit (`barreDEdition`, `voletsDEdition`, `inspecteurDEdition`).

## coop-ouvrir
- État `ouvrir` de l'écran `coop`.
- Depuis l'accueil, aucune partie ouverte (`src/hote/salon.ts:67-74`). Une tablée vide au centre, quatre sièges « Un
  siège à pourvoir », inertes, : l'hôte et jusqu'à trois invités (`server/src/roomLogic.ts:6`).
- « Rejoindre une partie » : code en six cases (`src/hote/coop/salon.ts`), « Le code de room fait 6 caractères. »,
  « Votre nom », « Rejoindre » armée.
- « Héberger une partie » : aide du jeu, « Votre nom », « Héberger » en fer et son refus « Ouvrez une partie pour
  l'héberger. »
- À valider : la tablée comme image de la coop ; rejoindre et héberger en deux feuillets de part et d'autre ; le code
  saisi en six cases ; un geste refusé montré en fer avec sa raison plutôt que caché.

## coop-salon
- État `salon` de l'écran `coop`.
- L'hôte en session (`src/hote/salon.ts:24-36`). Volet « Inviter — partagez le code » : le code en grand, « Joueurs
  connectés » (« (vous) », « — reconnexion… »), « Quitter le salon ».
- La tablée : un siège par joueur, les héros qu'il tient posés devant lui, le siège absent marqué de cire, un siège
  à pourvoir (`src/noyau/sieges.ts:41`) en simple mention, sans médaillon : il ne se presse pas, l'invité entre par
  le code. Un emplacement vide du groupe aurait sa rangée sur la page (`affecterLEmplacementAuSiege`,
  `sieges.ts:180`) ; le groupe dessiné est complet.
- Page « Attribution des héros » : une rangée par héros, un segment par siège ; « Maître du Jeu » : « IA (aucun MJ) »
  ou un siège (`src/noyau/sieges.ts:169`). Fermer en haut à droite.
- À valider : l'attribution lue deux fois, sur la tablée et sur la page ; un segment par siège plutôt qu'une liste
  déroulante ; le rôle de Maître du Jeu sous les héros ; le joueur en reconnexion gardé à sa place, marqué de cire.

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
  (`zonesDeLEditeur`, `src/hote/editeur.ts`).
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

## compendium
- État `consultation` de l'écran `compendium`, gabarit 9 « Consultation » de `dispositions.md` : un plein écran à part,
  trois cadres fixes dans les quatre états (`barre-du-compendium`, `liste-du-compendium`, `fiche-du-compendium`), parts
  de la vue : fiche 65,4 %, liste 21,0 %, barre 6,0 % (avant : fiche posée 29,6 %).
- Barre : le titre, retour et suivant (suivant fermé : aucune fiche après), une seule recherche « dans tout le
  Compendium », le fil Compétences › Talents › Négociateur, la bascule « Atelier » éteinte, la croix, seule de l'écran.
- Liste : « Talents » et son compte (187), qui ouvre l'Index ; le filtre de livre (LDB 168, VDM 8, « +6 ») ; les
  talents de `src/data/talents.json` dans l'ordre alphabétique, 24 rangées visibles qui défilent, la source à droite,
  « Négociateur » pointé ; le rail de lettres, N armé.
- Fiche : nom, genre, source, « Épingler pour comparer » ; Max, Test (« Marchandage » en lien), la description
  verbatim, « Marchandage » en lien ; les renvois en onglets comptés (Carrières 24, Créatures 19, Races 2 : les entrées
  de `careerLevels.json`, `creatures.json`, `species.json` qui désignent `negociateur`), toutes, la colonne défile ;
  « Colporteur » survolé ouvre son aperçu (genre, rang, première phrase verbatim de `careers.json`, source).
- À valider : la liste en défilement et son rail de lettres plutôt qu'en feuillets ; le filtre « Livre » réduit aux
  deux livres les plus fournis, les autres derrière « +6 » (liste déroulée, non dessinée) ; les renvois tous visibles
  en onglets comptés, une colonne qui défile, la note de rang (N1 à N4) et de livre hors du LDB ; l'aperçu du renvoi
  survolé ; « Modifier » et « Nouvelle entrée » absents de la consultation, au pied de la fiche en mode Atelier
  seulement ; la recherche au centre de la barre, curseur dedans à l'ouverture.
- Besoin du noyau que la disposition suppose (`src/noyau/codex/`) : l'épingle pour comparer (la fiche épinglée sur la
  moitié gauche du rect de la fiche), dont le kit dessine le bouton dès que l'hôte l'offre (`epingler`,
  `compendium.gestes`).

## compendium-index
- État `index` : l'Index posé par-dessus la liste et la fiche, sur leur rect commun (`index-du-compendium`, surcouche) :
  « Filtrer les 140 catégories… », les sept familles du Codex et leur nombre de catégories, « Tables » ouverte, ses
  63 catégories sur trois colonnes, sous-groupes en intertitres, compte par ligne (le registre du Codex,
  `src/noyau/codex/registry`).
- À valider : l'Index sur toute la largeur de la liste et de la fiche (la proposition de l'audit : 820 de large ; à
  cette largeur neuf libellés de « Tables » se coupent) ; les libellés longs sur deux lignes ; 14 catégories de
  « Tables » d'une seule entrée y pèsent autant que « Niveaux de carrière » (432).

## compendium-recherche
- État `recherche` : « marchand » dans la barre, « 10 résultats dans 5 catégories » à la place du fil ; la liste
  devient « Résultats » (10), groupés par catégorie avec leur compte (Compétences, Carrières, Niveaux de carrière,
  Créatures, Possessions : les noms qui portent « marchand » dans `skills.json`, `careers.json`, `careerLevels.json`,
  `creatures.json`, `trappings.json`) ; la fiche lue reste.
- À valider : les résultats à la place de la liste, même rect ; la recherche sur les noms seulement (pas la prose) ;
  la fiche lue avant la recherche reste jusqu'au choix d'un résultat.

## compendium-atelier
- État `atelier` de l'écran `compendium` : la bascule « Atelier » armée, les mêmes rects ; le corps de la fiche porte
  le formulaire de l'entrée, sous-titrée « Atelier · Talents ». Champs tirés du schéma du Talent
  (`src/data/schemas/defs/talents.ts:89-90` : « Maximum » et son aide, « Test associé » et ses correspondances),
  « Nom », « Identifiant », « Description » (le Markdown de la donnée, verbatim) sur la hauteur qui reste, livre et
  page ; « Champs que l'entrée ne porte pas » : une puce par champ facultatif absent (`ecran.formulaire.valeur.ajouter`).
- À droite, les renvois sous « Désignent cette entrée : « Supprimer » est fermé », en liens.
- Gestes de l'atelier (`GesteDuCompendium`, `src/noyau/codex/session.ts` ; `atelierDuCompendium`,
  `src/hote/compendium.ts`) : `valeur { chemin, valeur }` par champ, `identifier { id }`, `enregistrer`
  (plaque pleine, à gauche), `abandonner`, `supprimer`. « Supprimer » est fermée, sa raison au survol
  (`ecran.compendium.refus.designee`, `fr.ts:945`).
- À valider : les désignations en liens dans la colonne des renvois, la raison au survol de « Supprimer » qui les
  compte ; les champs absents en puces plutôt qu'en champs vides ; « Supprimer » ouvert se joue en deux pressions sur
  place (« Confirmer la suppression », « Annuler »), comme l'abandon d'une possession : le compendium n'a pas
  d'« Annuler » d'historique. Libellés « Nom », « Livre », « Page » : exemples, le schéma les fournit.

## editeur-outil-terrain
- État `outil-terrain` de l'écran `editeur-de-scene` : l'outil « Terrain » armé dans la palette, rien de choisi. L'inspecteur
  porte les options de l'outil : « Pinceau » (1×1, 3×3 armé, 5×5, « Rectangle ») et « Terrains », les vingt-six de
  `src/data/terrains.json`, « Pavés » armé. Sous la palette, le « Calque de référence » replié. Sur le plan, le pinceau de 3×3 sous le pointeur et les cases déjà
  peintes ; au pied, « Case 10, 16 · couche 0 · Terre battue · 0 m » (`ecran.editeur.pointee`).
- Gestes (`options`, `src/hote/editeur.ts`) : `{ geste: 'outil', outil: { mode: 'terrain', terrain } }`,
  `{ geste: 'pinceau', taille }` (1, 3, 5), `{ geste: 'rectangle', actif }`.

## editeur-supprimer
- État `supprimer` de l'écran `editeur-de-scene` : un personnage choisi sur le plan (« Gustav », nom d'exemple). Inspecteur de l'entité
  (`inspecteurDEntite`, `src/hote/editeur.ts`) : « Nom », « Fiche », « Orientation », « Couche », « Inventaire »,
  « Copies » et « Poser une troupe » (formulaire `troupe`), « Carrière », « Rencontres (0) », « Autres propriétés »,
  puis « Supprimer » au pied (`{ geste: 'supprimer' }`).
- Sur le plan, « Retirer cette couche » est fermée pour le rez, sa raison au survol (« Le rez ne se retire pas »,
  `ecran.editeur.couche.rez`).

## Non dessiné
- Coop : ouverture en cours, échec (« Service coop injoignable — réessayez. »), sans réseau, salon vu d'un invité,
  hôte déconnecté.
- Éditeur : document « Narratif », les options des outils autres que « Terrain » (même gabarit), l'architecture
  (`corps`, `batir`, `baie`), les calques (`planche`, `calque`, `caler`), validation avec défauts.
- Compendium : la comparaison de deux fiches épinglées, le filtre de livre déroulé, une table et son dé (« Dé de la table », `enTete`), l'adresse d'un passage
  (`resceller`).
