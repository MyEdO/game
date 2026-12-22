# Propositions : création et progression (2026-11-16, #3935 ; maquettes JSON #4411)

Compte rendu des écrans dessinés à la suite des images proposées `creation-carriere` et `fiche-du-heros`
(`../maquettes/`), depuis la cible écrite `../ecrites/heros.md`. Sources au dépôt : quatre écrans de
`sources/maquettes/`, chacun la liste de ses états au format de `sources/maquettes/maquette.ts`, dessinés par
`sources/rendu.html` au gabarit 3 « Fiche » de `dispositions.md` (`node scripts/maquettes/rendre.mjs <écran> <sortie.png>
--format 16:9 [--etat <état>]`) :
- `creation` : un écran à étapes, un état par étape et par variante (`creation-race`, `creation-race-tiree`,
  `creation-race-choisie`, `creation-race-premier-heros`, `creation-variante`, `creation-carriere`,
  `creation-carriere-tiree`, `creation-carriere-trois-jets`, `creation-caracteristiques`,
  `creation-caracteristiques-reassigner`, `creation-caracteristiques-points`, `creation-signe-astral`,
  `creation-competences-de-race`, `creation-competences-de-carriere`, `creation-talents`, `creation-talents-doublon`,
  `creation-talents-sorts-mineurs`, `creation-possessions`, `creation-identite`, `creation-presentation`, et cinq états
  proposés des gestes ouverts, #6916 : `creation-caracteristiques-pressee`, `creation-talents-utilisation`,
  `creation-identite-nom-en-saisie`, `creation-race-refus`, `creation-race-au-de`, et quatre états proposés des
  données longues : `creation-carriere-dotations`, `creation-caracteristiques-gain-long`,
  `creation-caracteristiques-table`, `creation-presentation-noms-longs`), au gabarit
  `parcours` du kit (`parcoursParEtapes`, `hotes/kit/parcours.ts`) sur la table `CREATION` (`hotes/kit/creation.ts`),
  disposition validée le 2026-12-15 (https://github.com/MyEdO/game/issues/6916#issuecomment-7727719351) ;
- `fiche-du-heros` : `fiche-possessions`, `fiche-possessions-composant`, `fiche-possessions-prothese`,
  `fiche-possessions-faveur`, `fiche-armure`, `fiche-armure-piece`, `fiche-longue-liste`, `fiche-attaques`,
  `fiche-competences`, `fiche-sept-onglets`, validés avec la disposition du 2026-12-14 ; proposés le 2026-12-16 (#7066, section
  `fiche-augmentations`) : `fiche-competences-augmentations`, `fiche-competences-augmentations-5e`,
  `fiche-competence-ouverte`, `fiche-caracteristique-ouverte`, `fiche-talent-ouvert`, `fiche-sort-ouvert`,
  `fiche-armure-vide-ouverte`, `fiche-carriere-ouverte`, `fiche-etat-ouvert` ; `fiche-niveau-ouvert` (#7160) ;
- `depense-d-experience` : `progression-depense-d-experience`, `progression-depense-d-experience-creneaux`,
  `progression-depense-d-experience-sorts` ;
- `changement-de-carriere` : `progression-changement-de-carriere`, `progression-changement-de-carriere-saut`.

Les dessins de la famille (figure du héros, fonds du signe et du bagage) vivent dans
`sources/heros/heros.js`, ses pièces dans `sources/heros/heros.css` ; la tête de l'identité, le profil en bande et la
niche de la figure sont au kit (`hotes/kit/pieces.css`) ; le groupe est au bandeau du kit
(`bandeauDesHeros`, `hotes/kit/bandeau.ts`), que la fiche pose depuis `groupe.heros` (`herosDuGroupe`,
`src/hote/ecran.ts`) ; le filigrane au pied d'une page et la signature sont au kit (`FILIGRANE`, `SIGNATURE`,
`hotes/kit/pieces.ts`).
Premières maquettes : chaque « À valider » attend l'utilisateur.

La création suit le découpage du code (`src/noyau/creation/vueDeLaCreation.ts:402-413`) : dix étapes, dont « Signe
astral » seulement si la règle `creation-signes-astraux` est active (`src/noyau/creation/brouillon.ts:845-848`).
Pièces neuves : rangée de dix clous d'Augmentation, pastilles de palier 0 / +3 / +5, carte de Compétence à anneau,
vignette d'objet, champ manuscrit, jeton de PX en grand, ligne d'exigence, station du chemin de carrière, jeton de
prix en fer, figure dont la sanguine descend d'étape en étape.

## Grille du choix
La colonne du choix (`choix`) porte sept places fixes (`choix/*`, `PLACES` de `hotes/kit/ecran.ts`), le même rect
dans les douze états : quatre rangées, chacune sa rubrique (ou sa tête de liste de 28 px) et sa liste, les rangées 3 et
4 sous un filet (`rangee-1` 104 px, `rangee-2` 48, `rangee-3` 149, `rangee-4` 112) ; `rangees-2-3`, la haute des
rangées 2 et 3 ; `corps` (352) et `pied` (53), la liste et son compte. Une place n'en couvre d'autres que si aucune
étape ne les porte ensemble ; une liste plus longue que sa place défile (`defile`), sans pousser ses voisines.
- Caractéristiques : la méthode, le tirage, les deux répartitions (rangées 1 à 4). Talents : race, au choix, les
  tirages, la carrière (rangées 1 à 4, un groupe par rangée : les quatre tiennent, ni regroupement ni onglet).
  Signe : le tirage, les signes qui défilent (`rangees-2-3`), la variante. Possessions : la bourse, l'option au choix,
  une dotation par rangée 3 et 4, chacune défile. Identité : sexe, nom tiré et ligne écrite (rangée 1), le physique
  (rangée 3). Compétences de race et de carrière : la liste qui défile (`corps`) et ses comptes (`pied`).
  Présentation : la carte du héros (`corps`) et sa Motivation (`pied`).
- À valider : la rangée haute garde la hauteur de la méthode (trois lignes) ; aux Talents, la race acquise y laisse
  un vide sous sa ligne, et la rangée 2 des Talents est vide à l'Identité. La rangée 1 de l'Identité passe le sexe et
  le nom en têtes de liste (rubrique à gauche, plaques à droite) au lieu de deux colonnes.
- À valider : à la présentation comme à la fiche, les réserves sont la primitive `reserves` de la fenêtre du bas
  (pictogramme et disque dans une case fixe, nom et valeur au survol, fiche
  `user-doctrine-icone-identifie-survol-detaille`). Le nom écrit ne reste pas au premier contact : « Détermination »
  écrit (≈ 98 px en Fell SC 13) et son disque (44 px) ne tiennent pas dans le quart de colonne (107 px) : il rendrait deux rangs de deux et
  repousserait la Motivation ; Destin et Résilience sont déjà nommés en toutes lettres à l'étape des Caractéristiques,
  qui les répartit, et le pictogramme est le même partout ensuite.

## creation-caracteristiques (3/10)
- Les trois états montent le gabarit `parcours` du kit (`hotes/kit/parcours.ts`) sur les zones de l'hôte : les places
  de la page à `CREATION.chars`, le détail de la Caractéristique pressée à la page de son élément.
- `creation-caracteristiques` : la méthode en trois plaques avec leur gain (`geste('methode', m)` : « Garder les
  jets +50 PX », « Réassigner les jets +25 PX », « Répartir 100 points » ; LDB 05 l.337-341), « Relancer les dix
  2d10 » (`relancerLesCaracteristiques`, sans PX), les cinq Augmentations de carrière (LDB 05 l.459) et les points
  de Destin et de Résilience en clous réglés par − et + (`geste('compteur', c, v)`) ; au centre le profil, le dé au-dessus
  de chaque valeur, et la page de la Caractéristique pressée. Vue : `src/noyau/creation/vueDeLaCreation.ts:364-408`.
- État `reassigner` : sous la Caractéristique pressée, les dix jets en sceaux avec celle qui porte chacun ; en
  prendre un autre échange les deux (`geste('assigner', k, i)`, `vueDeLaCreation.ts:389`).
- État `points` : chaque case porte ses points et son − / + ; « À répartir · 4 / 100 » ; « Suivant » fermé, la
  raison du noyau au survol. De 4 à 18 points par Caractéristique (LDB 05 l.341).
- À valider : la page n'avait pas de maquette (les étapes 1 et 2 sont jugées, la 3 manquait) ; la prose de la
  Caractéristique (verbatim LDB) n'est pas servie par la vue ; valeurs d'exemple (jets, Humains 2d10+20, Destin 2,
  Résilience 1, trois points à répartir). Le refus de « Suivant » est le texte du noyau (`refus.repartitionDesPoints`,
  `src/noyau/creation/brouillon.ts:1018` ; `validatePointBuy`, `src/engine/creation.ts:108-131`).

## creation-signe-astral (4/10)
- L'état monte le gabarit `parcours` du kit à `CREATION.star` : le jet et sa page (les variantes de l'Étoile du
  Sorcier), la liste des signes, les tables au pied, la page du signe pressé au détail sous son fond (`fondDuHeros`,
  `sources/heros/heros.js`, par l'id de donnée). La figure se pose au rang de la page (0,4) : accord de Clément du
  2026-12-15 (https://github.com/MyEdO/game/issues/6916#issuecomment-7725470133).
- Le dé d'abord (sceau, signe tiré, +25 PX si gardé : ADE II 03 l.36, `src/engine/creation.ts:53`), les vingt signes
  sur une colonne qui défile, chacun à sa plage au d100, la page du signe sous un ciel nocturne (`src/data/stars.json`).
- L'Étoile du Sorcier est le vingtième signe ; ses quatre variantes (Sixième sens, Seconde vue, Magie mineure,
  Sorcier !) sont en pastilles au pied avec leur rang au d10, et un second sceau « Variante au d10 » reste vide tant
  qu'un autre signe est tiré (`src/data/stars.json`, ids `l-etoile-du-sorcier-*`, champ `sub`).
- À valider : champ « Dieux » absent.

## creation-competences-de-race (5/10)
- L'état monte le gabarit `parcours` du kit à `CREATION['skills.race']` : la liste au corps (avec ce qui n'est pas une
  Compétence, langues et spécialisations, rendu par le kit), les comptes des paliers au pied, les cartes au détail, lus
  de la page de chaque choix `palier/<i>` (`pageDeLaCompetence`, `src/hote/creation.ts`).
