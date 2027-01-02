---
paths:
  - "projets/atelier-des-villes/**"
  - "scripts/recette/pilote-atelier-dedans.mjs"
  - "src/noyau/edition/**"
  - "src/noyau/monde/bati/**"
  - "src/noyau/monde/batiment/**"
---

# Bâtir une ville dans l'Atelier

Complète `atelier-des-villes.md` : ce que chaque geste demande. La syntaxe des lignes `*` vit en tête de `scripts/recette/pilote-atelier-dedans.mjs`. #7949

- **Vrai et visitable** : ni fausse fenêtre, ni trou collé, ni lumière sans source. Une masure passe par `delabrement`, `toitRapiece`, `trousDuToit`, `affaissement` et `devers` ; ses fenêtres sont celles du bâtisseur, brisées ou barricadées selon son délabrement.
- **Côté** : le côté `c` va de `contour[c]` à `contour[c+1]` ; l'abscisse `x` d'un ajout croît vers `contour[c]`.
- **Pièces** : au contour de leur emprise, jamais à cheval sur deux. Un point posé au milieu d'un côté commun coupe le mur en deux, et une porte à cheval le déborde. Un pan de moins de 1,4 m ne reçoit pas de porte.
- **Volées** : dès qu'une volée est tracée dans une emprise, celle du bâtisseur disparaît ; tracer alors toutes ses volées, à tous ses niveaux. Un escalier longe un mur et porte sur lui, il ne tient jamais le milieu de la pièce.
- **Comble** : une maison d'un niveau sous un toit haut a un comble, donc une volée ; `rise=1.4` l'ôte. Le foyer d'office s'ôte par `cheminee=false`.
- **Cloisonner, meubler, ranger** : `cloisonner` coupe les niveaux d'une seule pièce au train de vie donné (`misere`, `modeste`, `aise`, `nain`, `atelierNain`), `meubler` les garnit, `ranger` déplace ce que le dedans signale à la place libre la plus proche. Un meuble posé dans un autre lui est attaché et ne se range plus.
- **Maison ordinaire** : « Habiller les maisons du secteur ouvert » (lot : `habiller <secteur> …`) donne à chacune un métier, une enseigne, un ou deux objets à son pied (un logis : au plus un banc ou des fleurs), selon le nom du secteur et le genre de sa rue ; un lot pour toute la ville, joué après les lieux décrits. Son dedans ne s'écrit pas : le noyau le meuble à l'approche de l'œil (`mobilierDOffice.ts`), par son métier (`metiers-de-maison.json`) et le train de vie de sa rue (`trains-de-vie.json`). Décrire son bâtiment lui ôte ce mobilier. Un atelier décrit, à pièces et à meubles posés, prend le métier de son nom ; un nom qui n'en dit aucun veut `metier` au bâtisseur, sinon personne n'y travaille. Le nom dit l'usage (`metierDuNom`) : « Logis du tanneur » se loge, « Réserve du tanneur » se remplit, seul « Atelier », « Échoppe » ou le métier nu y travaille ; rejouer le geste corrige une maison dont le métier n'est pas celui de son nom.
- **Rue et pierre** : `niveler <secteur> …` remet de niveau les toits dont l'égout monte de biais ; `degager <secteur> …` écarte les décors pris dans un mur ou au bord d’une terrasse (rien ne se pose sur les marches d’un escalier : `villes.test.ts`), et retire du pied d'une maison habillée ce que ni son métier ni un logis n'y tient ; après l'habillage, `maconner <secteur> …` renforce les maisons de pierre.
- **Ouvrages de façade** : `oriel` (en encorbellement), `galerie` (circulation à l'étage, sa pièce s'y ouvre), `portique` (auvent sur piliers, devant libre au moins 2 m), `passerelle` (d'un étage à l'autre), `abri` (sous un drap), `applique` `pinacle`, `contrefort`, `mascaron` ; l'emblème d'une bannière ou d'une porte se règle par `embleme.id`.
- **Ponton** : de la rive au large, à fleur de quai ou haussé ; `estacade` le met sur pieux croisés, à garde-corps, dès 0,6 m de haut ; `marches` prend un escalier sur son premier ou son dernier tronçon (1,3 m de long par mètre de haut). On passe dessous à partir de 2 m. Deux ouvrages de plain-pied s'ouvrent l'un sur l'autre.
- **Clôture** : `osier` fait d'un pan de palissade une claie tressée.
- **Contrôle** : regarder chaque lieu dehors et dedans à hauteur d'œil, à côté de l'illustration du livre, avant de l'écrire dans `src/scenes/villes/`.
