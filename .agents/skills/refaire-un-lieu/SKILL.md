---
name: refaire-un-lieu
description: À utiliser pour bâtir, refaire, meubler ou peupler un lieu d'une ville (temple, boutique, théâtre, taverne, maison nommée), ou en montrer une photo : dossier, illustrations, liste, dessin, photo sous l'angle du livre, planche, juge.
---
<!-- GENERATED: agents:sync; source=.claude/skills/refaire-un-lieu/SKILL.md -->

# Refaire un lieu d'une ville

Un lieu à la fois : le suivant ne s'ouvre qu'une fois celui-ci conforme, ou ses écarts restants dits à l'utilisateur.
Rien ne se dessine avant l'étape 3. Aucune image intermédiaire ne part à l'utilisateur. Règle : `.claude/rules/references-des-villes.md`.

## 1. Le dossier
- `node chantier/references/registre/dossier.mjs <lieu> --depot <ce dépôt>` (dépôt privé). « Registre périmé » : le reconstruire d'abord.
- Le texte entier du lieu, à chaque passage du dossier et par `git grep` de son nom et de ses habitants dans `Source/`, suppléments compris.
- Le lieu au prototype, s'il y existe, est une interprétation à dépasser : on le regarde, son code et ses modèles n'entrent jamais ici (fiche `user-doctrine-le-prototype-se-depasse`).

## 2. Les images, regardées une par une
Chaque « Image du lieu » s'ouvre par `Read`, portraits et intérieurs compris, puis ses détails se recadrent en grand.
La légende du registre ne suffit pas. Image mal décrite, absente ou introuvable : se corrige dans le geste, section « Corriger ce que la recherche rend mal » de `chantier/references/LISEZ-MOI.md`.

Puis écrire en tête de la fiche du lieu, avant tout dessin, ce que l'on voit : comment les volumes s'empilent et se touchent, où l'on passe,
qui vit où, et l'état de chaque matière. Ce texte, pas le souvenir de l'image, conduit le dessin.

## 3. La liste de ce qui doit se voir
Au dépôt privé, `chantier/lieux/<lieu>.md`, une ligne par élément, avec sa provenance (image ou passage) et son état (`à faire`, `fait`, `écart`) :
- dehors : gabarit, étages, matières, ouvertures, enseigne, ornements ;
- dedans : murs, sol, plafond, supports, meubles, lumières, par mur et par place dans le cadre ;
- le train de vie : misère, aisance ou faste, et ce qu'il fait à chaque matière. Il vaut pour tout ce qui se voit : murs, sols, plafonds, pignons, toits,
  cheminées, fenêtres, portes, escaliers, meubles, tissus. Une seule pièce au-dessus ou au-dessous trahit le lieu ;
- la vie du quartier : bêtes, herbes, linge, ordures, étals, ce qui se fait dehors ;
- gens : nom, âge, tenue, ce qu'ils font, ce qu'ils disent ;
- le cadre de chaque illustration : d'où elle est prise, vers où, à quelle hauteur, ce qui touche chaque bord.

Le lieu doit offrir le recul que ce cadre demande : la place se règle avant les meubles.

## 4. Le dessin
- Pièces, portes, meubles : les pages de `chantier/references/travaux/`. Un décor neuf : skill `creer-un-personnage-3d`, son `REFERENCES` à `donnees.py` nomme les images et les passages de l'étape 3.
- Un décor existant se pose, il ne se refait pas ; ce que le catalogue ou l'Atelier ne sait pas faire s'y ajoute d'abord ; une matière absente de l'illustration ne s'emploie pas.
- Ce que ni l'image ni le texte ne montrent est une adaptation : la liste le dit.

## 5. Le dedans se parcourt, puis la photo et la planche
- Avant toute photo : `npx tsx <dépôt privé>/chantier/outils-trace/habillage/relever-un-dedans.mts <ce dépôt> <secteur> <sortie.json>`, lancé d'ici, dit « rien à dire » : ni pièce coupée, ni porte ou escalier gêné, ni fenêtre bouchée, ni foyer sans conduit. `src/scenes/villes/interieurs-*.test.ts` le rejouent en CI.
- Puis `degager-les-postes.mts <ce dépôt>`, du même dossier, après chaque pose d'habitants ou d'une place (`releve/places.json`) : une place serrée contre un meuble ne montre jamais personne (`projets/ubersreik/suites/postes.test.ts`). La photo attend que tous les habitants soient arrivés.
- `registre/photos.mjs --construire`, dans la vraie ville, au cadre de l'illustration écrit à l'étape 3, en vue `.json`. Puis la façade depuis la rue.
- `registre/planche.py <lieu> … --rendu <toutes les photos>`. L'ouvrir, reprendre la liste ligne par ligne, corriger, refaire.

- Le crible : lister chaque modèle, matière et décor présent au lieu, et répondre pour chacun « a-t-il été repris au train de vie de ce lieu ? ».
  Vues de près obligatoires : mur à deux mètres, plafond, sol, dessous d'un étage, pignon, cheminée, fenêtre, tissu. Une texture en gros carrés, un drap raide
  ou une poutre neuve se corrige au modèle, pas à la photo.
- La variété : deux maisons voisines ne partagent ni leurs hauteurs d'étage, ni leurs tailles de fenêtre, ni leurs réparations.

## 6. Le juge
Quand la liste n'a plus d'écart à tes yeux, un agent `juge` neuf reçoit l'illustration, le texte, la photo et `grille-du-juge.md`, rien d'autre : ni la liste, ni ton avis. Aucune image ne part à Clément avant que la grille passe.
Question : ce qui manque, ce qui est de trop, ce qui diffère, par ordre d'importance. Corriger, un second passage, puis s'arrêter là.

## 7. L'envoi
Avant de pousser des décors neufs, ou un geste de `scripts/personnage-3d/decor/` que d'autres modèles partagent : `npm run personnage-3d:tests -- test_decor`,
que la CI ne joue qu'en file de fusion. Tout modèle qui n'y rend plus ses octets publiés se reconstruit, se regarde et se verse.

La planche, avec ce qui diffère encore, dit en une phrase par écart. La planche est privée : jamais au dépôt public, ni dans un ticket ou une PR.
