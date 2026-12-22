# Kit visuel unique des maquettes : arbitrages (#4411)

## Catalogue (étape 2, à valider)

Règle 1 du plan `docs/plans/2026-11-21-maquettes-en-donnees.md` (#4585). Cette section remplacera la table du § 2 quand elle sera validée ; d'ici là le § 2 fait foi pour les valeurs. Elle est construite depuis la carte mesurée `docs/plans/2026-11-21-carte-maquettes.md` (§ 9), le code et le relevé `brut` de la passe (`dist/maquettes-passe/contenus.txt` : 1 283 éléments hors primitive dans un emplacement, 206 dans une illustration). `R` = `S/rendu.js`.

**Comment lire.**
- Une **nature** est une sorte d'élément d'interface. Elle a une primitive, qui vit au kit seul : le kit commun `hotes/kit` (lu par les maquettes sous `globalThis.Kit`, feuilles importées par `S/gestes.css`), ou `S/gestes.js` et `S/gestes.css`.
- Une **signature** ne prend que des paramètres sémantiques : une valeur typée, un texte de la donnée, un libellé déjà résolu depuis son id (`dispositions.md`, « Dictionnaire des libellés »), une variante nommée. Un paramètre marqué *emplacement* n'accepte que des sorties de primitive. Aucune signature ne garde `classe` ni `style`.
- Une **variante d'aujourd'hui** est une construction distincte : une fonction ou une classe émise. La règle 7 (pixel constant) impose de garder chacune, sous un nom, pendant la migration. Une **surcharge** est une règle de feuille qui change l'identité d'une construction dans un contexte ; la règle 7 l'impose aussi. La largeur et la position sont du placement (A1) : elles ne comptent pas.
- **Portée** : P = propre à un seul type d'état ; C = commune à plusieurs. Elle est lue aux fonctions appelantes et aux sélecteurs des feuilles, pas mesurée sur les 170 états : le relevé `brut` par gabarit la confirmera lot par lot.
- **Cible** : ce que la forme harmonisée garderait (étape 6). C'est une proposition.
- **Feuilles et `style=`** (fiche `user-doctrine-ui-coherente-par-primitives-comme-les-donnees`) : une feuille hors du kit ne déclare que du placement (grille, écart, largeur, position) ; toute identité (couleur, bordure, police, rayon, ombre) vit dans une primitive du kit (A1). Un `style=` ne porte que des variables CSS qu'une classe consomme (A2). Une primitive recodée hors du kit, une classe d'identité propre à un écran ou un élément interactif hors primitive sont bloquants au juge.

### Natures sans primitive aujourd'hui

#### Ligne libellé-valeur : `ligne`

Signature : `ligne({ libelle, valeur, variante, format, dessous, etat, cle })`, `ligne` de `hotes/kit/textes.ts`, `.libelle-valeur` de `hotes/kit/lignes.css` ; les maquettes la lisent sous `Kit`. Le libellé est une `rubrique` 13 / 16 ; `format` : `texte` (Fell 15 / 20) ou `nombre` (Chiffres 600 14) ; `dessous` est un emplacement (la jauge d'une mesure) ; `etat` : `somme` (filet au-dessus, gras), `tombee` (au sang), `seuil`, `grise` ; `cle` nomme la valeur au relevé. La classe émise est `.libelle-valeur`, `.ligne` gardant d'autres sens.

| Variante | Forme | Portée |
|---|---|---|
| `courante` | la valeur à droite, sur la ligne du libellé ; voyage, poursuite, bord, réglages de la fenêtre du bas (`regle`, `R:194`), inspecteur des éditeurs | C |
| `empilee` | la valeur dessous, à gauche ; création, fiche, acquis, physique, équipage | C |
| `mesure` | « x / y » en chiffres 14 à droite du libellé en rubrique 13, sa jauge 6 dessous ; combat (`S/combat/socle.js:21`), dossier d'un navire, identité (`mesureDe`, `R:1288`) | C |
| `tabulaire` | la rangée d'un tableau, 24 de haut : l'entrée en Spectral 13,5 `--encre` (`--ivoire` sur bois), la valeur à droite ; aperçus, enjeu, points, comptes du commerce, tests du verdict | C |

Variantes : **4**, celles du kit. Restent hors de la ligne : la préférence des options et la règle maison (liste « hors des natures »), la case de caractéristique `.carac` et le jeton de la barre de l'actif.

#### Rubrique : `rubrique`

Signature : `rubrique({ texte, note, fin })`, `rubrique` de `hotes/kit/textes.ts`, `.rub` de `hotes/kit/titres.css` ; les maquettes la lisent sous `Kit`. `note` : une `glose` courante qui suit l'intertitre sur sa ligne ; `fin` est un emplacement (des chiffres, une plaque, une étiquette). Une forme : Fell SC 13 / 16, inter-lettre 1,1, sur une ligne. La classe émise est `.rub`.

| Variante | Forme | Portée |
|---|---|---|
| sur bois | `--creme-2`, sans ombre | C |
| sur parchemin | `--rouille`, sans ombre | C |
| sur le décor | `--ivoire` ombré (récit d'un lieu, têtes de la scène) | C |

Variantes : **3**, lues au fond, sans paramètre. Le libellé d'une ligne libellé-valeur est une rubrique. La bande de clôture d'un chapitre reste hors des natures (titre libre).

#### Sous-titre : `sousTitre`

Signature : `sousTitre({ texte, cle })`, `sousTitre` de `hotes/kit/textes.ts`, `.sous-titre` de `hotes/kit/titres.css` ; les maquettes le lisent sous `Kit`. Une forme : Fell SC 12,5 / 14, inter-lettre 1,1, `--creme-2` sur bois, `--encre-2` sur parchemin ; il suit un nom ou un titre (rang, cartouche, place, aperçu, page). `cle` nomme le texte au relevé. La classe émise est `.sous-titre`.

Variantes : **1**, celle du kit. Les sous-titres de `bataille-de-masse-issue` restent hors des natures (même émission que l'état sans issue).

#### Note : `glose`

Signature : `glose({ texte, variante, cle, secondaire })`, `glose` de `hotes/kit/textes.ts`, `.glose` de `hotes/kit/lignes.css` ; les maquettes la lisent sous `Kit`. Spectral italique 12,5 / 16, `--creme-2` sur bois, `--encre-2` sur parchemin. `cle` nomme le texte au relevé ; `secondaire` : une raison de refus peut prendre sa place (`poserLesBulles`). La classe émise est `.glose`, `note` gardant d'autres sens.

| Variante | Forme | Portée |
|---|---|---|
| `courante` | une précision, une aide, la note d'une rubrique | C |
| `consigne` | ce que le joueur a à faire : 17 / 23, `--encre`, filet à gauche, retrait 24 (fenêtre du bas, sur parchemin) | C |
| `avertissement` | un coût, un refus : au sang | C |

Variantes : **3**, celles du kit. Restent hors de la note : la prose (`p.prose`, `p.prose.pied`), la préférence et la règle maison des options (liste « hors des natures »).

#### Étiquette : `etiquette`

Signature : `etiquette({ texte, variante, teinte, valeur, attrs })`, `etiquette` de `hotes/kit/textes.ts`, `.etiquette` de `hotes/kit/lignes.css` ; les maquettes la lisent sous `Kit`. Au repos : liseré `--filet-or-vif` sur `--ombre`, texte `--ivoire` sur bois ; liseré `--trait-encre` sur `--voile`, texte `--encre` sur parchemin. `teinte` : `or`, `cire` ou `fer`, la même sur les deux fonds. `valeur` : le nombre qui suit le texte, en Chiffres 10,5. `attrs` : ceux du geste qu'elle joue, la valeur d'un choix en pastille. La classe émise est `.etiquette`.

| Variante | Forme | Portée |
|---|---|---|
| `rectangle` | 19 de haut, rayon 2, Fell SC 12,5, inter-lettre 1 | C |
| `pastille` | 21 de haut, rayon 11, Fell SC 10,5, inter-lettre .8 | C |
| `compte` | 21 de haut, rayon 11, Chiffres 600 11,5 | C |

Variantes : **3** et **3 teintes**, celles du kit ; les surcharges de famille de l'étiquette sont parties, sa marge reste du placement. La case de caractéristique `.carac` et la case de la bourse `.case-bourse` restent hors des natures.

#### Mention d'une chose de règle : `mention`

Signature : `mention({ genre, nom, rang, malus, choisie, refus, apercu, attrs })`, `mention` de `hotes/kit/listes.ts`, une étiquette (`.etiquette.mention` de `hotes/kit/lignes.css`) ; les maquettes la lisent sous `Kit`. Une chose de règle (Talent, Compétence, Trait, Sort, objet, État, séquelle, Mutation, maladie, Caractéristique) n'a que deux formes, les mêmes sur tout écran (#7066) : citée dans une rangée ou sous une rubrique, sa mention ; possédée, offerte ou achetée, sa `ligneDeListe`. `rang` : son niveau, son nombre ou sa variation, en Chiffres à la taille de son nom, à sa suite. `apercu` : son détail au survol ; `attrs` : ceux du geste qui ouvre son détail. Une puce de l'hôte dont l'id nomme un genre (`talent/`, `competence/`, `trait/`, `qualite/`, `sort/`, `objet/`, `etat/`, `augmentation/`, `attribut/`) se rend en mention (`mentionDe`, `genreDe` de `hotes/kit/elements.ts`).

| Variante | Forme | Portée |
|---|---|---|
| `genre` Talent, Compétence, Trait, Sort, objet | pastille au repos | C |
| `genre: 'caracteristique'` | rectangle, son abréviation | C |
| `genre: 'etat'`, `'sequelle'`, `'mutation'`, `'maladie'` | pastille à la cire | C |
| `malus` | ce qui dessert (un Défaut, une variation négative) : liseré et texte au sang | C |
| `choisie` | son détail est montré : au laiton, sans aperçu au survol | C |
| `refus` | au fer, son refus en bulle, ou au pied de son aperçu | C |

Un État porté en combat (le rang de l'actif, la fiche d'un combattant) est sa mention, son nombre d'exemplaires en `rang` ; au rang d'un combattant qui n'a pas la main, large de 100, son nom ne tient pas : il garde son sceau `menu` et ses exemplaires (`etatAuRang` de `sources/rendu.js`), son nom au survol. Restent d'un autre genre, hors de ces deux formes : la cellule d'une table (la pièce d'une couche d'armure, `armure` de `hotes/kit/fiche.ts`) et le compte d'une réserve (la Corruption face à son seuil, une `etiquette` en `compte`).

#### Puce et liste : `ligneDeListe`, `puce`, `separateur`

Signature : `ligneDeListe({ marque, nom, precision, fin, choisie, refus, apercu, cle })`, `ligneDeListe` de `hotes/kit/listes.ts`, `.ligne-de-liste` de `hotes/kit/lignes.css` ; les maquettes la lisent sous `Kit`. La ligne a 28 de haut, 34 quand elle porte une plaque, 44 quand elle porte un champ (64 de large, sa valeur centrée) ou une liste à choisir, en Fell 15, marge 0 8, filet dessous (`--filet-creme` sur bois). `marque` et `fin` sont des emplacements (une `puce(coche)` de `hotes/kit/listes.ts` : le losange, ou la coche au dessin `interface/fait` passé ; pictogramme, portrait, sceau avant le nom ; prix, plaque, étiquette, compte en chiffres après). `precision` passe dessous en Spectral italique 12,5 / 16, et la ligne prend 44. Un nom qui ne tient pas sur une ligne passe sur deux, à 44 aussi (`plier` de `S/gestes.js`) : aucun nom ne se coupe. `choisie` : bordure de laiton de 2 px sur un fond clair ; `refus` : pâlie, et sa raison en bulle au survol. Dans la fenêtre du bas, les plaques du bout se rangent dans `.options`, centrées à 8 l'une de l'autre, chacune de 104 au moins (`#jet .options` de `hotes/kit/lignes.css`). La classe émise est `.ligne-de-liste`.

| Variante | Forme | Portée |
|---|---|---|
| ligne | création, fiche, progression, commerce, soins, Compendium (rangées, renvois, familles), coop, éditeurs (Scènes, lieux, routes), fin de combat, naval, bord, bataille | C |
| `puce()` | losange, ou coche quand la ligne est choisie | C |
| `puce(coche)` | coche en trait | C |
| `separateur()` | « · » entre deux espaces, sans boîte (`display:contents`) ; les « · » écrits en texte dans `rendu.js` passent tous par lui, sauf le texte SVG de la frise (`R:910`) | C |

Variantes : **4**, celles du kit. La place d'un emplacement (largeur d'une plaque, d'un prix) est du placement de la feuille de famille. Restent hors de la liste : la ligne de l'Index du Compendium (`ligneDIndex`, nom et compte en colonnes), la couche du bivouac, la ligne du butin, l'objet du partage, la ligne du jet de nuit, la pastille posée sur une entité du combat (`R:518`) et les cartes de choix en liste (liste « hors des natures »).

### Natures qui ont une primitive, dispersée

#### Titres : `ruban`, `cartouche`, `titre`, `nom`

| Primitive, signature | Variantes d'aujourd'hui | Portée | Cible |
|---|---|---|---|
| `ruban(libelle)` ; `ruban` de `hotes/kit/kit.ts`, sous `Kit` | une forme : gothique 18, inter-lettre 0,6 (`hotes/kit/titres.css`) ; sa place hors du bord haut de son cadre se pose par un sélecteur de son conteneur ; les onglets la gardent (`.onglets .ruban`) | C | 1 |
| `cartouche({ icone, nom, sous, marque, taille, ferme, cle, attrs })` ; `cartouche` de `hotes/kit/figures.ts`, sous `Kit` | `titre` 31 / 44, marge −6 0 −5 (`hotes/kit/cadres.css`), dans le `cadre` du kit, `attrs` ceux de ce cadre (`AU_TITRE` de `S/gestes.js`), seule taille variable : la réduction par script d'un nom long (`R:1816`) ; `ligne` : son nom au cran `grand` du `nom`, le cartouche ouvert de la fiche du héros compris | C, C | 2 |
| `titre({ texte, cle, ecran })` ; `titre` de `hotes/kit/textes.ts`, sous `Kit` | le titre d'un panneau : gothique 28 / 40, marge −7 0 −5 (`hotes/kit/titres.css`), `--ivoire` ombré sur bois, `--sepia` sans ombre sur parchemin ; `ecran` : la forme du cartouche de titre, pour un titre de barre (Compendium, éditeurs) ; `cle` : le `data-texte` du relevé | C | 2 |
| `titreLibre({ sur, nom, filet, suite, toile, corps })` ; `titreLibre` de `hotes/kit/ouverture.ts`, sous `Kit` | 80 px (`hotes/kit/ouverture.css:6`) | C | 1 |
| `nom({ texte, taille, cle })` ; `nom` de `hotes/kit/textes.ts`, sous `Kit`, `hotes/kit/titres.css` | le nom gothique d'un acteur, trois crans : `grand` 22 / 30, `moyen` 18 / 24, `petit` 16 / 22 ; `--ivoire` ombré, `--sepia` sans ombre sur parchemin ; la classe émise est `.nom-propre` | C | 3 |

Variantes : **9**, celles du kit. Aucune feuille de famille ne change la forme d'un titre de ces rôles ; la disposition seule place ses voisins.

#### Filets : `filet`

Signature : `filet({ fondu, losange, or })`, `filet` de `hotes/kit/listes.ts`, `.filet` de `hotes/kit/lignes.css` ; les maquettes la lisent sous `Kit`. `filet()` nu se pose au-dessus d'une `rubrique` qui veut un trait. Le filet n'a pas de marge : l'écart à ses voisins et son retrait latéral sont posés par sa disposition (`#affaire>.fond>.filet`, `.affiche .filet`, `#rail .filet`…).

| Variante | Écrans, source | Portée |
|---|---|---|
| `nu`, `fondu`, `losange`, `fondu-losange` | partout ; 15, 5, 8 et 18 appels hors du kit, `or` 2 (accueil, menu de la partie) | C |

Variantes : **4**, celles du kit. Le trait de l'inspecteur, des options et de la nouvelle partie est un `filet()`, celui des entrées du menu un `filet({ fondu, or })`, la borne d'un round dans l'ordre du combat un `filet({ fondu })`. Les filets de bloc (bordure d'une rubrique ou d'une ligne) appartiennent à leur nature.

#### Bulles : `bulle`, `apercu`

| Primitive, signature | Forme | Portée |
|---|---|---|
| `bulle(texte, attrs)` de `hotes/kit/kit.ts`, `.bulle-refus` de `hotes/kit/bulles.css` ; `raison(texte, { survolee })` (`S/gestes.js`) la pose ouverte, mobile `survol` ; au web, `installerLesSurvols` (`hotes/kit/survols.ts`) la pose au survol d'un `data-bulle` | une ligne jusqu'à 320 px, puis à la ligne ; Spectral italique 13 / 17 ; `survolee: false` : cachée, sans `data-dessus`. En ligne (`.raison-de-refus`, `S/gestes.css`), elle garde la taille de la ligne secondaire qu'elle remplace | C |
| `apercu({ nom, nature, corps, planche, pied }, { vers, attrs })` de `hotes/kit/kit.ts`, `.apercu` de `hotes/kit/bulles.css` ; `apercuSurvole({ nom, nature, corps, vers, style })` (`S/gestes.js`) le pose ouvert, mobile `survol` ; au web, `installerLesSurvols` le pose au survol d'un `data-apercu` (`apercuDe`) ; `corps` est un emplacement | tête : le `nom` grand, la nature en `sousTitre` à sa droite ; le corps : aux maquettes `tableDApercu` (`S/gestes.js`, `.apercu .defile.table` de `S/gestes.css`), des lignes `tabulaire` à hauteur fixe de 125 qui défile, `p` en italique 13 / 17, `.pied` ; au web, le texte rendu, la `planche` sur bois, le refus au pied | C |

Variantes : **2**, celles du kit. Toute infobulle native (`title`) est devenue une `raison` cachée tant que son élément n'est pas survolé (le détail d'une carte courte, conséquences, cases du profil…), ou le `data-bulle` que le kit pose au survol (une case de `rangeeDeBourses`) ; les surcharges de famille de la bulle ne gardent que leur position, celles de l'aperçu sont parties.

#### Plaques et boutons : `plaque`, `rond`, `outil`, `medaillon`

Signature : `plaque(libelle, attrs, { taille, armee, fermee, survol, gauche, aLaLigne, icone, numero, prix, titre, bulle })`, `plaque` de `hotes/kit/kit.ts`, `.plaque` de `hotes/kit/plaques.css` ; les maquettes la lisent sous `Kit`. Ni `classe` ni `style` : son placement est celui de son conteneur dans la feuille de l'écran ; `bulle` : sa bulle de refus montrée ouverte (`raison`) ; `aLaLigne` : son libellé trop long passe à la ligne, la plaque à sa hauteur. Libellé du kit à quatre tailles : `petite` 13, `moyenne` 15, `appel` 18, `geste` (la rangée des gestes de la fenêtre du bas, au centre, trois lignes au plus, 13 / 12) ; un nombre seul va dans `prix` (Chiffres 12,5, `.prix.seul` sans marge). Le médaillon (`medaillon` de `hotes/kit/kit.ts`, `.medaillon` de `hotes/kit/ronds.css`) a l'état `vise`, à la place des halos écrits à la main. L'action de coin (`actionDeCoin(plaques, attrs)` de `hotes/kit/kit.ts`, `.action-de-coin` de `hotes/kit/plaques.css`) empile ses plaques moyennes au coin bas-droit, la principale au-dessus.

| Variante | Écrans, source | Portée |
|---|---|---|
| `petite` 28, `moyenne` 40, `appel` 52 | partout ; `S/gestes.css:163`, `:138` | C |
| `geste-de-scene` | exploration ; `R:1344` | P |
| `geste-d-inspecteur` | éditeurs ; `R:815` | C |
| `case-rapide` | combat ; `R:444` | P |

Variantes : **4**, celles du kit ; les surcharges de libellé des feuilles de famille sont parties, l'alignement (`justify-content`) reste du placement.

#### Cartes de choix : `carte`

Signature : `carte({ nom, sous, attrs, portrait, corps, marque, titre, bulle, apercu, armee, fermee, choisie, hors, retrait, courte, funeste })`, `carte` de `hotes/kit/figures.ts`, un `<button>`, `.plaque.carte` de `hotes/kit/plaques.css` ; les maquettes la lisent sous `Kit`. Ni `classe` ni `style` : son placement est celui de son conteneur dans la feuille de l'écran. `marque`, son étiquette, a sa ligne sous le portrait et le texte, de toute la largeur intérieure (au bout de la ligne en liste) ; `titre` : la bulle de son survol (`data-bulle`) ; `bulle` : sa bulle montrée ouverte (`raison`), en fin de son contenu. Les maquettes écrivent `sous` depuis `LigneDeCarte` (`S/maquettes/maquette.ts`).

| Variante | Écrans, source | Portée |
|---|---|---|
| `carte` 92 px | fenêtre du bas ; `hotes/kit/plaques.css` | C |
| `courte` 26 px | réglage d'un jet, lots en cale ; `hotes/kit/plaques.css` | C |
| `liste` | choix en liste ; `hotes/kit/plaques.css` | C |
| `evenement` 76 px | arrêt du voyage ; `S/voyage/voyage.css:31` | P |
| `paie` | arrêt à parts ; `S/voyage/voyage.css:36` | P |
| `navale` 70 px | dossier ; `S/voyage/navale.css:24` | P |

Variantes : **6 aujourd'hui** (3 propres). **Cible : 3.**

#### Jauges, pas, réglette et segments : `jauge`, `rangDePas`, `reglette`, `segments`

Signatures : `jauge(part, { teinte, taille, ajout })` de `hotes/kit/kit.ts` ; `rangDePas({ pleins, total, taille, teinte, forme })`
et `reglette(part, largeur, { prise })` de `hotes/kit/marques.ts` ; `segments(options, la, attrs, { egaux })` de `hotes/kit/saisies.ts`,
chaque option `[clé, nom, refus]` un bouton. Leurs règles : `.jauge`, `.pas`, `.reglette`, `.segments` de `hotes/kit/jauges.css`.
Les maquettes les lisent sous `Kit` ; `ouiNon(v)` (`S/gestes.js`) appelle `Kit.segments`.

| Primitive | Forme | Portée |
|---|---|---|
| `jauge` | `fine` 6, `forte` 8 ; teintes `cire`, `or` ; `ajout` hachuré à la suite | C |
| `reglette` | `largeur` 118 par défaut, `null` : celle de son hôte | P |
| `rangDePas` | `losanges` (défaut) : écart 8, `moyen` ou `petit` 11, teinte `cire` ; bois par défaut, parchemin sous `.parchemin` ; `clous` : ronds d'or de 9, écart 3, un écart de plus après le cinquième | C |
| `segments` | Fell SC 13, marge `3px 11px 4px` ; `egaux` : cases de 46, sans marge horizontale | C |

Variantes : **5**, celles du kit ; les deux `pas-petit` et les `clous` de la création n'ont plus de règle propre.

#### Portrait et rang : `portrait`, `rang`

Signatures : `portrait(buste, camp, { taille, choisi, classe })` de `hotes/kit/kit.ts`, `buste` un dessin rendu (un buste
de `BUSTES`, `hotes/kit/bustes.ts` ; d'une place `libre`, son pictogramme) ; `rang({ portrait, nom, gothique, sous,
corps, fin, ennemi, classe, cle })` de `hotes/kit/figures.ts`. Leurs règles : `.portrait` et `.rang` de
`hotes/kit/portraits.css`. Les maquettes les lisent sous `Kit` ; `portraitDuBuste(nom, { camp, taille, choisi, classe })`
(`S/gestes.js`) appelle `Kit.portrait` avec le buste nommé et son camp (`CAMP`, `heros` sinon), la place libre sans nom.
Le nom du rang tient sur une ligne ; `cle` nomme ce nom au relevé.

#### Défilé, colonne et issue : `defile`, `colonne`, `issue`

Signatures : `defile(contenu, { classe, liste, cle })`, `colonne({ tete, corps, pied, geste, note, liste, place })` et
`issue(texte, { suite, geste, cle, attrs })` de `hotes/kit/pages.ts` ; `place` (type `Place`) rend les attributs de la
place d'une part, de son nom (`data-place="<nom>"` sans elle). Leurs règles : `.defile`, `.colonne-de-panneau` et
`.issue-du-combat` de `hotes/kit/pages.css`. Les maquettes les lisent sous `Kit` ; `colonneAuxPlaces(cadre, parts)`
(`S/gestes.js`) pose chaque part au rect de sa place (`aLaPlace` : `cadre/<part>`, `cadre/plein` sans tête) ;
`issueAuxPlaces(texte, { suite, geste })` et `fenetreDuBas(ruban, places, plaques, { classe, reserve })` de
`hotes/kit/ecran.ts` posent chacune ses parts à leur rect de `PLACES` : l'issue l'une sous l'autre (`issue/suite`,
`issue/geste`), chacune au moins de sa hauteur, une suite sur deux lignes descendant la sortie d'autant ; la fenêtre
en style relatif (`fenetre/<place>`), sa rangée de gestes posée seulement quand elle porte une plaque ou la réserve ;
`suites` et `paginer` (`S/gestes.js`) restent aux maquettes.

#### Onglets et signets : `onglets`, `signets`

Signatures : `onglets(noms, actif, { place })` (`noms` en `[id, nom]`, l'actif par son id, ruban ; les autres des
plaques `data-a="onglet" data-k`) et `signets(sections, ouverte, { attrs })` (des `<button>` par `id`, l'ouverte
pressée) de `hotes/kit/kit.ts`. Leurs règles : `.onglets`, `.signets` et `.signet` de `hotes/kit/onglets.css`. Les
maquettes les lisent sous `Kit` ; `ongletsAuxPlaces(noms, active, cadre)` (`S/gestes.js`) pose chaque onglet au rect
de sa place `cadre/onglet-k`, une section `null` laissant la sienne vide.

#### Les autres primitives

| Nature, primitive | Signature cible | Variantes d'aujourd'hui | Portée | Cible |
|---|---|---|---|---|
| Bourse : `bourse`, `rangeeDeBourses` de `hotes/kit/figures.ts`, `.qui-paie`, `.bourses`, `.case-bourse` de `hotes/kit/bourses.css` | `bourse({ icone, heros, avoir } \| { icone, parts, total })`, chaque part `{ nom, part, avoir, reglage }` ; `rangeeDeBourses({ icone, parts, total })`, chaque part avec son `portrait`, son détail en `data-bulle` | `seule`, `a-parts`, `rangee` | C | 3 |
| Réserve : `reserves` de `hotes/kit/marques.ts`, `.en-reserve` de `hotes/kit/ronds.css` | `reserves(jetons, taille)`, au kit | `petit`, `grand` ; le compteur nommé est parti (fiche du combat en `grand`, nom au survol) | C | 2 |
| Conséquence : `consequences` de `hotes/kit/jet.ts` | `consequences(liste)` | `avec-icone`, `sans-icone` | C | 2 |
| Issue d'un jet : `verdict` de `hotes/kit/jet.ts` | `verdict({ … })` | `mot-du-jet`, `issue-de-camp` (`campDuTesteur`, `hotes/kit/jet.ts`), `issue-subie` (`R:233`, `R:246`) | C | 2 |

Variantes : **22 aujourd'hui** (1 propre). **Cible : 19.**

Les primitives hors kit entrent au kit avec le lot qui les migre : `S/lieux-et-nuit/commun.js` (bandeau, hôte, rail) ; le poste et la marque d’une chose de la scène y sont (`poste`, `marqueDeScene` de `hotes/kit/scene.ts`).

### Natures que les tables d'essai ajoutent

Lues dans `voyage`, la fiche du héros et la création seulement (`docs/plans/2026-11-21-tables-d-essai.md`). Les autres gabarits en révéleront d'autres.

| Nature, primitive à créer | Variantes d'aujourd'hui, source | Cible |
|---|---|---|
| Identité : `identite({ portrait, nom, lignes })` | tête de fiche `R:1619`, tête de présentation `R:1596` | 1 |
| Profil : `profil`, `caseDeProfil({ abreviation, valeur, designee, porte })` | création `R:1516`, fiche `R:1629`, progression `R:1673`, fiche lue du combat `R:492` | 2 |
| Niche : `niche({ figure })` | `R:1493`, `R:1627` | 1 |
| Chemin : `chemin({ etapes, rang })` | étapes de création `R:1478`, stations de carrière `R:1692` | 1 |
| Tirage : `tirage({ sceau, rubrique, valeur })` | `R:1521`, `R:1576` | 1 |
| Objet : `objet({ illustration, nom, note, choisi })` | `R:1575` | 1 |
| Saisie : `saisie({ libelle, texte, enSaisie })` | ligne écrite `R:1586`, `champ(libelle, attrs, { valeur, attente, nature, enSaisie })` de `hotes/kit/saisies.ts` (`.champ` de `hotes/kit/saisies.css`) ; `enSaisie` : l'état de dessin d'un champ qu'on remplit, sa valeur et un curseur fixe au bout, que seules les maquettes posent | 1 |
| Prose : `prose({ texte, variante })` | `prose`, `pied`, `nature` (`R:1519`, `R:1562`, `R:1643`) | 1 |
| Fond : `fond({ matiere })` | le mur, `R:1652` | 1 |
| Récit : `recit({ rubrique, texte })` | `R:884` | 1 |

Variantes : **21 aujourd'hui**. **Cible : 11.**

### Synthèse

| Nature | Variantes aujourd'hui | dont propres à un écran | Surcharges | Variantes cibles |
|---|---|---|---|---|
| Ligne libellé-valeur | 15 | 7 | 0 | 4 |
| Rubrique | 7 | 1 | 0 | 3 |
| Sous-titre | 6 | 3 | 0 | 1 |
| Note | 13 | 6 | 0 | 3 |
| Étiquette | 8 | 3 | 15 | 3 |
| Puce et liste | 14 | 7 | 0 | 4 |
| Titres (ruban 1, cartouche 3, titre 2, titre libre 1, nom 6) | 13 | 1 | 0 | 9 |
| Filets | 8 | 2 | 12 | 4 |
| Bulles (refus, aperçu, infobulle) | 5 | 2 | 16 | 2 |
| Plaques et boutons | 6 | 2 | 5 | 3 |
| Cartes de choix | 6 | 3 | 0 | 3 |
| Jauges | 7 | 2 | 0 | 5 |
| Bourse | 3 | 0 | 0 | 3 |
| Réserve | 4 | 1 | 0 | 2 |
| Conséquence | 2 | 0 | 0 | 2 |
| Issue | 4 | 0 | 0 | 3 |
| Colonne | 2 | 0 | 0 | 2 |
| Défilement | 4 | 0 | 0 | 4 |
| Onglets | 3 | 0 | 0 | 3 |
| Jeton | 0 (trois homonymes rangés ailleurs) | 0 | 0 | 0 |
| **Total des 20 natures** | **141** | **51** | **48** | **63** |
| Natures ajoutées par les tables d'essai (10) | 21 | non relevé | non relevé | 11 |

**Ce que le catalogue laisse ouvert.** Le relevé `brut` nomme des éléments que cette section ne range sous aucune nature, faute d'avoir lu leur gabarit : `fenetre-du-bas`, le pilote (`p.vieux` ×86, `p.ombre`, `p.borne-j`, `div.camp`, `div.regle`, `div.enjeu`, `div.pv`, `div.bascules`, `div.annonce`, `div.rangees`), `combat` (`div.action`, `div.situation`, `div.rapides`), `recit` (`div.gains`, `div.vaincus`, `div.lignes-b`), le reste de `fiche` (`div.talent`, `div.bourse-px`, `div.exigences`, `div.bloc-t`, `div.arme`, `div.embarquee`, `p.livre`), `consultation` (`div.groupe`, `div.livres`, `div.noms`, `div.familles`, `div.categories`), `gestion` (`div.tourne`, `div.affiche`, `div.avis-cloues`, `div.code`, `div.mj`), `ouverture` (`div.solde`, `div.reprise`, `div.tome`, `div.campagne`), `lieu-et-voyage` hors voyage (`div.couche`, `div.ost`, `div.voies`, `div.patient`, `div.forces`) et `edition` (`div.pinceau`, `div.terrains`). Chacun reçoit sa nature dans le lot de son gabarit ; une nature neuve passe par un « À valider ».

Part de design seule : ce document tranche, il ne code rien. Il n'y a pas de troisième kit : la définition unique de
chaque pièce commune va dans `sources/gestes.js` et `sources/gestes.css`, que `sources/rendu.html` charge
après le paquet du kit commun (`hotes/kit`, entrée `sources/paquet-du-kit.ts`, sous `globalThis.Kit`, #5236). Après
migration, `combat/socle.js`, `combat/combat.css`, `lieux-et-nuit/commun.js` et `lieux-et-nuit/commun.css` ne gardent
que ce qui est propre à leurs écrans (§ 5). Relevé de départ : `/mnt/project-files/kit-commun/inventaire.md`.

Abréviations : `S/` = `hotes/godot/cibles/propositions/sources/`. Aucune maquette de `propositions/` n'est validée
(`combat.md:5`, `lieux-et-nuit.md:4`…) ; les seules pages jugées sont `../maquettes/` (combat, lieu, voyage, fiche,
options), dont les deux socles dérivent chacun. En cas d'écart, la valeur retenue est donc celle qui sert le plus de
pages ou qui s'accorde avec la pièce voisine, et la raison le dit.

## 1. Teintes : les jetons de `:root`

Les jetons vivent dans `hotes/kit/jetons.css`, seule source de la tête du kit (polices, `:root`, matières), que
`S/gestes.css` importe (#5236). Les couleurs en dur des deux socles se rangent sous les jetons
ci-dessous ; aucune autre couleur n'est écrite hors de `:root`. Les textures SVG (`poserLesTextures` de `hotes/kit/kit.ts`, le grain de `gestes.js`) gardent
leurs matrices telles quelles : ce sont des images, pas des teintes.

| Jeton | Valeur | Remplace (valeurs voisines fondues) | Emploi |
|---|---|---|---|
| `--ivoire` | `#f3e6c6` | `#f0e2c2`, `#f4e8ca`, `#f1e4c4`, `#f6ead0`, `#f3e6c6` | noms et libellés clairs sur bois |
| `--creme` (existant) | `#e9dcc0` | `#e6dabd`, `#eadfc4`, `#efe4c8`, `#e2d5b6` | texte courant sur bois |
| `--or-eclat` | `#f3dc93` | | haut du laiton armé, reflet |
| `--or-moyen` | `#c39c44` | `#b8923a`, `#c9a44c` | milieu du laiton armé |
| `--laiton` | `#a8842f` | `#9a7830` | laiton patiné |
| `--laiton-ombre` | `#4a3410` | `#5d4313` | bords de la matière laiton |
| `--encre` (existant) | `#2a1d12` | `#2a1a08` (texte sur laiton armé) | une seule encre |
| `--encre-2` (existant) | `#5a4530` | `#4a3420`, `#6b5a40` | encre secondaire, losanges sur parchemin |
| `--sepia` | `#3a1a10` | | titres gothiques sur parchemin |
| `--rouille` | `#5a2a12` | `#6b1c10` | rubriques sur parchemin |
| `--chene` | `#3b2718` | `#3a2517` | haut du bois, cœur des disques |
| `--bois` (existant) | `#2a1a10` | `#2b1b11`, `#24160d`, `#1f130b` | milieu du bois |
| `--chene-nuit` | `#1b100a` | `#1a0f08`, `#150c07` | bas du bois, bord des disques |
| `--lit` | `#0d0806` | `#120b07`, `#120a06`, `#150c07` (segments sur bois) | lit des jauges, champs et cases sur bois |
| `--fer-clair` | `#3a3833` | `#34322e` | matière fer |
| `--fer-eclat` | `#4a4740` | | reflet de la matière fer |
| `--fer-mat` | `#26231f` | `#2a2824` | haut d'une pièce fermée |
| `--fer-sombre` | `#131210` | `#141311`, `#17161a`, `#121114` | bas d'une pièce fermée |
| `--eteint` | `#8d8474` | `#7d7668` | texte ET pictogramme d'une pièce fermée |
| `--cire-sombre` | `#5a130b` | | bord du sceau |
| `--sang` | `#7c1f14` | | bas de la vie, plein du curseur, « échec » |
| `--encre-cire` | `#3a0c06` | | pictogramme gravé dans le sceau |
| `--lie`, `--lie-sombre` | `#5b1d14`, `#3c110b` | | ruban |
| `--vert-clair`, `--vert`, `--vert-sombre` | `#86a35a`, `#4c6a30`, `#22361a` | | sceau de réussite |
| `--parchemin-clair`, `--parchemin`, `--parchemin-sombre` | `#e6d5ad`, `#d6c196`, `#b89f6e` | `#d8c49a`, `#d3bf92`, `#cdb88a` | matière parchemin, pointes des bulles |
| `--toile-clair`, `--toile`, `--toile-sombre` | `#d9c69b`, `#a58d62`, `#6d5a3c` | | fond de portrait héros |
| `--ennemi-clair`, `--ennemi`, `--ennemi-sombre` | `#9a4030`, `#6a2015`, `#2e0c08` | | fond de portrait ennemi |
| `--pnj-clair`, `--pnj`, `--pnj-sombre` | `#8f8672`, `#5f5747`, `#37322a` | | fond de portrait PNJ |
| `--buste`, `--buste-ennemi`, `--buste-pnj` | `#2a1f17`, `#170a08`, `#14100c` | | silhouette du buste, par camp |
| `--chevelure` | `#1c1410` | `#15100c`, `#0c0605` | détails sombres d'un buste |
| `--contour` | `#150d04` | `#1a1005`, `#0c0705` | liseré sombre autour d'une pièce |
| `--filet-or` | `rgba(226,192,106,.35)` | `.3`, `.45` | liseré d'or (cadre, médaillon, lit des jauges, ruban) |
| `--filet-or-vif` | `rgba(226,192,106,.8)` | `.6` | liseré d'une pièce visée |
| `--filet-encre` | `rgba(60,40,20,.45)` | `.42`, `.4`, `.35`, `.5`, `.55`, `.6` | filets et séparations sur parchemin |
| `--trait-encre` | `rgba(60,40,20,.7)` | `.75` | contour d'un contrôle sur parchemin |
| `--filet-creme` | `rgba(201,185,149,.45)` | `.4`, `.6` | filets et cases vides sur bois |
| `--halo` | `rgba(255,214,140,.5)` | `.45`, `.55` | pièce armée |
| `--halo-vif` | `rgba(255,214,140,.75)` | `.7`, `.8`, `.9`, `.95` | pièce choisie, visée, outil ouvert |
| `--halo-ennemi` | `rgba(224,85,58,.6)` | | ennemi actif |
| `--reflet` | `rgba(255,220,160,.12)` | `.10`, `.07` | arête haute du bois |
| `--reflet-vif` | `rgba(255,245,200,.7)` | | arête haute du laiton armé |
| `--voile` | `rgba(255,245,215,.25)` | `.18`, `.2`, `.35` | fond d'un contrôle au repos sur parchemin |
| `--voile-fort` | `rgba(255,248,222,.55)` | `rgba(255,240,190,.5)` | champ de saisie sur parchemin |
| `--brou` | `rgba(70,40,10,.5)` | `rgba(90,60,20,.4)`, `rgba(60,35,5,.55)` | ombre intérieure du parchemin |
| `--ombre`, `--ombre-forte` | `rgba(0,0,0,.6)`, `rgba(0,0,0,.8)` | `.55`, `.65`, `.7`, `.75`, `.85` | ombres portées et intérieures |
| `--noir` | `#000` | | fonds, dégradés d'écran |

Police des chiffres : une seule classe `.chiffres` (`"Chiffres"` = Open Sans SemiBold, celle du jeu Godot, lue au
kit commun, `hotes/kit/polices/OpenSans-SemiBold.ttf`) ; Grenze pour le chiffre d'un disque ou d'un sceau. Écartées : `.lin`
(la même police sous un second nom) et `.lineale` (Inter). Voir § 6, point 1.

## 2. Pièces : valeur retenue, valeurs écartées, raison

| Pièce | Valeur retenue | Valeurs écartées (fichier:ligne) | Raison |
|---|---|---|---|
| **Cadre** (`.cadre`, `.fond`, ferrures, clou) | `hotes/kit/cadres.css` ; liseré du fond = `--filet-or`, y compris sur `.fond.bois` | `commun.css:4` (liseré `.3`, ombre intérieure `30px` noire) | une seule règle de fond ; l'écart `.3`/`.35` ne se voit pas |
| **Cadre : fonction** | `cadre(contenu, { ruban, fond, classe, tete, attrs, ferre })`, `cadre` de `hotes/kit/kit.ts`, sous `Kit` (`ferre: false` : sans ferrures, `#regard`, les parts du carton) ; sa place dans une maquette (`id`, `data-piece`, géométrie en px) : `attrs: pose(id, { piece, left, top, width, height })` de `S/gestes.js` | assemblages à la main de `titre`, `bandeau`, `rail` (`commun.js:120-135`), `meuble` (`socle.js:76`) | seule fonction existante, déjà la plus générale |
| **Clous d'un meuble** | `clouer(cases)`, `clouer` de `hotes/kit/marques.ts`, sous `Kit` : sans `cases`, le rythme du meuble (haut .0593 .2797 .7203 .9407, bas + .5 ; y = 3) ; avec `cases`, celui d'un bandeau de `cases` héros (.05, chaque séparation, .945, haut et bas : .05 .25 .5 .75 .945 pour quatre) | positions en pixels du bandeau (`commun.js:144`) | les clous `quarts` tombent sur les séparations des quatre héros : deux rythmes réels, pas un. **Clous et ruban** : le ruban se dessine au-dessus de tout son cadre, clous compris, et aucun clou du haut ne reste à moins de 12 px d'un bord du ruban (queues comprises) : `cadre(…, { ruban })` retire ce clou, il ne le déplace pas. Les clous du bas ne sont jamais touchés |
| **Grain** | opacité `.2`, posée par `#grain` en CSS ; `monter(pieces)` unique = pose des pièces + grain, sans clou | `.3` en ligne (`socle.js:100`) ; `monter` à clous (`socle.js:97-101`, `commun.js:141-146`) | `.2` sert 97 pages et laisse les petits corps italiques nets ; les clous relèvent du gabarit, qui appelle `clouer` |
| **Dégradé `vignette`** | `#000` 0 à .5, .4 à .82, **.8** à 1 ; centre .5/.44, rayon .74 | .82 (`commun.js:9`) | écart invisible ; valeur du socle le plus ancien |
| **Dégradé `haut`** | `#000` **.6** → 0 | `#080a14` .78 (`socle.js:10`) | le bleu nuit est le ciel de la cour, pas une matière : il assombrirait les 97 scènes de jour ; la cour le repose dans `cour.js` si elle le veut |
| **Dégradé `bas`** | `#000` 0 → **.85** | .82 (`socle.js:11`) | le bas porte les meubles : le plus sombre des deux |
| **`flou(id, σ)`** | région `-40%` / `180%` ; jeu unique `f1` .8, `f2` 2, `f4` 4, `f6` 6, `f8` 8, `f18` 18 | région `-30%` / `160%` (`socle.js:7`) ; jeux partiels (`socle.js:8`, `commun.js:6`) | la région large ne coupe aucun halo ; l'union des sigma |
| `gauche`, `lueur`, `coeur`, `rims` | restent dans leur socle (un seul emploi chacun) | | propres à un écran |
| **Plaque : gabarit** | hauteur **40**, marge 2, rayon 3/2, Fell SC **15 px**, interlettrage 1, contenu `0 10px`, écart 9, pictogramme **19** ; dans la rangée des gestes de la fenêtre du bas, la plaque prend la largeur de son emplacement (`PLACES`, `rendu.js`) et son libellé, centré, passe à **13/12 px** sur trois lignes au plus | h 44, 15.5 px, marge de contenu 0, pictogramme 21 (`combat.css:63-64`, `socle.js:52`) | 40/15 sert 97 pages et déjà les suites du jet en combat |
| **Plaque : échelle** | `moyenne` 40 / 15 px (défaut) ; `petite` 28 / 13 px (options du jet) ; `appel` 52 / 18 px, interlettrage 1.4, écart 12 (l'appel à l'action d'un écran : « Commencer », « Clore », « Terminer », entrées de l'accueil et du menu, issue du combat). Aucune hauteur de plaque ne se surcharge en page : 24 à 34 → `petite`, 36 à 46 → `moyenne`, 48 à 52 → `appel` | 44 (`combat.css:63`), 38 (`commun.css:101`), 34 (`combat.css:119`) → `moyenne` ; 28 = `petite` | deux hauteurs réelles ; 34, 38 et 44 sont la même plaque à 2-6 px près |
| **Plaque : repos** | radial `120% 140% at 50% 0%`, `--chene` → `--chene-nuit` 75 %, texte `--or`, arête `--reflet` | (identiques) | |
| **Plaque : survol** | repos + texte `--or-eclat`, liseré intérieur `--filet-or-vif`, halo `0 0 8px var(--halo)` | aucun état dessiné dans les maquettes ; Godot a `bouton-survol` | l'état manquait : il annonce l'armé sans le plagier, avec les jetons existants |
| **Plaque : armée** | linéaire `--or-eclat` / `--or-moyen` 55 % / `--or-sombre`, texte `--encre`, intérieur `inset 0 0 0 1px` + arête `inset 0 1px 0 var(--reflet-vif)`, extérieur `0 2px 4px` + halo `0 0 14px var(--halo)` | creux `inset 0 2px 5px rgba(60,35,5,.55)`, portée `0 1px 2px` (`combat.css:65-66`) ; halo .45 (`commun.css:32`) ; sans halo | l'arête claire dit « laiton plein » ; le creux la faisait lire comme enfoncée |
| **Plaque : fermée** | radial `--fer-mat` → `--fer-sombre`, texte et pictogramme `--eteint`, sans arête | `#2a2824` / `#141311` (`commun.css:34`) ; pictogramme `#7d7668` (`socle.js:52`) | mêmes teintes que le bouton rond fermé (`hotes/kit/ronds.css`, `.bouton-rond.ferme`) ; libellé et pictogramme d'une même teinte |
| **Plaque : prix** | `.prix` à droite (`margin-left:auto`), `.chiffres` 12.5 px | `.lineale` (Inter) ; `font-family` écrite en ligne (`commun.css:35`) | police de chiffres unique (§ 1) |
| **Plaque : carte** | hauteur fixe **92**, largeur de son emplacement (`PLACES`, `rendu.js`) dans la fenêtre du bas, élastique de **200 à 262** dans une rangée ailleurs, à parts égales, écart 9 ; contenu à gauche, écart 13, portrait `moyen`, nom gothique **16/19** sur deux lignes au plus et sous-titre Spectral **13/16** sur trois (sa plus longue ligne passe à la ligne quand la carte est étroite), avec ou sans portrait. Sous 200 de large, ou à partir de quatre cartes, la rangée n'existe plus : les choix se lisent en liste (lignes de 36 à l'écart 5 ; 44 quand le détail d'une carte ne tient pas sur sa ligne et passe en deux, `ranger`), paginée par trois à la page de la carte choisie, « 1-3 sur 5 » (`cartesDu`, `rendu.js`). Primitive : `carte` de `hotes/kit/figures.ts`, règles `.plaque.carte` de `hotes/kit/plaques.css` | largeur fixe 262 et nom 20/23 sur une ligne ; portrait `54 × 66` → `moyen` 48 × 58 ; tailles de texte reposées par le rendu (`rendu.css:27-28`) | trois cartes de 262 ne tiennent pas entre les deux camps d'une fenêtre de 960 ; une seule taille de texte, lisible à 200 comme à 262. C'est la seule pièce du kit qui s'étire, et seulement en largeur |
| **Plaque : variantes** | `gauche` (contenu à gauche) ; `plaque(libelle, attrs, { armee, fermee, survol, gauche, icone, numero, prix, taille, titre, bulle })`, `taille` `petite`, `moyenne`, `appel` ou `geste`, un nombre seul dans `prix` ; `numero` : la touche en tête, rond `--lit` de 19 px liseré `--filet-or-vif` (réponses du dialogue, sorts rapides) | signature sans `prix`/`style` (`socle.js:52`) | l'union des deux signatures, compatibles |
| **Bouton rond : gabarit** | `rond` de `hotes/kit/kit.ts`, `.bouton-rond` de `hotes/kit/ronds.css` ; pictogramme `--or` ; fermé = fer, pictogramme `--eteint` ; armé (outil ouvert) = laiton plein, pictogramme `--encre`, halo `0 0 14px var(--halo-vif)` ; survol = halo `0 0 8px var(--halo)` ; un rond qui n'est pas une action (coche, pastille) est une marque (`{ marque: true }` de `rond`) : le même habit, en image nommée qui ne se presse pas | fermé `#7d7668` (`socle.js:51`, `commun.js:113`, `gestes.js`) | une teinte d'éteint ; l'armé reprend `combat.css:112-114` |
| **Bouton rond : échelle** | `menu` **20** (marge 2, picto 11) · `petit` **34** (marge 3, picto 18) · `moyen` **44** (marge 4, picto 20) · `grand` **52** (marge 4, picto 24) · `maitre` **92** (marge 5, picto 44) | 16, 24 → `menu` ; 30 (`combat.css:85`), 32, 36, 38 (`combat.css:77`) → `petit` ; 40 (`gestes.css:57`) → `moyen` ; 50 (`commun.css:63`) → `grand` | treize tailles pour cinq rôles : réglage, outil, coin de panneau, sortie de lieu, fin du tour |
| **Croix** | `moyen` 44, droite 22, haut 18 (`croix` de `hotes/kit/kit.ts`, `.croix` de `hotes/kit/ronds.css`) | `top:76px` (`combat.css:80`) reste une règle de l'écran de combat (la croix y passe sous `#systeme`) | inchangée |
| **Retour** | `grand` 52, libellé rubrique 14.5 px `--ivoire`, écart 13 (`retour` de `hotes/kit/kit.ts`, `.retour` de `hotes/kit/ronds.css`) | | inchangée |
| **Ouvrir** | `moyen` **44**, libellé 13.5 px, écart 11 | 40 (`ouvrir` de `hotes/kit/kit.ts`, `.ouvrir` de `hotes/kit/ronds.css`) | même rôle que la croix : un écran posé ; 40 était seul de sa taille |
| **Coins** (journal, système) | `grand` 52 | 50 (`commun.css:63`) ; `#systeme` 44 (`combat.css:79`) reste `moyen` | 50 et 52 ne se distinguent pas |
| **Outil à libellé** | `outil(dessin, libelle, attrs, { ouvert, ferme, taille })` de `hotes/kit/kit.ts` : rond `petit` 34 + libellé Fell SC 11.5 px, interlettrage .7, `--creme-2`, largeur 88, écart 3 ; ouvert = rond armé, libellé `--ivoire` | montage en ligne avec `.replace` (`socle.js:83`) ; `#tour-outils` 38 (`combat.css:77`) → `petit` | la pièce existait sans fonction |
| **Pastille de jet** (`.pst`) | supprimée : c'est `rond(nom, …, 'menu', { arme: true, marque: true })`, 20 px | `.pst` 26 (`commun.css:20-21`), 22 (`commun.css:136`), 20, 23, 24 par page ; `pastille()` (`commun.js:116`) | même disque de laiton plein que l'outil ouvert ; elle voisine le sceau `menu` de 20 |
| **Médaillon** (rond à pictogramme) | radial `--chene` → `--chene-nuit` 72 %, liseré `--filet-or`, ombre `0 3px 6px` ; états : repos (laiton, picto `--or`), fermé (fer, picto `--eteint`), inerte (fer, picto `--creme` : celui du cartouche de titre, qui ne se presse pas) | radial vers `#150c07` (`commun.css:43`) ; fer + crème écrit à la main (`commun.js:119`) | le même disque que le bouton rond ; l'inerte devient un état nommé |
| **Médaillon : échelle** | `grand` **54** (marge 4, picto 27) · `moyen` **40** (marge 3, picto 20) · `petit` **30** (marge 3, picto 15) | 46, 44 (`commun.css:69`), 42, 38 (`commun.css:44`) → `moyen` ; 34, 32, 30 (`commun.css:71`) → `petit` ; pictos libres 17, 19, 21 | huit tailles pour trois rôles : titre, poste ou bourse, tenant |
| **Disque numéroté** (ex-`medaillon` du combat) | `.disque` : fer, cœur radial `--chene` → `--chene-nuit` 70 %, chiffre **Grenze Gotisch 600** `--ivoire` ; vide = `--fer-mat` → `--fer-sombre`, chiffre `--eteint` | Lineale 18 px (`combat.css:225`) ; couleurs `#f1e4c4` (`combat.css:35`), `#f3e6c6` | le chiffre gravé dans un disque est un ornement, comme `.chiffre`, `#round .n` et le sceau du résultat, tous en Grenze |
| **Disque : échelle** | `grand` **42** (marge 3, 20 px) · `moyen` **32** (marge 3, 16 px) · `petit` **28** (marge 2, 16 px) | 46 → `grand` ; `.anneau` (`combat.css:224`) = `grand` | trois rôles : réserve de la fiche, borne du round, réserve du jet |
| **Sceau** | radial `circle at 38% 30%`, `--cire-clair` → `--cire` 50 % → `--cire-sombre`, rayon `48% 52% 55% 45% / 52% 46% 54% 48%`, ombre et reliefs de `commun.css:19` ; contenu : pictogramme `--encre-cire`, ou chiffre Grenze 600 ; états `reussite` (verts) et `vide` (empreinte, `hotes/kit/ronds.css:33`) | `#d2553a` → `--cire-clair` ; deux règles identiques (`combat.css:57`, `commun.css:19`) | le résultat du jet est le même sceau, plus grand |
| **Sceau : échelle** | `menu` **20** (picto 12) · `petit` **28** (picto 15) · `moyen` **38** (picto 20) · `grand` **50** (picto 26, chiffre 27 px) · `maitre` **62** (picto 32) | 19, 22, 24 → `menu` ; 26 (`commun.css:19`), 30 (`combat.css:57`) → `petit` ; 58 (`recit.css:110`) → `maitre` ; pictos libres 11 à 17 | 26 et 30 tranchés au milieu : aucun des deux ne l'emporte, 28 existe déjà (`sauvegardes.css:17`) |
| **Ruban** | gothique **18 px**, marge `1px 34px 4px`, interlettrage .6, `--ivoire`, `--lie` → `--lie-sombre`, liseré `--filet-or`, queues 9 px ; centré sur son cadre (`left:50%`, `top:-9px`, `translateX(-50%)`) ; `ruban(texte)`, une seule forme | marge 22, 14 px, non centré (`combat.css:5`) ; 19 px, `top:-6px` | centré est le cas de tous les cadres sauf un ; 18 et 19 ne se distinguent pas |
| **Cartouche** | une pièce, deux tailles : `cartouche({ icone, nom, sous, marque, taille, ferme, cle, attrs })` (`hotes/kit/figures.ts`, `hotes/kit/cadres.css`). `titre` : posé dans un cadre bois h 96 (104 avec la ligne de météo), médaillon `grand` inerte, nom gothique 31/44 `--ivoire`, sous-titre rubrique 12.5 px `--creme-2`, écart 14 ; `ligne` (défaut) : sans cadre, médaillon `moyen`, nom gothique 22/30, sous-titre rubrique 11.5 px, écart 11 ; sur parchemin `--sepia` / `--rouille` | la fonction `titre()` à part (`commun.css:38-46`, `commun.js:119`) ; `#round` (`combat.css:12-15`, 66 de haut, 30 px) reste propre au combat | même dessin (médaillon, nom gothique, sous-titre) à deux échelles : comme le portrait ou le sceau, une pièce et une échelle nommée |
| **Signets** | `signets(sections, ouverte, { attrs })` (`hotes/kit/kit.ts`) : colonne de fanions, chacun **160 × 38**, écart 4, pointe rentrante de 10 px à droite, `--lie` → `--lie-sombre`, liseré `--filet-or` ; libellé rubrique 13 px `--ivoire`, interlettrage .6 ; compte à droite en `.chiffres` 10.5 px ; marque de section modifiée : point de cire de 8 px après le libellé. Ouvert : **176** de large (il dépasse de 16 px), laiton armé, texte `--encre`, libellé 14.5 px. Quinze signets au plus à l'écran, puis la colonne défile | définition au kit (`hotes/kit/onglets.css:11-23`), montage par le gabarit des options (`hotes/kit/options.ts:137`), rangs sur écran étroit (`hotes/kit/options.css:61`) | c'est la forme verticale des onglets (`dispositions.md`, arbitrage 21) : pièce commune aux options et au compendium |
| **Aperçu au survol** | `apercu({ nom, nature, corps, planche, pied }, { vers, attrs })` du kit (`.apercu` de `hotes/kit/bulles.css`) : parchemin, largeur **300**, la hauteur suit le texte, marge `11px 14px`, rayon 2, ombre portée `0 10px 22px var(--ombre)` ; tête : le `nom` grand, la nature en `sousTitre` à sa droite ; corps Spectral 14/19 ; pointe : losange de 16 px `--parchemin` sur le bord tourné vers l'élément survolé (`vers` : `gauche`, `droite`, `haut`, `bas`), à 12 px de lui | trois définitions et trois largeurs : `#apercu` (`combat.css:60-65`, 300), `.apercu` de `commun.css` (236), fiche d'un sort (322) | une largeur pour un rôle (`dispositions.md`, arbitrage 23) |
| **Bannière d'issue** | `issue(texte, { suite, geste })` (`hotes/kit/pages.ts`) : ruban large **560 × 150**, queues en pointe rentrante, `--lie` → `--lie-sombre`, deux liserés `--filet-or` (bord, et un cadre intérieur à 10 px), titre gothique **60 px** `--ivoire` centré ; une plaque `appel` centrée 28 px dessous | carton de 960 pour un simple verdict | « Victoire », « Défaite », « Repli » sont une annonce, pas un texte à lire : la bannière est le ruban à l'échelle de l'écran. Place : `dispositions.md`, gabarit 7 |
| **Filets : famille** | une classe `.filet` : deux traits de 1 px (`::before`, `::after`) à opacité .5, teinte héritée : `--creme-2` sur bois, `--encre-2` sur parchemin, `--or` avec `.or`. Paramètres : `.fondu` (les traits s'éteignent vers les bords), `<i class="losange">` au milieu (écart 10). Sans marge : son écart est du placement. `filet({ fondu, losange, or })` | trois copies du dégradé crème (`voyage.css:21`, `interlude-en-ville.css:40`, `nuit-a-l-auberge.css:18`) ; `.page .filet` (`commun.css:111`, .42) ; `#feuille .filet` (`recit.css:103-105`, .6) ; `.orne` (`combat.css:219-221`, .45) ; `.filet-l` (`systeme.css:18-20`, .55) | quatre dessins = deux paramètres et une teinte de contexte |
| **Losange** | `.losange` : plein, **7 px**, teinte du filet | 8 px (`systeme.css:20`) ; 6 px évidé, bord 1.2 px (`heros.css:45`) | plein partout ailleurs ; l'évidé de 6 px ne se lit pas à l'échelle 1 |
| **Segments** | `.segments` : Fell SC 13 px, interlettrage **.8**, marge `3px 11px 4px`, rayon 3, contour `--trait-encre`, repos `--voile` + `--encre-2`, tenu = `--or-eclat` / `--or-moyen` 60 % / `--laiton` + `--encre`, séparation `--filet-encre` ; sur bois : repos `--lit` + `#a8997a` → `--creme-2`, contour `--contour` + `--filet-or` (`commun.css:157-164`) | `#a8997a` (`commun.css:153,162`) | `--creme-2` existe et se lit mieux sur le lit sombre |
| **Oui / Non** | `ouiNon(v)` = `Kit.segments([['non', 'Non'], ['oui', 'Oui']], …, { egaux: true })` (cases égales, 46 px au moins) | règle `.oui-non` recopiée (`commun.css:144-149`), interlettrage 1 | même CSS, seule la largeur diffère (inventaire, doublon 5) |
| **Curseur** | `.reglette` de `commun.css:150-156` : hauteur 18, piste 3 px, plein `--sang` (sur bois : `--cire-clair` → `--sang`), poignée losange 12 px `--or-eclat` → `--laiton` ; `reglette(part, largeur = 118, { prise })`, la prise un champ qui se tire, au clavier aussi | `curseur(v, min, max, texte, l)` (`rendu.js:308`) reste le gabarit d'options (réglette + valeur) et appelle `reglette` | une seule définition existait |
| **Moins / plus** | `moinsPlus` de `hotes/kit/kit.ts`, que les maquettes appellent avec `REGLAGE` (`gestes.js`) ; ronds `menu` 20 | 16 px ; fermé `#7d7668` | 16 px est sous la taille d'un clic ; la colonne des dés gagne 8 px de haut |
| **Champ** | `champ` de `hotes/kit/saisies.ts`, `.champ` de `hotes/kit/saisies.css` : un `<input>` (un `<textarea>` en `lignes`) dans la police de son contexte, hauteur 38, marge `0 12px`, corps 17, ombre intérieure et trait au repos `0 0 0 1px --trait-encre` (`--filet-or` sur bois), aucun halo au focus ; libellé `--rouille`, valeur `--encre`, attente en italique, fond `--voile-fort` ; sur bois `--lit`, valeur `--ivoire`, vide `--eteint` ; `enSaisie` : la valeur suivie d'un curseur fixe de 1 × 20 | vide sur bois `#8d7f66` | une teinte d'éteint |
| **Bulle de refus** | `bulle(texte, attrs)` du kit, `.bulle-refus` (`hotes/kit/bulles.css`), que `raison(texte, { survolee })` (`S/gestes.js`) pose ouverte ; une ligne jusqu'à 320 px ; pointe `--parchemin` ; mobile `survol`, `data-dessus` (cachée : `survolee: false`, sans `data-dessus`). `poserLesBulles` la pose sans couvrir aucun texte (règle : `dispositions.md`, « Bulle de refus ») ; faute de place, la raison remplace la ligne `data-secondaire` de l'élément refusé, en `.raison-de-refus`. Elle porte aussi les influences d'un jet au survol du seuil d'un camp (`survole` de `S/rendu.js`, dans le `.seuil` de `campDuTesteur`, `hotes/kit/jet.ts`), une ligne par modificateur | pointe `#cdb88a` | inchangée |
| **Défilement** | `defile(contenu, { classe, liste, cle })` (`hotes/kit/pages.ts`) : `data-defile`, le défilement vertical seul, à la molette et par sa barre fine à l'encre, que les maquettes montrent comme le jeu (décision de Clément du 2026-12-06 au ticket #5742) ; `suites` : `au-pied`, il montre sa fin, sinon sa dernière action principale (plaque armée, `.en-cours`) vient en vue ; `pages` : `paginer` règle sa hauteur sur un nombre entier de lignes et écrit « Page 1 sur N » au `.folio` de son cadre, caché sous deux pages | hauteur de contenu des panneaux | le cadre garde son rect (`dispositions.md`, « Débordement ») |
| **Mobile** | `mobile(ancre)` : `data-mobile data-ancre="survol \| scene \| ancre"` sur ce qui suit ce qu'il désigne, hors de la table des cadres | liste de noms exemptés | une marque dans le DOM, jamais une liste |
| **Portrait : gabarit** | `.portrait` de `hotes/kit/portraits.css` ; camps : `heros` (laiton, fond toile, buste `--buste`), `ennemi` (fer, contour `--noir`, fond ennemi, buste `--buste-ennemi`), `pnj` (fer, fond pnj, buste `--buste-pnj`) ; état `choisi` : halo `0 0 18px var(--halo-vif)` (ennemi : `--halo-ennemi`) | halo .55 (`combat.css:27`), .7 (`commun.css:17`), .8 (`combat.css:139`), .95 ; `.ennemi` seul côté combat (`combat.css:8-9`), `.pnj` / `.choisi` seuls côté commun (`commun.css:16-17`) | un portrait choisi, actif ou lu est le même état |
| **Portrait : échelle** | `menu` **26 × 32** (marge 2) · `petit` **38 × 46** (marge 3) · `moyen` **48 × 58** (marge 3) · `grand` **74 × 92** (marge 4) · `maitre` **96 × 118** (marge 4) · `affiche` **136 × 168** (marge 5) | 22×25, 26×26, 26×30, 28×34 → `menu` ; 32×38, 32×40, 34×40, 40×50, 42×50, 42×52 → `petit` ; 46×56, 50×62, 52×62, 54×66, 56×68 → `moyen` ; 62×76, 66×80, 74×90, 74×94, 78×96 → `grand` ; 88×108 → `maitre` ; 118×146 → `affiche` | 26 tailles pour six rôles : testeur, onglet, rang, bandeau, actif, fiche ; rapport constant ≈ .82 |
| **Vie et jauge** | une classe `.jauge` : lit `--lit`, liseré `--filet-or` (sur parchemin `--trait-encre`), rayon 1 ; teintes `cire` (`--cire-clair` → `--sang`, la vie) et `or` (`--or-eclat` → `--laiton`) ; ajout prévu `<u>` hachuré (`commerce.css:23`) ; `jauge(part, { teinte = 'cire', taille, ajout })` | `.vie` (`gestes.css:40-42`) et `.jauge` (`commun.css:139-141`) à mêmes valeurs ; `jauge()` de `commerce.js:32` et `voyage.js:211` ; `#b9412c` → `--cire-clair` ; or `#e2c06a` → `#8a6a26` (`commerce.css:22`) | une pièce, deux teintes |
| **Jauge : échelle** | `fine` **6** (défaut) · `forte` **8** | 5 (`combat.css:24`) → `fine` ; 7 (`combat.css:97`, `commerce.css:21`) → `forte` | deux épaisseurs : dans un rang, en tête d'une mesure |
| **Pas en losanges** | `rangDePas({ pleins, total, taille, teinte, forme })` ; losange 15 px, écart 8, plein `--ivoire` → `--creme-2`, vide `--lit` + `--filet-creme` (`combat.css:50-53`) | `#f0e4c6` → `#b9a57b` | une seule définition existait ; elle monte en jetons |
| **Pictogramme** | une icône du catalogue (`src/data/schemas/icons`) : `ICONE` (`gestes.js`) nomme celle de chaque nom de pictogramme des maquettes, `dessin(nom)` en lit le tracé, que `picto` (`hotes/kit/kit.ts`) dessine ; le trait est celui de l'icône | la table `PICTOS` de `gestes.js`, ses tracés et son trait réglé par appel | un dessin, une source : le catalogue que lisent le jeu et les pages web |
| **`BUSTES`** | `hotes/kit/bustes.ts`, chacun un `<svg>` rendu ; union : `ilyanwe`, `berta`, `gobelin`, `orc`, `cheval` (`socle.js:19-25`), `bjorn`, `mira`, `aldric`, `greta` (`bustes.js:5-8`), `hote`, `docteur`, `brasseur`, `batelier`, `cocher` (`commun.js:60-64`) ; détails sombres en classe `.s` (`--chevelure`), clairs en `.c` (`--creme`) au lieu de `fill` en dur | `#15100c`, `#0c0605`, `#e6d6b0` | les clés sont disjointes ; `bustes.js` ne garde que `HEROS`. Second passage : `astrid` et `esquisse` y entrent ; les `ilyanwe` et `berta` redessinés de `heros.js` cèdent à ceux du kit. `drapier`, le négociant du Marchandage, et `gustav`, l'aubergiste de La Diligence, y entrent en PNJ (`CAMP`). Les voyageurs à recruter de la nouvelle partie y entrent : `kirsten`, `harbull`, `sigrid`, `malmir`, et `wanda`, qui porte le buste de `mira` |
| **Rond chiffré** | `rond(contenu, libelle, attrs, taille)` de `hotes/kit/kit.ts` : un dessin du catalogue, sinon le chiffre en Grenze 600 18 px `--ivoire` | rond de 30 px monté à la main (`combat/socle.js:30`) | même pièce que tout rond, seul le contenu change |
| **Sceau de dé** | `sceau(jet, taille, { de })` de `hotes/kit/marques.ts`, `.sceau` de `hotes/kit/ronds.css` : le chiffre (Grenze 700 28/26) et, 5 px dessous, le dé en Fell SC 10 px | deux sceaux montés à la main (`evenement.js:22`, `mer.js:56`) | même sceau, le dé en plus |
| **Verdict** | `verdict({ sous, mot, sens, consequences, dr, phrase })` (`hotes/kit/jet.ts`, sous `Kit`) : le centre de tout jet tombé, rendu en contenu de places de la fenêtre (`PLACES_DE_L_ISSUE`, `rendu.js`) : le cadre du centre vide, puis cinq places fixes, sous-titre **14**, grande ligne **38** (le mot générique gothique **27 px** de la couleur de `sens`, `reussite` vert, `echec` `--sang`, `critique` sur marque d'or), conséquences **22**, DR rubrique **12/14** (le cumul d'un Test étendu en losanges sur la même ligne), phrase italique **12,5/17** sur deux lignes | quatre rangs en flux, le mot propre à la situation et son effet en 18 px, le prix ou le cumul en `suite` | un seul centre de jet tombé, ses rangs à des rects fixes quelle que soit la situation |
| **Réglage** | `reglage({ sous, mot, figure, lignes, cartes, cumul, phrase })` (`hotes/kit/jet.ts`, sous `Kit`) : le centre de tout jet avant le dé, rendu en contenu de places de la fenêtre (`PLACES_DU_REGLAGE`, `rendu.js`) : le cadre du centre du jet tombé, sous-titre **14** à son rect, sorte du Test gothique **16/22**, figure **54 × 90**, trois lignes **280 × 30**, quatre cartes courtes **161 × 26** (nom et valeur qui décide sur une ligne, le détail au survol), cumul et phrase aux rects du DR et de la phrase du jet tombé | un centre par situation (défense, marchandage, équipage, Test simple, Test étendu, nature), chacun son flux | « Chaque élément doit avoir sa place » (2026-11-20) : un seul centre avant le dé |
| **Camp** | `camp({ cote, portrait, nom, ligne, rangee, issue, classe, attrs })` (`hotes/kit/jet.ts`, sous `Kit`) : quiconque occupe un camp de la fenêtre, testeur (`campDuTesteur`), cible, lanceur visé, interlocuteur, touché, sur les places `PLACES_DU_CAMP` en miroir à droite ; dans `cible` (le troisième emplacement d'un choix), le portrait au rect de celui du camp de droite | un bloc par rôle, le portrait à la taille du flux | un seul rect du portrait de droite |
| **Conséquences** | `consequences(liste)` (`hotes/kit/jet.ts`, sous `Kit`) : par entrée `{ icone, nom, valeur, ton, bulle }`, une pièce par conséquence, écart **14** : le pictogramme **17** (de `PICTO_DE_LA_CONSEQUENCE` ou de l'`icone` de la donnée, `rendu.js`) et la valeur signée en Fell SC **15**, de la couleur du ton (`gain` vert, `perte` `--sang`) ; nom, cible et détail dans la bulle au survol ; sans pictogramme, le nom écrit dans un filet pointillé, la pièce marquée `data-sans-icone` | l'effet en petit après le mot, `etatPose` propre aux États | une seule primitive pour toute conséquence, data-driven |
| **Jeton de réserve** | `reserves(jetons, taille)` de `hotes/kit/marques.ts` : par entrée `{ valeur, icone, nom, bulle }` (`bulle` : la bulle du survol montrée ouverte), une case de largeur fixe (**50**, **66** en `grand`), l'icône (pictogramme 20, de `PICTO_DE_LA_RESERVE`, `rendu.js` ; ou portrait `menu` de qui la porte) à 4 px à gauche du `disque` ; `nom : valeur` dans la bulle au survol, aucun nom écrit | disque et nom en rubrique dessous, largeur selon le nom | l'icône identifie, le survol détaille (fiche `user-doctrine-icone-identifie-survol-detaille`) ; la case fixe ne bouge pas d'un nom à l'autre |

## 3. Correspondance des signatures, pour le migrateur

**`picto`**. Retenue : `Kit.picto(dessin(nom), taille = 22, couleur, trait = 1.6)`, `picto` de `hotes/kit/kit.ts`.
`dessin(nom)` est l'icône du catalogue (`ICONE`, `S/gestes.js`) : un tracé nu, que `picto` peint (`fill="none"`,
`stroke="currentColor"`, bouts et jointures ronds) à `trait`, ou une pièce peinte, tracée telle quelle. Sans `couleur`, le
tracé prend la teinte de la pièce qui le porte (`currentColor` : `--or` au repos, `--encre` armé, `--eteint`
fermé, `--encre-cire` dans un sceau) ; `couleur` ne se passe que hors pièce, `''` quand seul le trait se passe. Chaque
primitive peint au sien : rond `menu` 3, plaque 1,7, sceau 1,9, puce 2, place libre d'un portrait 1,4, les autres 1,6.

| Avant (socle combat) | Après |
|---|---|
| `picto(PICTOS.x, t, c, tr)` | `Kit.picto(dessin('x'), t, c, tr)` |
| `picto(PICTOS[id], …)` | `Kit.picto(dessin(id), …)` |
| `PICTOS.course`, `PICTOS.hemorragique`, `PICTOS.quitter` | `'botte'`, `'goutte'`, `'sortie'` |
| `PICTOS.coque`, `PICTOS.barre` (ajoutés par `voyage/navale.js`) | `dessin('coque')`, `dessin('barre')` |
| couleur d'état passée à la main (`'#2a1a08'`, `'#7d7668'`, `'#8d8474'`, `'#3a0c06'`, `'#e2c06a'`) | argument retiré |

**`portrait`**. Retenue : `portrait(buste, camp, { taille, choisi, classe })` du kit, que les maquettes appellent par
`portraitDuBuste(nom, { camp, taille, choisi, classe })`. `camp` vaut `'pnj'` par défaut pour `hote`, `docteur`,
`brasseur`, `batelier`, `cocher`, `drapier`, `gustav` (la table `CAMP`), `'esquisse'` pour le héros qui se dessine
(trait de sanguine sur toile claire), `'heros'` sinon ; `'ennemi'` se passe toujours. Sans nom, la place est libre
(`'libre'`) : fer, fond sombre, pictogramme `plus` `--creme-2`. Ni `style` : son placement est celui de son conteneur.

| Avant | Après |
|---|---|
| socle : `portrait(g, 'ennemi')` | `portraitDuBuste(g, { camp: 'ennemi' })` |
| socle : `portrait(g, 'heros')`, `portrait(g, camp, '')` | `portraitDuBuste(g)`, `portraitDuBuste(g, { camp })` |
| socle : `portrait(g, camp, style)` | `portraitDuBuste(g, { camp })` dans un conteneur que sa feuille place |
| commun : `portrait(g, { classe: 'choisi' })` | `portraitDuBuste(g, { choisi: true })` |
| commun : `portrait(g)`, `portrait(g, { classe, style })` | `portraitDuBuste(g)`, `portraitDuBuste(g, { classe })` |
| taille posée par le contexte (`.rang .portrait{46×56}`…) | `taille` de l'échelle, règle de contexte retirée |
| `.replace('class="portrait', 'id="actif-portrait" …')` (`socle.js:85`) | `portraitDuBuste(g, { camp, taille: 'maitre', classe })` dans un hôte `#actif-portrait` |
| `rang(genre, { camp, taille, choisi, nom, … })` (`S/gestes.js`) | `Kit.rang({ portrait: portraitDuBuste(genre, { camp, taille, choisi }), nom, cle, ennemi, … })` |

**`medaillon` et disque numéroté**. `medaillon` garde le pictogramme ; le disque prend deux noms neufs.

| Avant | Après |
|---|---|
| commun : `medaillon(nom)` | `medaillon(nom)` (`grand`) |
| commun : `medaillon(nom, { petit: true })`, `{ petit: true, taille: 17 }` | `medaillon(nom, { taille: 'moyen' })` |
| commun : `medaillon(nom, { ferme, taille: 21 })` (poste, 44 px) | `medaillon(nom, { taille: 'moyen', ferme })` |
| `.poste .tenants .medaillon` (30 px) | `medaillon('plus', { taille: 'petit' })` |
| `<div class="medaillon fer"><div>${picto(icone, 27, '#e9dcc0')}…` (`commun.js:119`) | `medaillon(icone, { inerte: true })` |
| socle : `medaillon(n, t)` (`socle.js:63`) | `compteur(n, t)` ; classe `.medaillon` → `.compteur` |
| `<div class="disque fer"><div>${n}</div></div>` (`socle.js:61`) | `disque(n, { taille, vide })` : `moyen` pour la borne, `petit` pour les réserves |
| `.anneau` (`combat.css:224`) | `disque(n, { taille: 'grand' })` |
| `bourse()` (`gestes.js`) | `bourse` de `hotes/kit/figures.ts` : appelle `medaillon(icone)` : marche enfin sur les 162 pages |

**Autres signatures qui changent.**

| Avant | Après |
|---|---|
| `rond(nom, 13…44, { ferme, couleur })` (taille du pictogramme en px) | `rond(nom, taille = 'moyen', { ferme, arme, survol })` : la taille est un nom de l'échelle, le pictogramme suit. Table de contexte : `.moins-plus`, `.des.regles` → `menu` ; `#journal .tete`, `#tour-outils`, `.outil` → `petit` ; `.croix`, `#systeme`, `.ouvrir` → `moyen` ; `.retour`, `#coins` → `grand` ; `#fin` → `maitre` |
| `pastille(nom)` | `rond(nom, 'menu', { arme: true })` |
| `sceau(nom, t)` (taille du pictogramme) | `sceau(contenu, taille = 'petit', { etat, de })` ; `contenu` = nom de `PICTOS` ou chiffre ; `etat` `reussite`, `reussite critique` (cerclé d'or de 3 px) ou `vide` ; le verdict d'un camp s'écrit à l'issue, jamais au survol du sceau |
| `<div class="resultat reussite">37</div>` | `sceau(37, 'grand', { etat: 'reussite' })` ; `.resultat.vide` → `etat: 'vide'` |
| `<i class="sceau">${picto(…13…)}</i>` (`etatPorte`, `socle.js:68`) | `sceau(id, 'menu')` |
| `carte(nom, sous, { armee, fermee, portrait, classe })` | `carte({ nom, sous, attrs, … })`, `carte` de `hotes/kit/figures.ts`, lue sous `Kit` ; ses règles à `hotes/kit/plaques.css` |
| `<div class="ruban rubrique">…</div>` écrit à la main | `ruban(texte)` |
| `<div class="ruban rubrique" style="left:880px;top:-9px">` (`socle.js:84`) | `ruban('Action')` dans un conteneur que sa feuille place : le ruban est centré sur son `left` |
| `<div class="vie"><i style="width:…%">` | `jauge(pv / max)` ; `.mesure .vie`, `#apercu .pv .vie` → `jauge(part, { taille: 'forte' })` |
| `jauge(pris, total, ajout)` (`commerce.js:32`) | `jauge(pris / total, { teinte: 'or', taille: 'forte', ajout: ajout / total })` |
| `jauge(part, classe)` (`voyage.js:211`) | `jauge(part, { teinte: classe === 'cire' ? 'cire' : 'or', taille: 'forte' })` |
| `<div class="filet">` (bois, 4 feuilles) | `filet({ fondu: true })` |
| `.page .filet` | `filet()` |
| `.orne`, `#feuille .filet` (`i` + `b`) | `filet({ losange: true })` |
| `.filet-l` (+ `i`) | `filet({ losange: true })`, `filet({ losange: true, or: true })` à l'accueil ; le `::before` court de `hotes/kit/ouverture.css:8` reste une règle de l'ouverture |
| `.losange` (`heros.css:45`) | `<i class="losange">` du kit, marge de page gardée |
| `class="lin"`, `class="lineale"` | `class="chiffres"` |
| `clouer(b)` | `clouer()` ; bandeau des héros : `clouer(cases)` |
| `monter(ui)` | `monter(pieces)` puis, dans le gabarit, `clouer` de son meuble |

## 4. Pages dont le rendu changera visiblement, par dossier

Compte de pages : `inventaire.md`, en-tête. Un écart de teinte fondue dans un jeton (§ 1) n'est pas listé : il ne se
voit pas à l'échelle 1.

| Dossier | Pages touchées | Ce qui change |
|---|---|---|
| `combat/` (33) | toutes | plaques du meuble 44 → 40 et 15.5 → 15 px ; plaque armée à arête claire au lieu du creux ; haut de l'écran noir .6 au lieu de bleu nuit .78 ; grain .3 → .2 ; sceaux 30 → 28 ; outils du tour 38 → 34 ; ruban « Action » 14 → 14.5 px ; rangs : portraits 46×56 → 48×58, actif 66×80 → 74×92, fantôme inchangé (38×46), vie 5 → 6. Fiche (`fiche-*.html`) : chiffres des compteurs en Grenze au lieu d'Inter ; toutes les autres valeurs d'Inter (`.lineale`) en Open Sans (`.chiffres`) ; listes ouvertes : plaques 34 → 40 (`#liste` à rehausser de 18 px) |
| `combat-suite/` (36) | les 24 du socle combat : comme `combat/` ; les 12 du socle commun : comme `lieux-et-nuit/` | en plus, bandeau du jet (toutes celles qui lancent) : ronds de réglage des dés 16 → 20, ruban 19 → 18 px, portraits des testeurs 26×30 → 26×32, cartes : portrait 54×66 → 48×58 |
| `voyage/` (21) | les 8 du socle combat : comme `combat/` ; les 13 du socle commun | pastille « ouvrir » 40 → 44 ; jauges 8 inchangées ; sceau du dé 62 inchangé ; chiffres `.lin` → `.chiffres` |
| `lieux-et-nuit/` (5) | toutes | pastilles de jet 26 → 20 ; sceaux 26 → 28 (soins : 22 → 20) ; coins 50 → 52 ; médaillons 38 → 40, postes 44 → 40 ; rail : plaques 38 → 40 (rail + 14 px) ; chiffres `.lin` → `.chiffres` ; portraits du bandeau 74×94 → 74×92 |
| `commerce/` (10) | toutes | comme `lieux-et-nuit/` ; prix des plaques en `.chiffres` ; jauge de charge 7 → 8 ; sceau des refus 22 → 20 |
| `exploration-et-recit/` (14) | toutes | comme `lieux-et-nuit/` ; cachet de la feuille 58 → 62 ; filet à losange .6 → .5 |
| `heros/` (21) | toutes | comme `lieux-et-nuit/` ; losanges de séparation évidés 6 → pleins 7 ; portraits de fiche 118×146 → 136×168 et 88×108 → 96×118 là où ils existent ; sceaux des possessions 20 inchangés |
| `accueil-et-systeme/` (13) | toutes | coins 50 → 52 ; losange des filets 8 → 7 ; cachet de l'affiche 38 inchangé ; sceau de l'avis 28 inchangé ; chiffres en `.chiffres` |
| `outils/` (9) | toutes | comme `lieux-et-nuit/` ; sceau des refus 24 → 20 |

Le changement le plus large est la classe des chiffres : `.lin` (84 emplois sur le socle commun) change de nom sans
changer de police, `.lineale` (socle combat) passe d'Inter à Open Sans ; le plus visible à
l'œil, la plaque du meuble de combat et le haut d'écran sans bleu.

## 5. Ce que le migrateur retire de chaque socle

Entre l'écriture de `gestes.*` et la migration, les socles masquent le kit : leurs `const` de premier niveau
l'emportent sur les fonctions que `gestes.js` pose sur `globalThis`, et leurs feuilles, importées après `gestes.css`,
l'emportent à spécificité égale. `gestes.js` doit donc publier ses pièces par `Object.assign(globalThis, …)` depuis un
bloc, jamais par un `const` de premier niveau du même nom (erreur de redéclaration sur les 162 pages), et `croix`,
`retour`, `ouvrir`, `moinsPlus`, `bourse` doivent appeler le `rond` et le `medaillon` du bloc. Seule casse de
transition attendue : la fiche de combat, dont `.medaillon` (`combat.css:223`) reçoit les cotes du médaillon à
pictogramme tant que la classe n'est pas renommée `.compteur`.

- **`combat/socle.js`** : retirer `flou` et ses appels (l.7-8), `vignette`, `haut`, `bas` (l.9-11), `BUSTES` (l.18-24),
  `portrait` (l.25), `picto` (l.26), `PICTOS` (l.27-51), `rond` (l.51), `plaque` (l.52), `medaillon` (l.63),
  `rangDePas` (l.71), le grain et le `clouer` de `monter` (l.97-101). Restent : `gauche`, la grille (`A`, `B`, `P`,
  `losange`), `rang`, `borne`, `vieux` / `neuf` / `borneJ`, `SYSTEME`, `mesure`, `ETATS`, `etatPorte`, `JETONS`,
  `jetons`, `pas`, `meuble`, `vise`, `RESERVES`, réécrits sur les pièces du kit.
- **`combat/combat.css`** : retirer `.ruban` (l.5), `.portrait.ennemi` (l.8-9), `.borne .disque` (l.34-35), `.pas`
  (l.50-53), `.sceau` (l.57), `.plaque` et ses états (l.63-66, 141-142), `.outil` (l.68-69, 112-115), les tailles de
  `.bouton-rond` (l.73, 77, 79, 85), `@font-face Lineale` et `.lineale` (l.133-134), `.orne` (l.219-221), `.medaillon`
  et `.anneau` (l.223-225), les tailles de portrait des rangs (l.20, 27, 32) et leurs halos (l.27, 137, 139). Restent
  les placements (`#round`, `#ordre`, `#barre`, `#etat`, `#gestes`, `#fin`, `#journal`, `#apercu`, `#liste`,
  `#rapides`…), `.rang`, `.borne` hors disque, `.mesure`, `.jeton`, `.chiffre`, la fiche.
- **`lieux-et-nuit/commun.js`** : retirer `flou` et ses appels (l.6-7), `vignette`, `bas`, `haut` (l.10-12), `BUSTES`,
  `portrait`, `BUSTES_PNJ`, `picto`, `PICTOS` (l.58-112), `rond`, `plaque`, `medaillon`, `pastille`, `sceau`
  (l.113-117), `titre` (l.119), `segments`, `ouiNon` (l.137-138), le grain de `monter` (l.141-146). Restent : `radial`,
  `lueur`, `coeur`, `rims`, `sapin`, `perso`, `flammes`, `fermer`, `bandeau`, `rail`, `coins`, `poste`.
- **`lieux-et-nuit/bustes.js`** : retirer `BASE` et `COMPAGNIE` ; reste `HEROS`.
- **`lieux-et-nuit/commun.css`** : retirer `#grain` (l.2), `.cadre>.fond.bois` (l.4), `.lin` (l.5), `.ruban` (l.6-7),
  `.portrait.pnj`, `.portrait.choisi` (l.16-17), `.sceau` (l.19), `.pst` (l.20-21), `.plaque` et ses états (l.24-31),
  `#titre` et `.medaillon` (l.34-41), les tailles contextuelles de portrait, de médaillon et de rond (`.heros`,
  `#coins`, `.poste`, `.onglet`, `.jouera .pst`), `.page .filet` (l.111), `.jauge` (l.139-141), `.oui-non`,
  `.reglette`, `.segments` (l.144-164). Restent `#recit`, `#bandeau`, `.heros`, `#coins` (placement), `.poste`,
  `.apercu`, `.hote`, `.pointe`, `#rail`, `.page`, `.onglets`, `.soin`, `.compte`, `.jouera`.
- **Feuilles et scripts de page** : le `.filet` en dégradé de `voyage.css:21-22`, `#feuille .filet` (`recit.css:103-105`), `.filet-l`
  (`systeme.css:18-20`), `.losange` (`heros.css:45`), `.jauge` de `commerce.css:21-23` et `voyage.css:18-20`, `jauge()`
  de `commerce.js:32` et `voyage.js:211`, `cadre()` de `heros.js:46`, toutes les tailles locales de `.sceau`,
  `.portrait`, `.medaillon`, `.bouton-rond`, `.pst`.
- **`gestes.css`** : la classe `.vie` (l.40-42) disparaît avec la dernière page migrée ; d'ici là elle partage la
  règle de `.jauge.cire`.

## 6. Ce qui n'a pas pu être tranché seul

1. **Police des chiffres : tranché.** Open Sans SemiBold, classe `.chiffres`, pour toute valeur ; Grenze pour le
   chiffre d'un disque ou d'un sceau. Inter (`.lineale`) et le nom `.lin` sortent des 162 pages. *Raison :* c'est la
   police du jeu Godot (`police.tres`), et la planche doit ressembler au jeu.
2. **Chiffre des compteurs de la fiche.** L'image proposée de la fiche (`../maquettes/fiche-du-heros.jpg`) les porte en linéale
   18 px (Inter) ; je les passe en Grenze pour n'avoir qu'un disque. C'est le seul arbitrage qui s'écarte d'une page proposée.
3. **Haut d'écran du combat.** Le bleu nuit `#080a14` .78 figure sur les images proposées du combat. Je le sors du
   kit comme une lumière de scène ; s'il doit rester sur tous les combats, il revient à `cour.js`, pas au kit.
4. **Hauteur de plaque.** 40 l'emporte au nombre ; le meuble de combat des images proposées est à 44. Le kit Godot est à 42 / 46 :
   aucune des trois valeurs ne coïncide, et le choix de 40 fixe aussi la cote à construire dans Godot.
5. **Survol.** Aucune maquette ne dessine l'état de survol d'une plaque ou d'un rond : celui du § 2 est une
   proposition, à juger sur la planche.
6. **Doublons 7 et 8 de l'inventaire, tranchés au second passage** : un `cartouche({ icone, nom, sous, marque })` au
   kit, à sa taille `ligne` (§ 2 : la taille `titre` est l'ancien `titre()`), que
   portent l'hôte posé dans la scène (`hote()` de `commun.js`, avec sa pointe), la ligne ouverte de la fiche et l'objet
   pris de la création ; un `rang(genre, { nom, gothique, sous, corps, fin })` au kit (nom rubrique 13.5 px, `gothique`
   19 px pour celui qui agit), que portent l'ordre du combat (`combattant()`), l'attribution du salon et les activités
   de l'interlude ; un seul `bandeau(dits, { groupe })` de `commun.js` pour toute rangée de héros (création, fiche,
   compagnie), une place sans `id` y étant libre ; `onglets(noms, actif)` au kit, à `top:-9px` comme un ruban.