- Les douze Compétences de la race, trois pastilles 0 / +3 / +5 chacune ; six cartes au centre ; « Répartition par
  défaut » (3 à +5, 3 à +3 : LDB 05 l.484). Les cartes portent la Caractéristique de la présentation (Int 37,
  Évaluation 42 à ce stade). « Suivant » fermé, sa raison en bulle au survol.

## creation-competences-de-carriere (6/10)
- L'état monte le gabarit `parcours` du kit à `CREATION['skills.career']` : les compteurs au corps, ce qu'il reste et
  le plafond de la pressée au pied, sa page au détail (Test, spécialisations, texte de `skills.json`).
- Huit lignes à dix clous et pastilles −/+, « À répartir » ; la Compétence pressée au centre avec ses
  spécialisations (40 Augmentations, 10 au plus : LDB 05 l.535). L'Augmentation de race est une pastille de cire
  devant les dix clous, hors des quarante et des dix ; les Tests sont ceux de la présentation (Évaluation 47,
  Perception 46).
- À valider : « Suivant » refusé tant qu'il reste des points.

## creation-talents (7/10)
- Les trois états montent le gabarit `parcours` du kit à `CREATION['skills.talents']` : l'acquis, le choix de la race,
  les tirés (leur jet au dé de leur table, leur état, leur utilisation, leur relance) et le Talent de carrière aux
  rangées ; au détail, la page de l'option choisie (`pageDuTalent`, `src/hote/creation.ts` : Maxi `talentMaxLabel`,
  Tests et description de `talents.json`, le niveau de carrière) et le compteur des sorts qu'elle inclut.
