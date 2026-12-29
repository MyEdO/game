# Atlas RAW — Bâtiments : murs, étages et usages

> Ce que les livres disent de la forme et de l'usage d'un bâtiment. Chaque passage cite `LIVRE NN l.X-Y` (source = dernier recours). Voir [`sources.md`](../sources.md), [`00-index.md`](00-index.md).
> Les champs **Implémente** référencent le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Immeuble de bas-fond — galeries et une pièce par famille](#immeuble-de-bas-fond--galeries-et-une-pièce-par-famille)
- [Échoppe à étages — boutique, logis et locataires](#échoppe-à-étages--boutique-logis-et-locataires)
- [Entrepôt de quai — murs, étage et portes](#entrepôt-de-quai--murs-étage-et-portes)
- [Bâtiments d'une ville — université, marché, théâtre, fonderie, scierie](#bâtiments-dune-ville--université-marché-théâtre-fonderie-scierie)

---

## Immeuble de bas-fond — galeries et une pièce par famille

La Citadelle de la Misère, à Toteninsel (Quartier Est d'Altdorf), est l'exemple décrit d'un bas-fond.

- **Dehors** : galeries de bois et pièces en débord cachent les bâtiments d'origine ; huttes à clayonnage enduit de torchis ; volets cassés pour fenêtres ; gouttières et toits qui fuient.
- **Dedans** : une seule pièce par famille ; couloirs et escaliers partent dans tous les sens.

> « Il y a tellement de galeries en bois décrépit et de pièces qui débordent sur l'extérieur que les bâtiments d'origine sont indiscernables. Les huttes à clayonnage enduit de torchis sont humides et tachées de boue. » — `ACE 06 l.336`

> « Chaque famille vit dans une seule pièce, où règne l'odeur âcre de la dépravation humaine. Les couloirs et les escaliers partent dans tous les sens, comme un tunnel creusé par un asticot dans un cadavre. » — `ACE 06 l.338`

**Sources RAW** :
- `ACE 06 l.334-338` — la Citadelle de la Misère, dehors puis dedans

**Voir aussi** : [Échoppe à étages](#échoppe-à-étages--boutique-logis-et-locataires)
**Implémente :** [État calculé](../implemente.generated.md#4ebatimentsimmeuble-de-bas-fond-galeries-et-une-piece-par-famille)

---

## Échoppe à étages — boutique, logis et locataires

La fromagerie d'Harzert, sur l'Altstrasse d'Ubersreik : la taxe à la largeur de façade fait des échoppes étroites et hautes.

| Niveau | Usage |
|---|---|
| Sous-sol | cave de garde, froide et humide |
| Rez-de-chaussée | boutique coupée en deux par un comptoir ; bureau dans le fond |
| Premier étage | logis du fromager : chambre, cuisine, petit salon |
| Deuxième étage | loué : une famille de dix-sept personnes |
| Troisième étage | loué : un artiste |

Les locataires montent par des escaliers depuis la ruelle, derrière le magasin.

> « Les biens immobiliers, très prisés, sont relativement chers sur l'Altstrasse et chaque échoppe est taxée en fonction de la largeur de sa façade. C'est pourquoi la fromagerie d'Herbert, comme tous les établissements adjacents, est étroite et haute. Le rez-de-chaussée du magasin est divisé en deux par un comptoir en bois. » — `BDR 05 l.13`

> « Les deux étages du dessus sont loués à des locataires privés qui accèdent à leurs logis en gravissant des escaliers branlants, depuis la ruelle derrière le magasin. » — `BDR 05 l.20`

**Sources RAW** :
- `BDR 05 l.13` — taxe de façade, boutique et bureau
- `BDR 05 l.20` — cave, logis du premier et étages loués

**Voir aussi** : [Entrepôt de quai](#entrepôt-de-quai--murs-étage-et-portes)
**Implémente :** [État calculé](../implemente.generated.md#4ebatimentsechoppe-a-etages-boutique-logis-et-locataires)

---

## Entrepôt de quai — murs, étage et portes

L'entrepôt d'Oldenhaller, au Reiksport d'Altdorf : pierre au rez-de-chaussée, bois à l'étage, ardoise au toit.

> « Les murs de pierre au rez-de-chaussée du bâtiment soutiennent un étage en bois où l'on trouve des fenêtres trop étroites pour permettre le passage d'un humain. Le toit est en ardoises alors que la paire de larges portes est en bois. Solidement cadenassée et verrouillée par de lourdes chaînes, cette entrée fait presque la largeur entière du mur face aux quais. » — `BDR 05 l.28`

**Sources RAW** :
- `BDR 05 l.28` — murs, étage, toit et portes

**Voir aussi** : [Échoppe à étages](#échoppe-à-étages--boutique-logis-et-locataires)
**Implémente :** [État calculé](../implemente.generated.md#4ebatimentsentrepot-de-quai-murs-etage-et-portes)

---

## Bâtiments d'une ville — université, marché, théâtre, fonderie, scierie

Ce qui se bâtit dans une capitale (Altdorf) et dans un hameau de bûcherons (Hohenfahrt). Les livres décrivent ces bâtiments sans en donner le prix, la durée de chantier ni le rapport.

| Bâtiment | Où | Ce que le livre en dit |
|---|---|---|
| Fonderie | Collège Doré, Altdorf | cinq étages, forges et laboratoires ; hautes cheminées ; eau du Reik pour refroidir les fourneaux et mouvoir les roues hydrauliques |
| Université | Altdorf | complexe fortifié à cinq portes : amphithéâtres, dortoirs, bureaux |
| Théâtre | Temple du drame, Altdorf | haute et large bâtisse de briques rouges ; accueille les compagnies en tournée |
| Marché | grande place d'Altdorf | étals chaque jour : poisson au sud, fruits et légumes au centre, bric-à-brac au nord |
| Scierie | Hohenfahrt | entourée d'une palissade de planches de 1,80 m ; le village vit du bois et de l'ardoise |

> « De hautes cheminées crachent des fumées âcres et multicolores, et un système de tuyauterie détourne l'eau du Reik pour refroidir les fourneaux et alimenter les roues hydrauliques. » — `ACE 07 l.111`

> « Cinq portes s'ouvrent sur un dédale tentaculaire d'amphithéâtres, de dortoirs et de bureaux. » — `ACE 07 l.202`

> « La haute et large bâtisse de briques rouges a pour enseigne deux grands masques suspendus côte à côte » — `ACE 07 l.895`

> « Chaque jour, la plus grande place du marché d'Altdorf se remplit d'étals surmontés d'auvents aux couleurs vives. » — `ACE 07 l.949`

> « Les bâtiments importants le long de la rue principale comprennent une scierie entourée d'une palissade de planches mesurant 1,80 m » — `LRC 80 l.21`

**Sources RAW** :
- `ACE 07 l.109-111` — la fonderie du Collège Doré
- `ACE 07 l.200-202` — l'université d'Altdorf
- `ACE 07 l.893-895` — le théâtre du Temple du drame
- `ACE 07 l.945-949` — Fischemarkt et le marché d'Altdorf
- `LRC 80 l.21` — la scierie de Hohenfahrt

**Voir aussi** : [Entrepôt de quai](#entrepôt-de-quai--murs-étage-et-portes) · [Entreprises](entreprises.md)
**Implémente :** [État calculé](../implemente.generated.md#4ebatimentsbatiments-d-une-ville-universite-marche-theatre-fonderie-scierie)