- Race et carrière sur une page ; les trois tirages en sceaux (LDB 05 l.514-531) ; le Talent de carrière parmi quatre
  lignes (un seul : LDB 05 l.535), une grisée, sa raison en bulle au survol.
- État `doublon` (`creation-talents-doublon`) : le tirage 68 rend « Perspicace », déjà retenu « Au choix » ; la ligne
  dit « Maxi atteint : sans effet si gardé » et offre « Relancer Perspicace » (`relancerLeTalent(adresse)`,
  `src/noyau/creation/vueDeLaCreation.ts:661` ; LDB 05 l.484, table l.505-531). Un Talent sous son Maxi dit
  « Déjà possédé ». Le tirage d'exemple remplace « Chanceux ».
- État `sorts-mineurs` (`creation-talents-sorts-mineurs`) : autre héros d'exemple, une Sorcière novice dont le Talent de
  carrière retenu est « Magie mineure » ; la page du centre liste les Sorts de Magie mineure en pastilles, « Magie
  mineure (3 sorts) » et son compte ; les trois retenus en laiton (`sortMineur(id)`, `vueDeLaCreation.ts:672-675`),
  les autres fermés, « Plus rien à répartir. » au survol. Quota = Bonus de Force Mentale (LDB 10 l.714 ; 3 est un
  exemple). Prose : extrait verbatim du Talent (`src/data/talents.json`, `magie-mineure`).
- À valider : pastille « Utilisation » ; l'état `doublon` garde la page du Talent de carrière au centre ; vingt-cinq
  Sorts du Livre de base montrés, la liste réelle est celle que sert le noyau (`idsDeLaSousListe('spell', 'mineure')`).

## creation-possessions (8/10)
- L'état monte le gabarit `parcours` du kit à `CREATION.trappings` : la bourse tombée (son dé, le Statut du niveau 1 et
  la formule de son gain, `pageDeLaBourse`, `src/hote/creation.ts`), le choix du niveau, chaque dotation en liste ; au
  détail, le bagage à ses vignettes (fonds de `heros.js`, `DessinsDeLHote.fond`) et l'objet pris.
- La bourse au dé (1d10 × Standing : LDB 05 l.578), le seul choix réel en trois lignes, la dotation de Classe en
  liste ; « Le bagage » en vignettes d'objets.
- À valider : titre « Le bagage » ; pictogrammes d'objets neufs.

## creation-identite (9/10)
- L'état monte le gabarit `parcours` du kit à `CREATION.details` : le sexe et le nom (pièce `nom`), le physique à ses
  sceaux (pièce `physique`, le dé de chaque trait et son jet : `jetsDuPhysique`, `src/noyau/creation/brouillon.ts`) ; au
  détail, le héros, son espèce et son Niveau (`etatCivilDuBrouillon`), ses traits, ses lignes écrites, le paraphe
  (`SIGNATURE`, `hotes/kit/pieces.ts`). Les trois lignes écrites portent leur rubrique (Motivation, Ambition à court
  terme, Ambition à long terme) : décision de Clément du 2026-12-15
  (https://github.com/MyEdO/game/issues/6916#issuecomment-7727720719).
- Ce que les dés donnent (sexe, âge 15 + d10 : LDB 05 l.711, taille 145 + 5d10 : l.728, yeux, cheveux), le
  physique en un seul tirage (plaque « Physique aux dés », `tirerLePhysique`, `vueDeLaCreation.ts:83`) ; le nom tiré
  ou écrit (LDB 05 l.590) ; un feuillet signé où s'écrivent Motivation (l.432) et Ambitions (l.732), champs à plume.
- À valider : la vue de l'hôte ne sert pas encore la saisie du nom, de la Motivation et des Ambitions (transition
  `withEtatCivil`, `brouillon.ts:808` ; #3009).

## creation-presentation (10/10)
- L'état monte le gabarit `parcours` du kit à `CREATION.presentation` : la tête, les Blessures, les réserves, le signe,
  le Statut et la bourse au corps du choix, lus de la page du héros en création (son état civil, `etatCivilDuBrouillon`,
  et son profil, `profilDuHeros`, `src/hote/creation.ts`) ; ce qui s'écrit au pied ; le profil, les Compétences et les
  Talents au détail, sous le Niveau de la carrière. Le registre des étapes tient la place de la figure, comme à
  chaque étape : le héros se montre par son portrait en tête du choix.
- Le héros achevé : identité, profil, Compétences, Talents, total des PX au registre, « Engager » au coin.
- À valider : la Motivation et le total des PX du héros en création n'ont pas encore de producteur.

## progression-depense-d-experience
- Gabarit de la fiche : PX en jeton, exigences du niveau cochées, bande de profil pressable (cases de carrière en
  laiton, les autres en fer), Compétences et Talents de la carrière avec leur prix. Coûts LDB 07 l.51-56, hors
  carrière doublé l.91, Talent l.105, achèvement l.124-131 ; vue `src/noyau/monde/advancement.ts:143-317`.
- Niveau non achevé : « Niveau suivant » fermé (LDB 07 l.137 ; `src/engine/advancement.ts:243-246`), « Autre
  carrière 200 PX » (l.118, l.144). Panneau fermé par la croix.
- Changement voulu de l'image : le panneau de droite porte les onglets « Talents | Sorts » à la place du ruban « Talents ».
- État `creneaux` (`progression-depense-d-experience-creneaux`) : niveau 2, l'emplacement « (Au choix) » pressé déplie
  ses spécialisations en pastilles ; la retenue en laiton ; « Désigner » la retient sans rien acheter
  (`designerLeCreneau(membreId, slotKey, option)`), la plaque de prix l'achète (LDB 09 l.38 ;
  `src/noyau/monde/advancement.ts:196-249`).
- État `sorts` (`-sorts`) : onglet « Sorts » ; un Sort à apprendre montre son prix (`acheterLeSort(membreId, spellId)` :
  mineure 50 PX par tranche de Bonus de FM, Arcanes 100 PX par tranche de Bonus d'Int, LDB 10 l.680-696, l.714-722 ;
  `src/engine/grimoire.ts:176-193`) ; un Sort connu offre son composant (`acheterLaComposante(membreId, spellId)`, payé de
  la bourse du héros, NI en pistoles d'argent, LDB 46 l.107-113).
- À valider (#4585) : la rangée des valeurs d'arrivée de « Autre carrière » garde sa hauteur, vide sans elles ; les
  Compétences à augmenter défilent sous leur tête ; le pied de l'identité qui progresse prend toute sa place ; les
  mesures du dossier d'une possession tiennent un bloc de deux mesures, vide en partie pour une seule.
- À valider : onglet de la fiche ou écran à part ; Compétences hors carrière repliées ; achat immédiat sans panier ;
  « Désigner » séparé de l'achat ; nombres d'exemple (PX, niveaux, bourse).

## progression-changement-de-carriere
- Niveau 2 achevé : le chemin des quatre niveaux en stations, le niveau inférieur et le suivant pressables à
  100 PX, le niveau 4 hors d'atteinte (LDB 07 l.137) ; la page du niveau suivant (« Devenir Maîtresse Sorcière
  100 PX ») ; une autre carrière par Classe avec son prix (LDB 07 l.144 ; `src/engine/advancement.ts:230-253`).
  Panneau fermé par la croix.
- Changement voulu de l'image : la station 4, hors d'atteinte, dit au survol « saut de niveau impossible (option MJ
  requise) » (texte du noyau, `src/engine/advancement.ts:230-253`).
- État `saut` (`progression-changement-de-carriere-saut`) : règle optionnelle `progression-saut-de-niveau` active
  (`src/data/reglesOptionnelles.json:818` ; LDB 07 l.140, l.148) : toute station se presse, la page est celle du
  niveau visé, « Autre carrière » offre le choix du niveau d'arrivée (`changerDeCarriere(membreId, newCareer, newLevel)`).
- À valider : seules les carrières du Livre de base listées ; la restriction des Sorciers (LDB 07 l.148) n'est pas
  vérifiée par le noyau, donc pas dessinée ; plaque de confirmation de la colonne Carrière non dessinée.

## fiche-possessions
Section « Possessions » de la fiche jugée (`../maquettes/fiche-du-heros.jpg`), écran `fiche-du-heros` ; quatre états du
cartouche de la ligne pressée. Les gestes sont ceux de `src/noyau/gestesDeLObjet.ts`
(« Porter », « Main principale », « Main secondaire », « Ranger dans », « Donner à », « Poser au sol »).
- À valider (#4585) : le profil en douze colonnes fixes, chacune l'abréviation de LDB (M, CC, CT, F, E, I, Ag, Dex,
  Int, FM, Soc, B ; `docs/raw/4e/combat.md:2707`), le nom entier au survol, le même pour les dossiers des possessions
  (`voyage.md`) ; l'identité pose sa tête, ses mesures (Blessures) et ses réserves aux mêmes places que celle d'un
  dossier, les réserves sous un filet à hauteur fixe : celles du héros en jetons de la primitive `reserves` (pictogramme et
  disque, nom au survol, comme la fenêtre du bas), les compteurs d'un dossier nommés en toutes lettres.
- Disposition validée le 2026-12-14 (#6916, https://github.com/MyEdO/game/issues/6916#issuecomment-7715126817, `../validees.json`) :
  deux panneaux. L'identité à gauche : le portrait, les réserves à côté de lui, le nom, l'espèce et la carrière, les
  Blessures, la bourse et les États, le profil en deux rangs de six cases. Les sections à droite, sur toute la largeur,
  leurs onglets se partageant la largeur au-delà de cinq. La figure en pied sort : l'équipement porté se lit dans une
  table, « Armure portée », une rangée par localisation (`HitLocation`), une colonne par couche (souple, flexible,
  rigide ; LDB 63 l.60, l.74), la somme des Points d'Armure au bout, la cape à part ; une pièce pressée s'ouvre comme une
  ligne d'objet. À côté de la table, les panoplies l'une sous l'autre ; dessous, la liste qui défile (« Porté » pour ce
  qui n'est pas une armure, « En vrac et rangé », « Faveurs dues ») et, sous les panoplies, l'objet ouvert ; sans objet
  ouvert la liste prend la largeur, le vrac à côté de ce qui est porté. États `fiche-armure` (trois couches au Corps),
  `fiche-armure-piece` (une pièce ouverte), `fiche-longue-liste`, `fiche-attaques` (deux cartes par rang),
  `fiche-competences` (termes en trois colonnes), `fiche-sept-onglets`.
- `fiche-possessions` (état `arme`) : la rangée des sets d'armes, celui en main cerné ; « + » crée un set
  (`creerLaPanoplie(membreId)`), une main pressée se garnit (`garnirLaPanoplie(membreId, loadoutId, slot, uid)`), la croix
  le supprime (`supprimerLaPanoplie(membreId, loadoutId)`), presser un set le prend (`prendreLaPanoplie`). Refus au
  survol : « Arme à deux mains — pas de seconde main. » (texte du noyau), « Dernière panoplie — un héros en garde
  toujours une. » (`src/noyau/partyFlow.ts:264-309` ; LDB 14 l.138). Listes « Porté », « En vrac et rangé ».
- `fiche-possessions-composant` : un composant « À lier » ouvre les Sorts connus ; en presser un le lie
  (`designerLeComposant(uid, spellId)`, `partyFlow.ts:580-647` ; LDB 46 l.107-113).
- `fiche-possessions-prothese` (Berta) : la Fausse jambe et ses paliers d'entraînement avec leur prix en PX
  (`entrainerLaProthese(uid)`, `partyFlow.ts:718-745` ; LDB 73 l.19, l.23 ; paliers `src/data/trappings.json`,
  `prosthesisTraining`).
- `fiche-possessions-faveur` (Berta) : « Faveurs dues » ; la Faveur pressée dit à qui et pour quoi, où en est son
  solde, et offre « Rompre la Faveur » (`rompreLaFaveur(heroId, favorId)`), sa conséquence dite au-dessus de la
  plaque (LDB 23 l.141-151 ; `src/noyau/favorFlow.ts` ; règle maison `faveur-rumeur-se-repand`). Le solde se joue à
  l'interlude (`solderLaFaveur`, `activitesDuHeros`, `src/noyau/interludeEnVue.ts`), pas sur la fiche.
- À valider : « Panoplies » à l'écran comme au code (le noyau dit encore « set d’armes », `src/i18n/messages/fr.ts`
  `refus.loadoutLast`, que le refus de la maquette ne recopie plus) ; figure générique pour les deux héros ; noms,
  objets et prix d'exemple ; l'échoppe (troc, réparation) revient à la famille `commerce`.

## fiche-augmentations
Proposition du 2026-12-16 (#7066), à valider sur carte : les Augmentations dans la fiche et le détail de toute chose
ouvert à droite, sans que la page bouge. Elle change la disposition validée le 2026-12-14.
- Une page et son volet : toute section tient sa page à gauche et, à droite, une colonne de largeur fixe où s'ouvre la
  chose pressée (`fiche.objet`) ; le volet tient sa place ouvert comme fermé (fermé, il dit « Presser une chose de la
  fiche ouvre ici son détail. »). « Porté » et « En vrac et rangé » restent l'un sous l'autre, les Attaques l'une sous
  l'autre, les termes en une colonne. États validés que cela change : `fiche-attaques`, `fiche-competences`,
  `fiche-sept-onglets`, `fiche-longue-liste`, `fiche-armure`.
- Une seule forme de chose ouverte, celle de l'objet : le cartouche, les faits, le texte du livre qui défile et sa
  source, les listes à choisir, les gestes, « Ouvrir au Codex » le dernier. États `fiche-competence-ouverte`,
  `fiche-talent-ouvert`, `fiche-sort-ouvert`, `fiche-caracteristique-ouverte`, `fiche-etat-ouvert`,
  `fiche-carriere-ouverte` (ce que le niveau demande encore, ses niveaux, puis le texte du livre et les autres carrières ;
  le niveau suivant se prend là), `fiche-niveau-ouvert` (tout niveau pressé dit ce qu'il donne avant d'y passer, le geste
  « Devenir » à son coût ou refusé), `fiche-armure-vide-ouverte`
  (une couche vide ouvre la localisation et ce qu'elle peut porter). Trait, Atout d'arme et espèce prennent la même
  forme, sans état à eux.
- Les Augmentations (feuille de personnage, LDB ; `CRB 007`) : une case du profil augmentée dit sous sa valeur
  l'initiale et ce que les Augmentations ajoutent ; une Compétence se lit en Caractéristique, Augmentations et total,
  le geste qui en achète une au bout de sa ligne, son coût en PX, refusé en bulle. Les Talents et les Sorts offerts
  suivent ceux acquis, sous « À apprendre ». Les PX se lisent à côté de la bourse. États
  `fiche-competences-augmentations` et `fiche-competences-augmentations-5e` (une Augmentation y vaut +5, `CRB 015 l.7`).
- L'onglet Progression sort : l'achat vit sur la ligne de la Compétence, du Talent ou du Sort, dans le volet de la
  Caractéristique et dans celui de la carrière.
- Les Panoplies disent à quoi elles servent au survol de leur titre.
- À valider : noms, coûts et refus d'exemple ; la rééducation de la main secondaire n'a pas encore de place.

## Choix de la migration en maquettes JSON (#4411), à valider
- Largeurs : `dispositions.md` garde au choix et au héros leur largeur, ce que 1280 ne tient pas ; le choix prend 484,
  le héros 340, le détail se tend entre eux.
- Méthodes des Caractéristiques en lignes cochées avec leur gain, plus en plaques ; le dé de la création est le sceau du
  kit ; la variante du signe passe sous la liste des signes, ses pastilles en une rangée.
- Fiche : la figure prend 180 de large ; le bandeau du groupe est posé comme le veut le gabarit 3, celui que pose aussi
  le dossier d'une possession (`hotes/kit/dossier.ts`).
- Pièces gardées dans `sources/heros/heros.css` plutôt qu'au kit : jeton, pastille de palier, clous d'Augmentation,
  station du chemin ; elles n'ont pas encore de seconde famille.
- Libellés chiffrés (« 3 Talents au d100 », « Augmentations à +5 ») plutôt qu'en toutes lettres ; la bourse de création
  dit « 7/- », sans « sept pistoles d'argent ».
- Bulles de refus : sous la ligne refusée dans une liste, à droite de la pastille dans les Sorts de Magie mineure, au-dessus
  partout ailleurs ; l'état `creation-talents-sorts-mineurs` montre le refus sur « Tendre l'oreille ».
