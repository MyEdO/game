# Atlas RAW — Bâtiments : murs, étages et usages

> Ce que les livres disent de la forme et de l'usage d'un bâtiment. Chaque passage cite `LIVRE NN l.X-Y` (source = dernier recours). Voir [`sources.md`](../sources.md), [`00-index.md`](00-index.md).
> Les champs **Implémente** référencent le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Immeuble de bas-fond — galeries et une pièce par famille](#immeuble-de-bas-fond--galeries-et-une-pièce-par-famille)
- [Échoppe à étages — boutique, logis et locataires](#échoppe-à-étages--boutique-logis-et-locataires)
- [Entrepôt de quai — murs, étage et portes](#entrepôt-de-quai--murs-étage-et-portes)
- [Auberges et tavernes : tirer un établissement — TAV 4 à 11](#auberges-et-tavernes--tirer-un-établissement--tav-4-à-11)
- [Auberges et tavernes : la carte, les lits et les prix — TAV 16 à 18](#auberges-et-tavernes--la-carte-les-lits-et-les-prix--tav-16-à-18)
- [Auberges et tavernes : les clients, les jeux et le spectacle — TAV 19 à 25](#auberges-et-tavernes--les-clients-les-jeux-et-le-spectacle--tav-19-à-25)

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
## Auberges et tavernes : tirer un établissement — TAV 4 à 11

**Source :** TAV 04 l.7-21, TAV 05 l.5-9, TAV 05 l.15, TAV 05 l.21, TAV 05 l.27, TAV 07 l.5, TAV 07 l.9-20, TAV 08 l.5-7, TAV 08 l.11-38, TAV 09 l.7-25, TAV 10 l.5-9, TAV 10 l.13-24, TAV 10 l.28-39, TAV 10 l.43-54, TAV 11 l.5-15, TAV 11 l.19

### Règle

#### Tirer un établissement › Dans l'ordre

1. **Son rang** : Bronze pour les pauvres, Argent pour les artisans et les voyageurs, Or pour les riches. (TAV 04 l.7)
2. **Le personnel, la carte et les lits.** (TAV 10 l.5)
3. **Son allure**, et une particularité si vous voulez. (TAV 07 l.5, TAV 08 l.5)
4. **Les places, les jeux et le spectacle**, puis les clients. (TAV 20 l.13, TAV 21 l.5)

#### Tirer un établissement › Son rang

| 2d10 | En ville | À la campagne |
|---|---|---|
| 2–12 | Bronze | Bronze |
| 13–15 | Argent | Bronze |
| 16–17 | Argent | Argent |
| 18–19 | Or | Argent |
| 20 | Or | Or |

(TAV 04 l.15-21)

**Un relais de diligences** est presque toujours d'Argent. Un village a une ou deux maisons de Bronze. (TAV 04 l.9, TAV 04 l.11)

#### Tirer un établissement › Le personnel

**Lance 1d10 par colonne**, ici et pour la carte et les lits. (TAV 10 l.5)

| 1d10 | Bronze | Argent | Or |
|---|---|---|---|
| 1 | Patron seul | Au plus juste | Normal |
| 2 | Patron seul | Normal | Normal |
| 3–5 | Au plus juste | Normal | Normal |
| 6–7 | Normal | Normal | Bon |
| 8 | Normal | Bon | Bon |
| 9–10 | Normal | Bon | Excellent |

(TAV 10 l.13-24, TAV 10 l.28-39, TAV 10 l.43-54)

- **Patron seul** : c'est chez lui, parfois sans licence. (TAV 11 l.5)
- **Au plus juste** : un mauvais patron et quelques domestiques. Sans cuisinier, la nourriture est mauvaise. (TAV 11 l.7)
- **Normal** : un patron, des domestiques, un portier, et un cuisinier si on mange. (TAV 11 l.9)
- **Bon, Excellent** : les mêmes en mieux. L'excellent a aussi des artistes, un chasseur de rats et des cochers. (TAV 11 l.11, TAV 11 l.13)
- **Un relais de diligences** a aussi des palefreniers. (TAV 11 l.15)

#### Tirer un établissement › Les boissons servies

**Lance 1d10**, selon le rang : (TAV 10 l.5)

| 1d10 | Bronze |
|---|---|
| 1 | Petite bière, mauvaise |
| 2 | Petite bière |
| 3 | Bière, mauvaise |
| 4–5 | Bière |
| 6 | Petite bière, bière |
| 7 | Bière, bière forte |
| 8 | Bière, bière forte, tord-boyaux |
| 9 | Bière, tord-boyaux, vin |
| 10 | Bière, bière forte, tord-boyaux, vin |

(TAV 10 l.13-24)

| 1d10 | Argent |
|---|---|
| 1–2 | Bière |
| 3–4 | Bière, bière forte |
| 5 | Bière, bière forte, tord-boyaux |
| 6 | Bière, bière forte, vin |
| 7 | Bière, bière naine, bière forte, tord-boyaux, vin |
| 8–9 | Bière, bière forte, eau-de-vie, vin |
| 10 | Bière, bière naine, bière forte, eau-de-vie, vin, bon vin |

(TAV 10 l.28-39)

| 1d10 | Or |
|---|---|
| 1 | Bière, bière forte, eau-de-vie, vin |
| 2–3 | Les mêmes, et du bon vin |
| 4 | Les mêmes, bon vin et bière naine |
| 5 | Bière, bière forte, eau-de-vie, bon vin, excellente eau-de-vie |
| 6 | Les mêmes que 5, et de la bière naine |
| 7 | Bière, bière forte, eau-de-vie, bon vin, vin légendaire |
| 8–9 | Les mêmes que 5, et du vin légendaire |
| 10 | Bière, bière naine, eau-de-vie, bon vin, excellente eau-de-vie, vin légendaire |

(TAV 10 l.43-54)

#### Tirer un établissement › Les plats servis

| 1d10 | Bronze | Argent | Or |
|---|---|---|---|
| 1 | Rien | Un en-cas | Un en-cas |
| 2 | Rien | Ragoût | Repas |
| 3 | Un en-cas, mauvais | Plat simple, mauvais | Carte |
| 4 | Un en-cas | Plat simple, et relance | Carte |
| 5 | Un en-cas, et relance | Plat simple | Carte |
| 6 | Ragoût, mauvais | Repas, mauvais | Belle carte |
| 7 | Ragoût | Repas | Belle carte |
| 8 | Ragoût, et relance | Repas, et relance | Belle carte |
| 9 | Plat simple, mauvais | Carte | Grande carte |
| 10 | Plat simple | Carte | Grande carte |

(TAV 10 l.13-24, TAV 10 l.28-39, TAV 10 l.43-54)

#### Tirer un établissement › Les lits

Le nombre de lits du dortoir, puis le nombre de chambres. +3 au dé pour un relais de diligences : (TAV 18 l.9, TAV 18 l.13, TAV 18 l.19)

| 1d10 | Bronze |
|---|---|
| 1–4 | Rien |
| 5 | Dortoir de 12, mauvais |
| 6 | Dortoir de 12 |
| 7 | Dortoir de 18, mauvais |
| 8 | Dortoir de 18 |
| 9 | Dortoir de 12 et 2 chambres, mauvais |
| 10 | Dortoir de 12, 2 chambres |

(TAV 10 l.13-24)

| 1d10 | Argent |
|---|---|
| 1 | Rien |
| 2 | Dortoir de 12 |
| 3 | Dortoir de 18 |
| 4 | Dortoir de 12, 2 chambres |
| 5 | Dortoir de 12, 6 chambres |
| 6 | Dortoir de 12, 2 chambres, 2 grandes |
| 7 | Dortoir de 12, 6 chambres, 4 grandes |
| 8 | 6 chambres, 2 grandes |
| 9 | 8 chambres, 4 grandes |
| 10 | 8 chambres, 4 grandes, 2 belles |

(TAV 10 l.28-39)

| 1d10 | Or |
|---|---|
| 1–2 | Rien |
| 3 | 6 chambres, 2 grandes |
| 4 | 8 chambres, 4 grandes |
| 5 | 8 chambres, 4 grandes, 2 belles |
| 6–8 | 6 belles chambres |
| 9–10 | 12 belles chambres |

(TAV 10 l.43-54)

#### Tirer un établissement › Son allure

**Lance 1d10**, 5 de plus pour l'Argent, 10 de plus pour l'Or. (TAV 07 l.5)

| 1d10 | Allure |
|---|---|
| 1–3 | **Bouge infâme.** Sol de boue et de paille moisie, fumée, trous de rats, meubles cassés |
| 4–5 | **Pauvre mais digne.** Joncs frais, pots vidés chaque soir, quelques images pieuses |
| 6 | **Très pieuse.** Versets gravés aux poutres et symboles d'un dieu partout |
| 7 ou 14 | **Militaire ou navale.** Armes, uniformes et souvenirs de pays lointains |
| 8 ou 13 | **Excentrique.** Murs penchés, couleurs criardes, meubles dépareillés |
| 9–12 | **La taverne ordinaire.** Rez-de-chaussée en pierre, comptoir large, bon feu, cave fraîche |
| 15 | **Pavillon de chasse.** Arbalètes et têtes d'animaux, même en pleine ville |
| 16 | **Tape-à-l'œil.** Dalles, tapisseries, lustres et dorures |
| 17 | **Au nom d'un protecteur.** Ses armes et son portrait sont partout |
| 18–20 | **Splendide.** Chêne sculpté, étains gravés, vitraux, grands tableaux |

(TAV 07 l.9-20)

#### Tirer un établissement › Une particularité

**Si vous voulez : lance 2d10**, 5 de plus pour l'Argent, 10 de plus pour l'Or. Le MJ écarte ce qui ne va pas au lieu. (TAV 08 l.5, TAV 08 l.7)

| 2d10 | Particularité |
|---|---|
| 2 | **Des riches s'encanaillent.** Tire les clients avec 9 de plus |
| 3 | **Réunion politique secrète**, dans une salle à part |
| 4 | **École du soir.** Des amateurs y enseignent leur savoir |
| 5 | **Saccagée** par une bagarre. Peu de stock, un patron inquiet |
| 6 | **Des dettes.** Racket ou impôts : prix montés, jusqu'à 25 % |
| 7 | **Meilleure que prévu.** Un rang de plus pour la carte |
| 8 | **Clients louches.** Tire trois clients criminels |
| 9 | **Un sanctuaire**, souvent à Sigmar |
| 10 | **Tournoi de dés ou de cartes.** 2d10 clients de plus, mises doublées |
| 11–12 | **Presque à sec.** Il reste 2d10 pintes, peut-être coupées d'eau |
| 13 | **Boycottée.** Personne d'autre que vous, et on vous le reprochera |
| 14 | **Provocateurs.** Trois hommes payés par un rival gâchent la soirée |
| 15 | **Personnel absent.** Il compte comme au plus juste |
| 16 | **Un espion** parmi les clients |
| 17 | **Une mascotte étrange**, à qui on passe tout |
| 18 | **Quelque chose d'étrange.** Tire sur la table suivante |
| 19 | **Rien à manger** |
| 20 | **Nourriture mauvaise**, cachée sous les épices. Test de Perception (Goût) (+40) pour le sentir |
| 21 | **Des rats dans les murs** |
| 22 | **Patron superstitieux.** Il chasse qui tente le sort |
| 23 | **Liste noire.** On y entre vite |
| 24 | **Moins bonne que prévu.** Un rang de moins pour la carte |
| 25 | **Prix cassés.** Tout à moitié prix |
| 26 | **Un club** se réunit chaque semaine |
| 27 | **Trésors piégés.** Test d'Escamotage (+0) pour les prendre, ou une aiguille : Test de Résistance (−20), sinon un État Empoisonné, et un de plus par DR d'échec |
| 28 | **Tournoi d'Alvatafl.** 2d10 clients de plus, 3 CO la partie |
| 29 | **Personnel incapable** |
| 30 | **Qui les a laissés entrer ?** Tire un client avec 1d10 |

(TAV 08 l.11-38)

#### Tirer un établissement › Quelque chose d'étrange

| 2d10 | Étrangeté |
|---|---|
| 2 | **Un Ogre**, client, garde du corps ou portier |
| 3 | **Deux à quatre Elfes**, consternés par l'endroit |
| 4 | **Une chambre hantée.** 3 % de chances par nuit que le Fantôme attaque, pendant 1d10 Rounds |
| 5 | **Un patron fanatique**, parfois d'un culte interdit |
| 6 | **Des combats clandestins**, à la cave |
| 7 | **Une sorcière** parmi les clients. Focalisation et Langue (Magick) à 35 + 4d10. Ragot (+0) |
| 8 | **Une chambre maudite.** Y dormir : Test de Calme (+0), ou tu perds tes points de Chance jusqu'à la fin de la séance |
| 9 | **Un mutant**, client ou employé, pas encore perdu |
| 10 | **Des Rats géants** à la cave. Acculés, ils mordent |
| 11 | **Trois à six Nains.** Pour leur plaire, réussis quatre Tests de Résistance à l'alcool de suite |
| 12 | **Un malade contagieux.** *Peste Noire* ou *Vérole Urticante*, par exemple |
| 13 | **Moisissure bleue** sous un lit |
| 14 | **Moisissure jaune** à la cave. Test de Discrétion (−10) pour ne pas la déranger |
| 15 | **Une Araignée géante**, de *Taille (Petite)*, au grenier |
| 16 | **Un objet magique**, gardé ou oublié dans un coin |
| 17 | **Un éclat de malepierre** |
| 18 | **Une caisse de liqueur de rêves** |
| 19 | **1d10 Snotlings** à la cave. Ils volent la nuit |
| 20 | **Un Vampire** parmi les clients |

(TAV 09 l.7-25)

**Une moisissure dérangée** lâche un nuage de 5 mètres pendant 1d10 Rounds. Test de Résistance Accessible (+20) à chaque Round, ou un État, et un de plus par DR d'échec : Empoisonné pour la bleue, Aveuglé pour la jaune. La jaune coûte aussi 1 Blessure par Round. (TAV 09 l.18, TAV 09 l.19)

**Le Vampire** a une chance sur deux de boire un dormeur dans la nuit : Test opposé de Discrétion contre Perception. S'il gagne, 1d10 Blessures et un État Exténué, sans réveiller la victime. (TAV 09 l.25)

### Preuves

> « For this reason, when generating an inn, it is necessary to decide whether it is a Gold Tier venue catering to the well-to-do and found in a wealthy district of town, a Silver Tier venue catering to professional people, scholars, and respectable bohemian types, or a Brass Tier venue catering to the poor and located in one of the sprawling rookeries. » — TAV 04 l.7

> « Large towns and cities have a population large enough to support several Gold and Silver Tier venues, and scores of Brass Tier dives. Smaller towns may lack a high-class venue but are still home to several Silver and Brass Tier places. Villages tend to be home to one or two Brass Tier venues. » — TAV 04 l.9

> « Coaching inns are different and are almost all treated as Silver Tier places. They are used by a wide variety of travellers, so those who are used to more sumptuous venues must put up with relative hardship, whilst those used to the rambunctiousness and cheap prices of an inner-city dive may balk at the cost of the fare and face the marked distaste of staff and patrons if they become drunk and disorderly. » — TAV 04 l.11

| 2d10 | Urban Location | Rural Location | TAV 04 l.15 |
|---|---|---|---|
| 2–12 | Brass | Brass | TAV 04 l.17 |
| 13–15 | Silver | Brass | TAV 04 l.18 |
| 16–17 | Silver | Silver | TAV 04 l.19 |
| 18–19 | Gold | Silver | TAV 04 l.20 |
| 20 | Gold | Gold | TAV 04 l.21 |

> « A distinctive name attached to a distinctive image is a useful advertisement in the Empire, as a largely illiterate populace may misidentify a tavern that lacks a gaudy sign. Most Brass and Silver Tier inns, catering to the uneducated in an often-crowded marketplace, go to great lengths to think up a grandiose name and eye-catching sign. Gold Tier places, quite happy to alienate the hoi polloi, often forego a sign in favour of neatly lettered text, and adopt names associated with stately grandeur rather than a memorable image. » — TAV 05 l.5

> « Gold Tier venues may adopt a plain but stately name, reassuring their clientele that they will be taken seriously and treated with dignified good grace. » — TAV 05 l.9

> « Taverns with quirky names tend to try to live up to their sense of personality through odd décor and regular entertainment. They are usually Silver Tier venues with a sense of fun but may turn out to be rather more serious places beyond the easy-going first impression. » — TAV 05 l.15

> « These taverns seek to appeal to members of a particular profession, species, minority group, or religious persuasion. They choose a name to imply what sort of people they welcome, and what sort of people might want to drink elsewhere. » — TAV 05 l.21

> « Astrological symbols are a common feature of tavern names, including the signs of the Zodiac, one or other of the moons, the sun, the planets, and the twin-tailed comet. » — TAV 05 l.27

> « If you are looking for a brief description of the tavern, roll 1d10 and refer to the table below. If the tavern is a Silver Tier location, add 5 to the roll. If it is a Gold Tier location, add 10 to the roll. » — TAV 07 l.5

| 1–3 | **Dreadful Dive.** Dank, cramped, and squalid. The floor is beaten mud covered in mouldy straw, the walls and fittings are filthy, the air mostly smoke, and where there are windows they are cracked and filthy. Puddles of ale, blood, or worse lie on the floor and the walls are full of rat holes. The furnishings are in terrible repair, besmirched and rotten. The venue is stiflingly hot and clammy in the summer, and ice cold in the winter. | TAV 07 l.9 |
|---|---|---|
| 4–5 | **Genteel Poverty.** Whilst this tavern is clearly poor, it is lovingly looked after. Reeds on the floor are freshly laid each Festag morning. The chamber pots and spitoons are cleaned every night, and possets of Tarrabeth are hung on the walls to dispel bad odours. A few cheap but tasteful religious icons and artworks adorn the walls. | TAV 07 l.10 |
| 6 | **Conspicuous Piety.** It is difficult to tell if this is a tavern or a shrine with religious icons over the walls. Tracts of scripture are left on the tables, the strictures of gods and sayings of their priests are enscribed into the timbers of the ceiling. In the Empire, most places of this sort appeal to Sigmarites, with hammers, comets, portraits of emperors past and present. Ulrican taverns may be decorated with axes, wolf pelts, and the heads of Orcs. Morrite venues place skulls in convenient alcoves and are decorated with bunches of raven feathers. | TAV 07 l.11 |
| 7 | **Military or Naval Theme.** The owners of this venue are keen to come off as patriotic or adventurous, and decorate the walls with military regalia and weaponry, or artefacts from sailing vessels and far off lands. The tavern has the feel of an antiques store with all the regalia and brick-a-brack on show, and it isn’t the most comfortable of venues, though among the trash are conversation pieces of geniune historical interest. | TAV 07 l.12 |
| 8 | **Conspicuously Eccentric.** This tavern appeals to those with a taste for novelty. The walls are sturdy, but lean as precariously as a Tilean tower. Artwork with a scholarly or humourous theme adorns the walls, depicting scenes from history or folklore. The furniture is a motley collection of mismatched pieces, much of which is second hand, and the walls of the venue are plastered in an eccentric paint scheme incorporating eye-catching patterns. | TAV 07 l.13 |
| 9–12 | **Professional Pub.** A typical tavern of the Old World. The ground floor is of stone and the bar is roomy, with pine furniture. The floors are wooden boards. Upper stories are half timber. Beer and wine is stored in a cool, mostly dry cellar. A few pieces of artwork or religious symbols decorate the walls. The mullion windows are protected from the weather by shutters. A roaring fire is lit in chilly weather, and candles or lanterns illuminate the rooms. | TAV 07 l.14 |
| 13 | **Conspicuously Eccentric.** As per result 8. | TAV 07 l.15 |
| 14 | **Military or Naval Theme.** As per result 7. | TAV 07 l.16 |
| 15 | **Hunting Theme.** The tavern gives the impression of being a rural hunting lodge, even if it is in an inappropriate location such as the middle of a city. The walls will be hung with antique crossbows and long rifles, nestled together with the trophy heads of various prized game animals, exotic beasts, and Orcs and Goblins. | TAV 07 l.17 |
| 16 | **Pretentious Palace.** Money does not always buy good taste. The tavern is rather overdone in its attempts to impress, with decor that might not be out of place in a Bretonnian castle, foppish merchant residence, or Dwarf treasury. Flagstones cover the floors, and most of the walls as well. Furnishings are outsized and garishly upholstered, and the rooms bedecked in extravagances such as tapestries, chandliers, and swathes of gold paint. | TAV 07 l.18 |
| 17 | **Pandering to a Patron.** Someone has invested a lot of time and money into this place, and they are keen to let everyone who visits know about it. Whilst the tavern is well appointed, clean, and welcoming, it is rather upfront in regard as to who its patron is. Their heraldry hangs from the walls as banners, shields, or tapestries, and may well be inscribed on tankards and beermats. Their portrait may be found on the walls of the bar, bedrooms, or even the privy. The patron will probably be a local aristocrat of note, but may be a guild or a coaching house. | TAV 07 l.19 |
| 18–20 | **Splendid Venue.** The tavern has had a lot of money spent on making it a truely sumptuous place. The floors are covered in finely pointed flagstones swept morning and night. The furniture is finely crafted from oak and hardwoods. The tankards are of fine pewter, embossed with the name and crest of the establishment. Windows are wrought from coloured patterned glass, and protected by shutters. Massive landscape paintings adorn the walls, depicting famous landmarks and scenes from history and legend. | TAV 07 l.20 |

> « As an option, the GM may decide to generate a quirk, something out of the ordinary. To work out a quirk, roll 2d10. If the tavern is a Silver Tier location, add 5 to the roll. If it is a Gold Tier location, add 10 to the roll. » — TAV 08 l.5

> « The GM should consider whether the quirk applies to the tavern — many of these quirks could have game-changing consequences, would not be suitable for isolated coaching inns, or may make the Characters' stay here a little too distracting — so they should be handled with care and used with discretion. » — TAV 08 l.7

| 2 | **Wealthy Customers Slumming It.** Roll 2d10 on the Customer Table and add 9 to the roll. If this results in a criminal or exotic customer, roll 2d10 on the respective table and add 9. | TAV 08 l.11 |
|---|---|---|
| 3 | **Revolutionary Forum.** A clandestine political rally is being held in the tavern. This is organised by a group such as the Brustellites of Altdorf, or the New Millennialists of Middenheim. The rally will be held in a private room and is initially quiet but grows rowdy as time passes. If the Characters investigate, they may be taken in as converts to the cause or be suspected of spying for the authorities. | TAV 08 l.12 |
| 4 | **Hedge School.** The tavern is host to several amateur scholars and tradesmen who are willing to spend evenings teaching skills and knowledge to the local community. This has a clear prosocial aspect and is generally to the benefit of participants. However, it may also indicate insularity, in that the local community wants to inculcate particular values in its members and avoid sharing wider knowledge and beliefs. | TAV 08 l.13 |
| 5 | **Destruction.** The tavern is recovering after recent riotous behaviour. Many of the tables and bar stools have been smashed and much of the stock has been stolen or ruined. The staff are worried that the landlord won’t be able to pay them. The landlord is worried that he will soon be out of business. | TAV 08 l.14 |
| 6 | **Dues to Pay.** A protection racket is putting the squeeze on the landlord, or he is behind on his taxes. Prices are inflated by up to 25% to ensure the gang boss, or the exciseman, gets his cut. | TAV 08 l.15 |
| 7 | **Surprisingly Good Fare.** The tavern may treat itself as one Tier higher for the purposes of determining what sort of food and drink is available. | TAV 08 l.16 |
| 8 | **Shifty Customers.** This tavern is a haven to the underworld. Roll three times on the Criminal Customer Table. | TAV 08 l.17 |
| 9 | **Shrine.** There is a shrine to one of the gods at the tavern. It may be a small vestibule built into an outside wall or a discrete room used by staff and travellers. The shrine is most likely dedicated to Sigmar, but may be to Ulric (in the north), Taal (in the wilds), Rhya (in the countryside), or Ranald (if the clientele includes thieves). Regular visitors to the tavern will tend to abide by the strictures associated with the god, even if they are not priests themselves. | TAV 08 l.18 |
| 10 | **Dicing or Card Game Tournament.** Tonight the tavern will be playing host to a regular gaming event. This will likely be Al-zahr or Scarlet Empress. There will be 2d10 extra customers present to take part in the games, and the usual stakes will be doubled. | TAV 08 l.19 |
| 11–12 | **Low on Stock.** Due to a missed delivery, or bad batch of brew, the Landlord is down to his last 2d10 pints of ale. He may be honest about the shortfall, or watering down the remaining drink in the hope that no one will notice. | TAV 08 l.20 |
| 13 | **Boycott.** The Characters may be surprised to find that they are the only people patronising the tavern. The landlord has done something to offend the locals, such as holding unpopular religious or political opinions. The tavern staff will be happy to wait on the Characters, but if the Characters stay at the tavern, they may find themselves judged guilty by association. | TAV 08 l.21 |
| 14 | **Provocateurs.** A group of three young men are trying to make life very hard for the staff of the tavern. They demand immediate service, then complain about it once it is offered. They talk loudly and charmlessly to other customers but take offence at the slightest insult. They sing loud and tuneless ditties. Their behaviour is extremely off-putting but stops short of any bannable offence. In fact, they have been paid by the proprietor of a rival tavern to make coming here a miserable experience. | TAV 08 l.22 |
| 15 | **Short-Staffed.** Several staff are currently ill or away without leave. The tavern counts as having a Skeleton Staff. | TAV 08 l.23 |
| 16 | **Secret Agent.** One of the customers is a spy. They may be employed by a local authority to keep an ear out for news of revolution or criminal activity, or by a foreign power to learn of interesting local developments. | TAV 08 l.24 |
| 17 | **Unusual Pet.** The tavern keeps an unusual aniumal as a mascot, such as Beaky the Pelican at the Pelican’s Perch in Marienburg. The owners and regulars will indulge this creature and put up with it upsetting drinks or stealing food, but stangers may find it an unwelcome annoyance. | TAV 08 l.25 |
| 18 | **Exotic Quirk.** Something uncanny, fantastical, or monstrous. Roll again on the Exotic Quirk Table. | TAV 08 l.26 |
| 19 | **No Food.** The landlord is waiting on supplies and desperately apologising to disappointed customers. | TAV 08 l.27 |
| 20–21 | **Poor Quality Food.** Whilst the food served here may usually be decent, or even fine, the landlord has saved money on some Poor Quality ingredients. Customers eating the food will notice it is spiced with more salt, pepper, and herbs than usual on an Easy (+40) Perception (Taste) Test. | TAV 08 l.28 |
| 21 | **Rats in the Walls.** The tavern is suffering from a serious rat infestation. They may spoil food and disturb the rest of sleepers by scampering about after dark. The landlord may be trying to keep the fact of the infestation a secret, but will be desperate to secure the services of a good Rat Catcher. | TAV 08 l.29 |
| 22 | **Superstitious Landlord.** The landlord has a pronounced superstition, maybe because of their Dooming (they may not abide the sound of a drum), a religious belief (they might not tolerate rudeness towards Dwarfs), or something picked up from life at sea (they may hate whistling unless there is no wind). They will take umbrage at any customer they regard as tempting fate, and will ban repeat offenders. | TAV 08 l.30 |
| 23 | **You’re Barred!** The landlord keeps a strict blacklist of banned customers and is quick to add to it in the case of rude or troublesome people. | TAV 08 l.31 |
| 24 | **Surprisingly Poor Fare.** The tavern may treat itself as one Tier lower for the purposes of determining what sort of food and drink is available. | TAV 08 l.32 |
| 25 | **Special Offers.** To drum up some extra custom and get the tavern’s name spread about, the landlord is offering some amazing cut-price deals. Drinks and fare are currently half their normal price. | TAV 08 l.33 |
| 26 | **Esoteric Club.** Once a week, a group with a specific and narrow field of interest meets at the tavern to discuss developments in their field. This may be the academic study of magical innovation, an obscure religious belief, an interest in the history of a foreign nation or monstrous species, the latest discoveries from Lustria, or a similar niche interest. Whilst not unpleasant, these folk will quickly become irritated by anyone who distracts them from their discussion. | TAV 08 l.34 |
| 27 | **Trapped Treasures.** The owner of the tavern has gone to great expense to ensure that the walls are hung with expensive artworks and silver decorations. Anticipating that a thief will one day help themselves to these prizes, he has secreted poisoned needles behind some of the mountings. A character taking a trapped piece from the wall must pass a Challenging (+0) Sleight of Hand Test or be stabbed by a needle, and must pass a Hard (–20) Endurance Test or gain 1 Poisoned Condition, plus a further 1 Poisoned Condition per –SL. | TAV 08 l.35 |
| 28 | **Alvatafl Tournament.** Tonight, the tavern will be playing host to a regular gaming event. This will likely be Alvatafl. There will be 2d10 extra customers present to take part in the games. Stakes begin at 3 GC per game. | TAV 08 l.36 |
| 29 | **Unsuitable Staff.** Whether a result of incompetence or poor morale, the staff seemed comically unsuited to their jobs. The cook fries lobster and boils venison, the servants swear like sailors, the doorman is craven and puny, and the proprietor seems permanently on the verge of a nervous breakdown. | TAV 08 l.37 |
| 30 | **Who Let Them In?** Rough folk who look most out of place. Roll 1d10 on the Customer Table. If this results in a criminal or exotic customer, roll 2d10 on the respective table. These folk may have a reasonable excuse for being here, or they may have simply wandered in whilst the doorman was dozing. | TAV 08 l.38 |

| 2 | **Ogre.** There is an Ogre at the tavern. He may be a guest, journeying the land in the hope of finding employment as a mercenary. If there is an important guest at the tavern, they may have employed the Ogre as a bodyguard. On occasion, a wealthy landlord may even keep an Ogre on as a Doorman, although this is a risky proposition as Ogres are not subtle in their understanding of the finer principles of enforcement, cost a fortune in fresh meat by way of payment, often abandon their posts without warning due to a fit of wanderlust, and may kill and eat another guest. | TAV 09 l.7 |
|---|---|---|
| 3 | **Elf Guests.** A group of two to four Elves. These will most likely be High Elf envoys on a trade mission or matter of political importance. Even if they are at a high class establishment, they will be dismayed at the crudeness and grime of a Human tavern, as well as the lack of sophistication to the fare and entertainment therein. They will be behave with an attitude of benign patronage, or extreme condescension, to any Humans they interact with. The Elves will be pleased to move on as soon as they can, probably to the relief of everyone else in the tavern. | TAV 09 l.8 |
| 4 | **Haunted.** One of the bedrooms is haunted by a Ghost. Mostly it is restful, but there is a 3% chance on any given night that it manifests and attacks a guest. These attacks last 1d10 Rounds, after which the Ghost becomes docile. | TAV 09 l.9 |
| 5 | **Unconventional Beliefs.** Landlord holds extreme religious views and only employs people who do not offend them. Most likely they are a strict Sigmarite with a prejudice against Ulricans but may be a strict Ulrican with a dislike of Sigmarites. They may hold sympathies with a fanatical or heretical sect, or even worship a proscribed deity. | TAV 09 l.10 |
| 6 | **Pit Fight.** The tavern may be the venue for a clandestine pit fight. If so, this will hidden in the bowels of the cellars, or in a suitably private outbuilding. The contestants may be Human, but could include captured Goblins, Giant Spiders, Beastmen, or other creatures. | TAV 09 l.11 |
| 7 | **Unlicensed Magic User.** One of the tavern’s customers is a Witch. Their abilities are left to the GM, but they should at least have the Channelling and Language (Magick) skills of 35+4d10, 4 Petty Spells, and 4 Spells from the Lore of Witchcraft. Challenging (+0) Gossip (see Quality of Gossip on page 18). | TAV 09 l.12 |
| 8 | **Hex.** One of the bedrooms carries the germ of a curse. Maybe there is an unquiet spirit here, or a previous occupant offended the Spites. Should anyone spend the night here, they must take a Challenging (+0) Cool Test. Those that fail suffer horrifying nightmares and lose all remaining Fortune points for the remainder of the session. | TAV 09 l.13 |
| 9 | **Altered Punter.** One of the customers or members of staff at the tavern harbours a mutation. Whilst they haven’t yet fallen to Chaos, they are on a path to corruption. | TAV 09 l.14 |
| 10 | **Giant Rats.** The cellar is infested with Giant Rats. Whilst they shy away from contact with Characters, they defend themselves if cornered and may transmit Ratte Fever. | TAV 09 l.15 |
| 11 | **Dwarf Guests.** A group of three to six Dwarfs. They may be labourers on a local building site (Brass Tier), Engineers planning a new project (Silver Tier), or Merchants looking to set up a new trade route (Gold Tier). For the most part, they will keep to themselves, but anyone who impresses them (usually through demonstrating the ability to pass four consecutive Consome Alcohol Tests) will be treated with gruff but sincere respect. | TAV 09 l.16 |
| 12 | **Plague Carrier.** One of the guests carries the Black Plague, Itching Pox, or similar contagious disease. Whilst this person may not currently be exhibiting symptoms, they could still pass the illness on to anyone they come into contact with. | TAV 09 l.17 |
| 13 | **Blue Mould.** A patch of Blue Mould is growing underneath one of the beds in the tavern. It will be triggered if the bed is shifted or rocked violently. If triggered, the mould releases a cloud of spores for 5 yards around the bed. The cloud lasts for 1d10 Rounds. Characters in the area must pass an Average (+20) Endurance Test or gain 1 Poisoned Condition, plus a further 1 Poisoned Condition per –SL. | TAV 09 l.18 |
| 14 | **Yellow Mould.** A patch of Yellow Mould is growing in a forgotten part of the cellars. Characters who enter the area can avoid triggering the mould on a Difficult (–10) Stealth Test. If triggered, the mould releases a cloud of spores for 5 yards to either side of the patch. The cloud lasts for 1d10 Rounds. Characters in the area must pass an Average (+20) Endurance Test or gain 1 Blinded condition, plus a further 1 Blinded condition per –SL. Also, all Characters receive 1 Wound for every Round spent in the cloud. | TAV 09 l.19 |
| 15 | **Giant Spider.** The attic is home to a Giant Spider. It crept in as a tiny juvenile but has grown on a steady diet of rats, birds, and beetles. It is now Size Small and getting hungrier. Should anyone come up, it will attack them. | TAV 09 l.20 |
| 16 | **Magic Artefact.** The tavern is home to a magical item of some sort. This may be a possession of a member of staff who understands its properties and guards it jealously, or it may lie neglected amongst a jumble of mundane tools and cutlery, or even used as a wall decoration. | TAV 09 l.21 |
| 17 | **Warpstone.** A shard of warpstone has been left on the grounds of the tavern by a previous visitor, either stashed by someone planning to return for it or left as a deliberate corrupting influence. | TAV 09 l.22 |
| 18 | **Cache of Dreamwine.** Among the bottles in the wine cellar is a crate of unmarked bottles, containing a thick, dark wine. This is Dreamwine, which can have catastrophic effects on regular drinkers. See Altdorf: Crown of the Empire or Winds of Magic for more details. | TAV 09 l.23 |
| 19 | **Snotlings.** A band of 1d10 Snotlings have infested a neglected corner of the cellars. They are terrified of the Humans that occasionally come here to leave or retrieve barrels of ale and have so far hidden successfully. At night, they creep out to steal food and shiny items from the kitchen and common room, and the smell of their ordure permeates the establishment. If they are confronted, they cannot be reasoned with and fight for their lives. | TAV 09 l.24 |
| 20 | **Vampire.** One of the guests at the tavern is secretly a Vampire. It may be travelling alone, or in the company of three Human servants. It may display a clue as to its nature, such as avoiding proximity to a religous symbol, being inactive during the hours of daylight, and refusing to eat food or drink wine. During the night, there is a 50% chance that the Vampire will attempt to drink the blood of another guest. It will attempt to prey upon a sleeping guest by making an Opposed Stealth/Percepetion Test. If this is passed, the Vampire drinks the sleeper’s blood, inflicting 1d10 Wounds in the process. The victim is not woken, but will feel weak in the morning, with bruised and broken skin at the site of the bite and a Fatigued Condition. If the victim wakes, they will suffer a Surprised Condition, and the Vampire will attempt to place them in a grapple. If the Vampire succeeds in grappling them in the initial Round of combat, it will bite them and drain blood as described before they can raise the alarm. The Vampire will then attempt to escape or disable its victim through the use of magic. If the Vampire is confident that it can get away with its blood drinking, it will not necessarily kill its victim, but will have no qualms about doing so if it feels it is likely to meet stiff resistance. If things start to go against the Vampire, it will attempt to flee, and any Human servants accompanying the Vampire will fight to the death in order to protect the creature and ensure its escape. | TAV 09 l.25 |

> « In order to generate a random inn you must first decide what tier of venue it is. Then roll to determine the inn's vital statistics, which will give you a notion of the size and competence of the staff, the available fare, and what rooms are available. » — TAV 10 l.5

> « **Key to Drinks:** A (Ale), DA (Dwarf Ale), SB (Small Beer), SA (Strong Ale), ES (Excellent Spirits), FW (Fine Wine), LW (Legendary Wine), RS (Rough Spirits), S (Spirits), W (Wine). » — TAV 10 l.7

> « **Key to Board:** CR (Common Room), FR (Fine Room), L (Large Room), R (Room) » — TAV 10 l.9

| d10 | Staff | Drinks | Fare | Board | TAV 10 l.13 |
|---|---|---|---|---|---|
| 1 | Landlord | Small Beer (Poor) | None | None | TAV 10 l.15 |
| 2 | Landlord | Small Beer | None | None | TAV 10 l.16 |
| 3 | Skeleton Staff | Ale (Poor) | Snacks (Poor) | None | TAV 10 l.17 |
| 4 | Skeleton Staff | Ale | Snacks | None | TAV 10 l.18 |
| 5 | Skeleton Staff | Ale | Snacks and roll again | CR (12) (Poor) | TAV 10 l.19 |
| 6 | Adequate Staff | Small Beer, Ale | Stew (Poor) | CR (12) | TAV 10 l.20 |
| 7 | Adequate Staff | Ale, Strong Ale | Stew | CR (18) (Poor) | TAV 10 l.21 |
| 8 | Adequate Staff | A, SA, RS | Stew and roll again | CR (18) | TAV 10 l.22 |
| 9 | Adequate Staff | A, RS, W | Simple Meal (Poor) | CR (12), R (2) (Poor) | TAV 10 l.23 |
| 10 | Adequate Staff | A, SA, RS, W | Simple Meal | CR (12), R (2) | TAV 10 l.24 |

| d10 | Staff | Drinks | Fare | Board | TAV 10 l.28 |
|---|---|---|---|---|---|
| 1 | Skeleton Staff | Ale | Snacks | None | TAV 10 l.30 |
| 2 | Adequate Staff | Ale | Stew | CR (12) | TAV 10 l.31 |
| 3 | Adequate Staff | Ale, Strong Ale | Simple Meal (Poor) | CR (18) | TAV 10 l.32 |
| 4 | Adequate Staff | Ale, Strong Ale | Simple Meal and roll again | CR (12), R (2) | TAV 10 l.33 |
| 5 | Adequate Staff | A, SA, RS | Simple Meal | CR (12), R (6) | TAV 10 l.34 |
| 6 | Adequate Staff | A, SA, W | Meal (Poor) | CR (12), R (2), L (2) | TAV 10 l.35 |
| 7 | Adequate Staff | A, DA, SA, RS, W | Meal | CR (12), R (6), L (4) | TAV 10 l.36 |
| 8 | Quality Staff | A, SA, S, W | Meal and roll again | R (6), L (2) | TAV 10 l.37 |
| 9 | Quality Staff | A, SA, S, W | Menu | R (8), L (4) | TAV 10 l.38 |
| 10 | Quality Staff | A, DA, SA, S, W, FW | Menu | R (8), L (4), FR (2) | TAV 10 l.39 |

| d10 | Staff | Drinks | Fare | Board | TAV 10 l.43 |
|---|---|---|---|---|---|
| 1 | Adequate Staff | A, SA, S, W | Snacks | None | TAV 10 l.45 |
| 2 | Adequate Staff | A, SA, S, W, FW | Meal | None | TAV 10 l.46 |
| 3 | Adequate Staff | A, SA, S, W, FW | Menu | R (6), L (2) | TAV 10 l.47 |
| 4 | Adequate Staff | A, DA, SA, S, W, FW | Menu | R (8), L (4) | TAV 10 l.48 |
| 5 | Adequate Staff | A, SA, S, FW, ES | Menu | R (8), L (4), FR (2) | TAV 10 l.49 |
| 6 | Quality Staff | A, DA, SA, S, FW, ES | Fine Menu | FR (6) | TAV 10 l.50 |
| 7 | Quality Staff | A, SA, S, FW, LW | Fine Menu | FR (6) | TAV 10 l.51 |
| 8 | Quality Staff | A, SA, S, FW, ES, LW | Fine Menu | FR (6) | TAV 10 l.52 |
| 9 | Excellent Staff | A, SA, S, FW, ES, LW | Lavish Menu | FR (12) | TAV 10 l.53 |
| 10 | Excellent Staff | A, DA, S, FW, ES, LW | Lavish Menu | FR (12) | TAV 10 l.54 |

> « **Landlord** – The poor landlord is the only member of staff. The tavern is likely to be his own residence, with a spare room converted to a tap room. The place may not even have a licence and if so, its existence is a secret amongst locals. If this is the case, strangers may not be welcome. Such places are not likely to offer board beyond a common room, or food other than snacks. » — TAV 11 l.5

> « **Skeleton Staff** – The staff consists of a Poor Landlord and just enough Menials to manage the bar and keep the rooms. If food is available at the inn, the lack of a Chef means that it will be of poor quality even if it would normally be normal or fine quality. » — TAV 11 l.7

> « **Adequate Staff** – The staff consists of a Landlord, enough Servants to manage the bar and clean the venue, a Doorman, and a Chef if the venue serves food. » — TAV 11 l.9

> « **Quality Staff** – The staff consists of a Quality Landlord, enough Servants to manage the bar and clean the venue, at least one Quality Doorman, and at least one Quality Chef if the venue serves food. » — TAV 11 l.11

> « **Excellent Staff** – The staff consists of an Excellent Landlord, more than enough Servants to manage the bar and clean the venue, at least one Excellent Doorman, and several Excellent Chefs if the venue serves food. The inn's staff may also include a Groundsman, Entertainers, Stevedores, Coachmen, and a full-time Rat Catcher. » — TAV 11 l.13

> « If the venue is a coaching inn and has anything other than a Skeleton Staff the staff will also include ostlers to care for horses and clean the stables. » — TAV 11 l.15

> « Seeing as it may cause complications to the running of a venue, and that large staffs may lead to the generation of many NPCs, the result of Adequate Staff may be treated as the default result for a typical tavern of any given Tier. » — TAV 11 l.19

---

## Auberges et tavernes : la carte, les lits et les prix — TAV 16 à 18

**Source :** TAV 16 l.15-17, TAV 16 l.25, TAV 16 l.31, TAV 16 l.37, TAV 16 l.41, TAV 16 l.47, TAV 16 l.53, TAV 16 l.57-61, TAV 16 l.69-71, TAV 16 l.77, TAV 16 l.81, TAV 16 l.89, TAV 16 l.95-99, TAV 16 l.105, TAV 16 l.113, TAV 16 l.123, TAV 16 l.127-129, TAV 16 l.133, TAV 16 l.139, TAV 17 l.7-11, TAV 18 l.5, TAV 18 l.9, TAV 18 l.13-15, TAV 18 l.19-21, TAV 18 l.25-27, TAV 18 l.31, TAV 18 l.35

### Règle

#### Boire, manger, dormir › À boire

Un Test de Résistance à l'alcool à chaque verre : (TAV 16 l.17)

| Boisson | Prix | Test |
|---|---|---|
| Petite bière | Pinte, 2 sous | Facile (+40) |
| Bière, cidre, hydromel | Pinte, 3 sous | Accessible (+20) |
| Bière forte | Pinte, 5 sous | Intermédiaire (+0) |
| Bière naine | Pinte, 9 sous | Trois Accessibles (+20) |
| Tord-boyaux | Dose, 2 sous. Bouteille, 1 pistole | Accessible (+20) |
| Eau-de-vie | Dose, 4 sous. Bouteille, 2 pistoles | Accessible (+20) |
| Excellente eau-de-vie | Dose, 8 sous. Bouteille, 4 pistoles | Accessible (+20) |
| Vin | Verre, 4 sous. Bouteille, 1 pistole 4 sous | Accessible (+20) |
| Bon vin | Verre, 8 sous. Bouteille, 2 pistoles 8 sous | Accessible (+20) |
| Vin légendaire | Verre, 4 pistoles au moins. Bouteille, 18 | Accessible (+20) |

(TAV 16 l.15-17, TAV 16 l.23-25, TAV 16 l.31, TAV 16 l.37, TAV 16 l.41, TAV 16 l.47, TAV 16 l.53, TAV 16 l.59-61, TAV 16 l.69-71, TAV 16 l.77)

Une bouteille d'alcool fait 8 doses, une bouteille de vin 5 verres. (TAV 16 l.31, TAV 16 l.37)

#### Boire, manger, dormir › À manger

| Plat | Prix |
|---|---|
| En-cas | 2 sous |
| Ragoût ou soupe | 4 sous |
| Plat simple | 10 sous |
| Repas | 1 pistole |
| Belle carte, repas de qualité | Le double |
| Grande carte | Le triple |

(TAV 16 l.95, TAV 16 l.105, TAV 16 l.113, TAV 16 l.123, TAV 16 l.133, TAV 16 l.139)

- **Une carte** propose ragoûts, plats simples et repas aux prix normaux. (TAV 16 l.127-129)
- **Vivre d'en-cas** : autant de jours que ton Bonus d'Endurance, puis des Tests contre la faim. Le ragoût, lui, nourrit. (TAV 16 l.89, TAV 16 l.99)

#### Boire, manger, dormir › Dormir

| Lit | Prix par nuit |
|---|---|
| Dortoir | 10 sous par personne |
| Chambre, 2 lits ou un lit double | 10 pistoles |
| Grande chambre, 2 lits de plus | 14 pistoles |
| Belle chambre, meublée, avec une clé | 1 CO |

(TAV 18 l.13-15, TAV 18 l.19-21, TAV 18 l.25-27, TAV 18 l.31)

#### Boire, manger, dormir › Mauvaise qualité

**Moitié prix, mais un risque.** Le MJ lance 1d10 en secret pour chacun. Sur 1, Test contre une maladie : (TAV 17 l.9, TAV 17 l.11, TAV 18 l.35)

- **Mauvais plat, mauvaise boisson** : la *Courante Galopante*. Un Test de Perception ou de Métier (Brasseur ou Cuisinier) Facile (+40) s'en rend compte. (TAV 17 l.9, TAV 17 l.11)
- **Mauvais lit** : la *Vérole Urticante*. (TAV 18 l.35)

### Preuves

> « **Fair Price:** 3d for a pint. » — TAV 16 l.15

> « **Average (+20) Consume Alcohol** Test per pint. » — TAV 16 l.17

> « Three **Average (+20) Consume Alcohol** Tests per pint. » — TAV 16 l.25

> « ***Examples:*** *Albion Uisce, Alte Geheerentode Rum, Echte Brandenburger (the Emperor's favourite brandy)* **Fair Price:** 8d per shot, 4/- for a pint bottle (8 shots). **Average (+20) Consume Alcohol** Test per shot. » — TAV 16 l.31

> « ***Examples:*** *Gewürzstraminek Dessert Wine, Grenzstadter Deep Wine, Pritzstock Riesling, Whistler's Finest Rose Wine* **Fair Price:** 8d per glass, 2/8 per bottle (5 glasses). **Average (+20) Consume Alcohol** Test per glass. » — TAV 16 l.37

> « The best wines come from Bretonnia and Tilea, and which nation produces the superior wine is cause for ineluctable debate between connoisseurs. Few wines in the Empire can compare, though a batch from a famous year may achieve renown. ***Examples:*** *Annaliese, Bilbali Vino Tinto, Gewürzstraminek 08, Manann's Own, Morceaux Vin Sec, Ravolan Frizzante* **Fair Price:** Prices can reach extortionate costs and start at no less than 4/- per glass, 18/- per bottle (5 glasses). **Average (+20) Consume Alcohol** Test per glass. » — TAV 16 l.41

> « ***Examples:*** *Dwarf Gragrint, Kislevite Samogon, Orc Bitters* **Fair Price:** 2d per shot, 1/- for a pint bottle (8 shots). **Average (+20) Consume Alcohol** Test per shot. » — TAV 16 l.47

> « ***Examples:*** *Egling Geist, Eilhart Obstler, Oberwil Infusion* **Fair Price:** 4d per shot, 2/- for a pint bottle (8 shots). **Average (+20) Consume Alcohol** Test per shot. » — TAV 16 l.53

> « Watered-down ale is often sold openly in cheap taverns. It may be weak and tasteless, but it is still safer than drinking water. » — TAV 16 l.57

> « **Fair Price:** 2d for a pint. » — TAV 16 l.59

> « **Easy (+40) Consume Alcohol** Test per pint. » — TAV 16 l.61

> « **Fair Price:** 5d for a pint. » — TAV 16 l.69

> « **Challenging (+0) Consume Alcohol** Test per pint. » — TAV 16 l.71

> « ***Examples:*** *Aulenbacher, Gewürzstraminek Hock, Heisenberg Rotwein, Loningbruck Ruby, Wurtbader Weißwein* **Fair Price:** 4d per glass, 1/4 per bottle (5 glasses). **Average (+20) Consume Alcohol** Test per glass. » — TAV 16 l.77

> « Most taverns offer some sort of food to their customers. Tavern meals tend to be hearty but simple and sold at slightly inflated prices. Gold Tier venues make more of an effort and may be compared to restaurants in terms of their quality. Unscrupulous landlords are not concerned about using stale ingredients and unhygienic cooking practices. » — TAV 16 l.81

> « Snacks may stave off hunger but are hardly nourishing. A visitor to a tavern who tries to live off snacks could do so for a number of days equal to their Toughness Bonus but have to test for Starvation if they persist beyond this time without proper food. » — TAV 16 l.89

Fair Price: 2d : `TAV 16 l.95`.

> « Stews and soups are often served at taverns together with hunks of stale bread. They are easy to make and nutritious enough that a Character may subsist on stew and never have to worry about Starvation. » — TAV 16 l.99

Fair Price: 4d : `TAV 16 l.105`.

> « *Bread, chunks of boiled Fleeceback with mashed Turnips, stewed tail of Stolz Fathead with Root Vegetables* **Fair Price:** 10d » — TAV 16 l.113

Fair Price: 1/- : `TAV 16 l.123`.

> « A menu consists of a variety of food, enabling patrons to buy » — TAV 16 l.127

> « either stews, simple meals, or meals at normal prices. » — TAV 16 l.129

> « Prepared by a trained cook, a fine menu consists of fine quality meals at double the normal price. Not only will the food be expertly prepared, but it will be served with side dishes and a sweet dessert. Fine quality snacks and stews will also be available. » — TAV 16 l.133

> « A lavish menu consists of dishes prepared from the finest ingredients and cooked by some of the best chefs in the Empire. This food is excellent but costs three times the usual price. Fine quality snacks and stews will also be available, though the proprietors may expect them to be consumed as part of a meal and may regard a guest who lives on such food as tight-fisted and déclassé. » — TAV 16 l.139

> « Poor meals tend to be the same sort of food as regular meals but may be noticeably stale, made with fewer ingredients, or served undercooked or burned. Bacteria and mould can propagate in such food and make people ill. Poor quality drinks do not tend to harbour infection due to their alcoholic content but may still cause illness due to poisonous chemicals or a nauseating taste. » — TAV 17 l.7

> « A Character may notice that food or drink is of poor quality if they pass an **Easy (+40) Perception (Smell), Perception (Taste), Trade (Brewer),** or **Trade (Cook)** Test. Poor meals cost half the price of a regular meal, but anyone consuming them runs a risk of illness. » — TAV 17 l.9

> « The GM should make a Secret Test, rolling a 1d10 for each Character who consumes poor quality food or drink. On a roll of 1, that Character risks becoming ill and must test for contraction of the Galloping Trots (see **WFRP**, page 187). » — TAV 17 l.11

> « All coaching inns provide rooms for guests, and many taverns in towns and cities also provide facilities for overnight stays. » — TAV 18 l.5

> « Coaching inns usually count as Silver Tier venues, but they always have board available. Add 3 to the roll for board when dealing with a coaching inn. » — TAV 18 l.9

> « Often known as a bunk room, a common room contains several simple single beds. Sleepers share the room with strangers and there is no hope of privacy. In poorer venues, the only toilet facility may be a shared bucket, but landlords who are wary of letting the room get too noisome may arrange for the bucket to be placed in a closet or small adjoining room. The number in brackets indicates the number of beds in the room. » — TAV 18 l.13

> « A small room with 2 single beds or a double bed. A ceramic container is provided for night soil. In many taverns, the purchaser of the room may be provided with a key, though poor-quality rooms lack such basic security. The number in brackets indicates the number of rooms in the inn. » — TAV 18 l.19

> « As a room, but larger and with an additional 2 single beds or double bed. The number in brackets indicates the number of large rooms in the inn. » — TAV 18 l.25

> « **Fair Price:** 14/- per night per room. » — TAV 18 l.27

> « A spacious room with 2 single beds or a double bed. A porcelain commode is provided as a toilet. The room will also contain features such as a mirror, a dresser, wardrobe, warm bedpan, vases of flowers, and attractive figurines or paintings. Any guests staying in room will be provided with a key. The number in brackets indicates the number of fine rooms in the inn. **Fair Price:** 1 GC per night per room. » — TAV 18 l.31

> « Some rougher taverns have slovenly sleeping areas, with damp sheets, rancid bedding, and biting parasitic bugs. Poor rooms cost half the price of a regular room. The GM should make a Secret Test, rolling a 1d10 for each Character who spends a night in the room. On a roll of 1 that Character risks becoming ill and must test for contraction of the Itching Pox (see **WFRP**, page 187). » — TAV 18 l.35

---

## Auberges et tavernes : les clients, les jeux et le spectacle — TAV 19 à 25

**Source :** TAV 19 l.9, TAV 19 l.13, TAV 19 l.17, TAV 19 l.21, TAV 20 l.5-9, TAV 20 l.13-24, TAV 20 l.28-39, TAV 20 l.43-54, TAV 21 l.5, TAV 21 l.9-36, TAV 22 l.5, TAV 22 l.9-20, TAV 23 l.5, TAV 23 l.9-23, TAV 24 l.5-7, TAV 24 l.13, TAV 24 l.17, TAV 25 l.5-7, TAV 25 l.15, TAV 25 l.23

### Règle

#### La salle › Les places

**Lance 1d10 par colonne**, ici, pour les jeux et pour le spectacle. Un banc se partage avec des inconnus. Une table a quatre places, six en se serrant. (TAV 20 l.13, TAV 19 l.13, TAV 19 l.17)

| 1d10 | Bronze | Argent | Or |
|---|---|---|---|
| 1 | 1d10 tabourets | 6 tabourets, 4 tables | 8 tables |
| 2 | 1d10 tabourets | 6 tabourets, 6 tables | 8 tables |
| 3 | 1d10 tabourets, et relance | 6 tabourets, 8 tables | 10 tables |
| 4 | 2 bancs | 8 tables | 10 tables |
| 5 | 2 bancs, et relance | 10 tables | 12 tables |
| 6 | 2 tables | 12 tables | 12 tables |
| 7 | 2 tables, et relance | 6 tables, 2 alcôves | 8 tables, 4 alcôves |
| 8 | 4 tables | 8 tables, 4 alcôves | 8 tables, 4 alcôves |
| 9 | 4 tables, 1 alcôve | 10 tables, 2 alcôves | 12 tables, 6 alcôves |
| 10 | 4 tables, 2 alcôves | 10 tables, 4 alcôves | 12 tables, 6 alcôves |

(TAV 20 l.13-24, TAV 20 l.28-39, TAV 20 l.43-54)

**Une alcôve** cache : −1 DR aux Tests d'Escamotage et de Perception contre ceux qui y sont. (TAV 19 l.21)

#### La salle › Les jeux

| 1d10 | Bronze | Argent | Or |
|---|---|---|---|
| 1 | Aucun | Aucun | Mal vus |
| 2 | La Bête parmi les Tailleurs | Pierres | Mal vus |
| 3 | Pierres | Moulins | Aucun |
| 4 | Moulins | Impératrice écarlate | Moulins |
| 5 | Impératrice écarlate | Cerevis | Impératrice écarlate |
| 6 | Impératrice écarlate | Al-zahr | Cerevis |
| 7 | Al-zahr | Dominos | Boules |
| 8 | Dominos | Fléchettes | Alvatafl |
| 9 | Fléchettes | Alvatafl | Alvatafl |
| 10 | Alvatafl | Boules | Alvatafl |

(TAV 20 l.13-24, TAV 20 l.28-39, TAV 20 l.43-54)

- **La mise** : 3 sous en Bronze, 2 pistoles en Argent, 1 CO en Or. Pour une autre mise, un Test de Charme ou de Marchandage. (TAV 24 l.7)
- **Trouver un adversaire** : un Test de Charme, avec la difficulté du Ragot de ce client. (TAV 24 l.5)
- **Là où c'est mal vu**, le personnel fait un Test de Perception tous les 10 Rounds, puis te demande d'arrêter ou de sortir. (TAV 24 l.13)

#### La salle › Un jeu en quelques Tests

| Jeu | Le Test | Qui gagne |
|---|---|---|
| Al-zahr | Aucun. Le premier choisit un nombre de 7 à 15, puis chacun lance 2 dés | Le premier à faire ce nombre, ou 20 |
| Alvatafl | Intelligence ou Savoir (Guerre) (+0), à chaque tour | 10 DR en tout, ou un Critique |
| Bras de fer | Force (+0), opposé et étendu | 10 DR |
| Bête parmi les Tailleurs | 3 fois CT (+20) | Tes DR sont les quilles tombées, sur 16 |
| Boules | 3 fois CT ou Projectiles (Lancer) (+0) | Le plus de DR |
| Dominos | Pari (+20), opposé | Le plus de DR |
| Fléchettes | 3 fois CT ou Projectiles (Lancer) (+0) par Round | 501 points : un Test réussi vaut le nombre du dé |
| Impératrice écarlate | Pari (+20) | Le plus de DR. À égalité, remise ou abandon |
| Moulins | Intelligence (+40), opposé et étendu, à deux | 9 DR |
| Pierres | Intelligence (+20), opposé et étendu, de deux à quatre | 10 DR |

(TAV 24 l.21, TAV 24 l.25, TAV 24 l.29, TAV 24 l.33, TAV 24 l.37, TAV 24 l.45, TAV 24 l.49, TAV 24 l.53, TAV 24 l.57, TAV 24 l.61)

**Cerevis**, le jeu à boire : à chaque tour, un seul dé pour Pari et Initiative (+20). (TAV 24 l.41)

- **Le plus bas en Pari** prend un hibou. (TAV 24 l.41)
- **Le plus bas en Initiative** a oublié les mots du jeu, et boit une pinte. (TAV 24 l.41)
- **Une pinte** efface aussi un hibou. À la fin, le moins de hiboux gagne. (TAV 24 l.41)

#### La salle › Le spectacle

| 1d10 | Bronze | Argent | Or |
|---|---|---|---|
| 1 | Aucun | Aucun | Aucun |
| 2 | Aucun | Combats de coqs | Aucun |
| 3 | Combats de rats | Comiques | Aucun |
| 4 | Combats de coqs | Conteur | Aucun |
| 5 | Combats d'ours | Musique, mauvaise | Grands artistes |
| 6 | Comiques, mauvais | Musique | Grands artistes |
| 7 | Comiques | Bonne musique | Grands artistes |
| 8 | Conteur | Troupe d'amateurs | Grands artistes |
| 9 | Musique, mauvaise | Troupe d'amateurs | Un carnaval |
| 10 | Musique | Grands artistes | Un carnaval |

(TAV 20 l.13-24, TAV 20 l.28-39, TAV 20 l.43-54)

**Tous les soirs** en Argent et en Or. En Bronze, souvent le soir de Festag. (TAV 25 l.7)

#### La salle › Parler aux clients

**Test de Ragot**, à la difficulté du client. Réussi, il donne quelque chose d'utile : un indice, une nouvelle, une adresse. Raté, un silence, ou une histoire sans fin. (TAV 20 l.5, TAV 20 l.7, TAV 20 l.9)

#### La salle › Les clients

**Lance 2d10**, 5 de plus pour l'Argent, 10 de plus pour l'Or. Le MJ choisit s'il y a foule : d'un quart des places à toutes. (TAV 21 l.5)

| 2d10 | Clients | Ragot |
|---|---|---|
| 2 | Une famille pauvre et inquiète | −20 |
| 3 | Trois vieux musiciens | +20 |
| 4 | Quatre révoltés, qui parlent politique | +40 si tu approuves, sinon −20 |
| 5 | Quatre anciens grincheux | −30 |
| 6 | Trois jeunes ouvriers, bruyants | +40 |
| 7 | Quatre petits joueurs, Pari à 25 + 3d10. 20 % de chances d'un tricheur | +20 |
| 8 ou 14 | Un client criminel | Voir plus bas |
| 9 ou 13 | Un client étrange | Voir plus bas |
| 10 | Deux joueurs d'Alvatafl, pendant 2d10 minutes encore | +40 après, −30 pendant |
| 11–12 | Quatre habitués | +20 |
| 15 | Un homme seul qui noie son chagrin | −20 |
| 16 | Trois muletiers. L'écurie est pleine | +20 |
| 17 | Six comédiens en voyage | +20 |
| 18 | Deux jeunes ivrognes | −20 |
| 19 | Deux artisans qui parlent métier | Refusent |
| 20 | Quatre bourgeois contents de l'ordre | +40 si tu approuves, sinon −20 |
| 21 | Un couple d'amoureux | −30 |
| 22 | Trois érudits, qui se disputent | +20 |
| 23 | Les domestiques d'une maison noble | +20, mais rien sur leurs maîtres |
| 24 | Quatre religieux | +0 |
| 25 | Un marchand et trois employés | +20 |
| 26 | Un ménestrel de talent | +20 |
| 27 | Quatre vrais joueurs, à 10 pistoles, Pari à 30 + 4d10. 20 % de chances d'un tricheur | +20 |
| 28 | Des officiers élégants | −20 |
| 29 | Quatre jeunes nobles | −10 |
| 30 | Un grand personnage et sa suite | −20 |

(TAV 21 l.9-36)

#### La salle › Un client criminel

**Lance 1d10**, 5 de plus pour l'Argent, 10 de plus pour l'Or. (TAV 22 l.5)

| 1d10 | Client | Ragot |
|---|---|---|
| 1 | Un vendeur de drogue ou de renseignements | Refuse, mais vend |
| 2–3 | Des bandits de grand chemin ou des naufrageurs, qui jaugent vos bourses | −30 |
| 4–5 | Un braconnier. Gibier à 6 sous, à marchander | +20 |
| 6 | Un receleur aux abois : 10 CO de bijoux pour 4 CO | −20 |
| 7 | Trois ivrognes qui cherchent la bagarre | −30 |
| 8 | Trois hommes d'un gang, que tous respectent | −20 |
| 9–13 | Un coupe-bourse, Discrétion (Urbaine) et Escamotage à 25 + 4d10 | −20 s'il est seul |
| 14 | Un chef de gang et sa garde. Il est rancunier | −10 |
| 15–16 | L'espion d'un bandit de grand chemin, qui note vos richesses et votre route | |
| 17–18 | Trois bravaches, dont un duelliste. Corps à corps (Escrime) à 35 + 4d10 | −10 |
| 19 | Un voleur béni de Ranald, avec Bénédictions et Miracles, à 35 + 4d10 | −20 s'il est seul |
| 20 | Un escroc qui vend une fausse eau-de-vie de luxe | +20 |

(TAV 22 l.9-20)

**Les bijoux du receleur sont recherchés.** Quand on les porte ou les met en gage, le MJ fait un Test de Perception secret à 25 + 2d10. Réussi, quelqu'un les reconnaît. (TAV 22 l.12)

#### La salle › Un client étrange

**Lance 1d10**, 5 de plus pour l'Argent, 10 de plus pour l'Or. (TAV 23 l.5)

| 1d10 | Client | Ragot |
|---|---|---|
| 1–2 | Quatre étrangers venus de loin | −10 |
| 3 | Un amateur de complots | +60 |
| 4 | Trois colporteurs strigany | −20 |
| 5 | Un vieux marchand de bonbons. Vexé si tu n'achètes rien | +40 |
| 6 | Deux bouchers, 2 sous la tranche | +0 |
| 7–8 | Quatre gardes en repos | +40 ou −20, selon les autres clients |
| 9 | Une marchande de vin halfling, qui offre un verre. Un seul, ou le patron se fâche | +40 |
| 10 | Deux sœurs de Shallya contre la boisson | −20 |
| 11 | Un médecin, Guérison à 30 + 3d10, *Chirurgie* | +20 |
| 12–13 | Un prêtre de Sigmar, Prière à 35 + 4d10 | +20 |
| 14–15 | Un sorcier des collèges, à 35 + 4d10, parfois avec son familier | +0 |
| 16 | Un artiste ou un savant célèbre | +0 |
| 17 | Quatre avocats, en pleine affaire | −30 |
| 18–19 | Un noble à la chasse, douze amis et des chiens | −20 |
| 20 | Une grande maison en voyage, qui prend toutes les chambres | −30 |

(TAV 23 l.9-23)

### Preuves

> « Propped up against the bar, stools are beloved of the tavern's regular customers who know the landlord and bar staff on first-name terms. » — TAV 19 l.9

> « Benches are long trestle tables with a wooden pew to either side. It is generally considered that patrons of a bar will share a bench, even if they are strangers, so Characters occupying a bench may find it difficult to get much privacy. » — TAV 19 l.13

> « A small round table that can comfortably seat four guests but could accommodate six at a squeeze. It is generally considered polite not to sit at a table if there is someone already sat there. » — TAV 19 l.17

> « A private area of the tavern in which a single table is separated from the surrounding bar by curtains or screens. It is considered impolite to disturb other guests who have occupied a booth, and Characters who occupy one can be assured of reasonable privacy. Sleight of Hand or Perception Tests made against those occupying a booth suffer from –1 SL. » — TAV 19 l.21

> « Taverns are places people come to meet and exchange news and stories. The modifiers given in the tables below give suggestions for how hard or easy it is to engage in gossip with the customers in question. It is left up to the GM to decide what information can be related as the result of a successful Gossip Test. Published adventures often give a list containing a mix of interesting foreshadowing, misleading red herrings, and useful clues. » — TAV 20 l.5

> « The GM should consider that a successful Test ought to relay something potentially useful, either a clue to the ongoing adventure, helpful information about trading (see the Death on the Reik Companion for information about trading rumours), advice on career advancement such as where to find a suitable trapping or tutor, or even just information about the tavern itself or the other guests. » — TAV 20 l.7

> « A failed Test may indicate that the Characters are met with stony silence or could be an excuse to suggest that they are trapped into listening to a long, boring anecdote, or cajoled into supporting a lurid conspiracy theory or extreme political or religious belief. » — TAV 20 l.9

| d10 | Capacity | Games | Entertainment | TAV 20 l.13 |
|---|---|---|---|---|
| 1 | 1d10 Stools | None | None | TAV 20 l.15 |
| 2 | 1d10 Stools | Beast Among the Tailors | None | TAV 20 l.16 |
| 3 | 1d10 Stools and roll again | Stones | Rat baits | TAV 20 l.17 |
| 4 | 2 Benches | Mühlen | Cock fights | TAV 20 l.18 |
| 5 | 2 Benches and roll again | Scarlet Empress | Bear baits | TAV 20 l.19 |
| 6 | 2 Tables | Scarlet Empress | Comic skits (poor) | TAV 20 l.20 |
| 7 | 2 Tables and roll again | Al-zahr | Comic skits | TAV 20 l.21 |
| 8 | 4 Tables | Dominos | Storytelling | TAV 20 l.22 |
| 9 | 4 Tables, 1 Booth | Darts | Folk music sessions (poor) | TAV 20 l.23 |
| 10 | 4 Tables, 2 Booths | Alvatafl | Folk music sessions | TAV 20 l.24 |

| d10 | Capacity | Games | Entertainment | TAV 20 l.28 |
|---|---|---|---|---|
| 1 | 6 Stools, 4 Tables | None | None | TAV 20 l.30 |
| 2 | 6 Stools, 6 Tables | Stones | Cock Fights | TAV 20 l.31 |
| 3 | 6 Stools, 8 Tables | Mühlen | Comic skits | TAV 20 l.32 |
| 4 | 8 Tables | Scarlet Empress | Storytelling | TAV 20 l.33 |
| 5 | 10 Tables | Cerevis | Folk music sessions (poor) | TAV 20 l.34 |
| 6 | 12 Tables | Al-zahr | Folk music sessions | TAV 20 l.35 |
| 7 | 6 Tables, 2 Booths | Dominos | Folk music sessions (quality) | TAV 20 l.36 |
| 8 | 8 Tables, 4 Booths | Darts | Mummers | TAV 20 l.37 |
| 9 | 10 Tables, 2 Booths | Alvatafl | Mummers | TAV 20 l.38 |
| 10 | 10 Tables, 4 Booths | Bowls | Class act (music or drama) | TAV 20 l.39 |

| d10 | Capacity | Games | Entertainment | TAV 20 l.43 |
|---|---|---|---|---|
| 1 | 8 Tables | Discouraged | None | TAV 20 l.45 |
| 2 | 8 Tables | Discouraged | None | TAV 20 l.46 |
| 3 | 10 Tables | None | None | TAV 20 l.47 |
| 4 | 10 Tables | Mühlen | None | TAV 20 l.48 |
| 5 | 12 Tables | Scarlet Empress | Class act (music or drama) | TAV 20 l.49 |
| 6 | 12 Tables | Cerevis | Class act (music or drama) | TAV 20 l.50 |
| 7 | 8 Tables, 4 Booths | Bowls | Class act (music or drama) | TAV 20 l.51 |
| 8 | 8 Tables, 4 Booths | Alvatafl | Class act (music or drama) | TAV 20 l.52 |
| 9 | 12 Tables, 6 Booths | Alvatafl | Class act (carnival) | TAV 20 l.53 |
| 10 | 12 Tables, 6 Booths | Alvatafl | Class act (carnival) | TAV 20 l.54 |

> « To work out who is currently patronising the tavern, roll 2d10. If the tavern is a Silver Tier location, add 5 to the roll. If it is a Gold Tier location, add 10 to the roll. Customers are Human unless noted otherwise. Taverns could be empty, or so full there is barely space to stand. It is up to the GM to decide how busy the venue is, but a sensible miminum would be to fill a quarter of the available space, whilst a sensible maximum would be to fill all the available space apart from somewhere for the Characters to sit. » — TAV 21 l.5

| 2 | **Family Group.** A poor family consisting of man, wife, and two children. They are keeping to themselves and seem rather anxious. If asked they say they are just travelling through and not looking for trouble. Hard (–20) Gossip. | TAV 21 l.9 |
|---|---|---|
| 3 | **Folk Music Trio.** A group of three elderly men playing amateurish folk music. They do not expect to be paid or even applauded and become bashful if this occurs. Average (+20) Gossip. | TAV 21 l.10 |
| 4 | **Radical Loudmouths.** Group of four folk wearing poor working clothes. They are discussing local politics and tend to express revolutionary sympathies. If a Character speaks with them and tends to agree with their politics, they will be Easy (+40) Gossip. If not, they will be Hard (–20) Gossip. | TAV 21 l.11 |
| 5 | **Grumpy Elders.** A group of four elderly locals who glare at anyone who isn’t a regular. Very Hard (–30) Gossip. | TAV 21 l.12 |
| 6 | **Mill Kids.** Group of three youngsters taking a break from work. Very loud, often erupting in gales of laughter. Easy (+40) Gossip. | TAV 21 l.13 |
| 7 | **Petty Gamblers.** A group of four gamers playing Scarlet Empress for penny stakes. They allow others to join their game. Each of them has a Gamble Skill of 25+3d10. There is a 20% chance that one of them is a cheat with a Sleight of Hand Skill of 25+3d10. Average (+20) Gossip. | TAV 21 l.14 |
| 8 | **Criminal Customer.** Someone up to no good – roll on the Criminal Customer Table. | TAV 21 l.15 |
| 9 | **Exotic Customer.** Something unexpected – roll on the Exotic Customer Table. | TAV 21 l.16 |
| 10 | **Gaming Buddies.** A pair of locals deep into a bout of Alvatafl. They will not appreciate being disturbed whilst they play, but after 2d10 minutes they conclude their game and relax. If approached now they are friendly and garrulous. Easy (+40) Gossip provided they get to enjoy their game in peace. Very Hard (–30) Gossip if they are interrupted. | TAV 21 l.17 |
| 11–12 | **Drinkers.** Four local people of a class appropriate to the venue enjoying a drink and a chat. Average (+20) Gossip. | TAV 21 l.18 |
| 13 | **Exotic Customer.** Something unexpected – roll on the Exotic Customer Table. | TAV 21 l.19 |
| 14 | **Criminal Customer.** Someone up to no good – roll on the Criminal Customer Table. | TAV 21 l.20 |
| 15 | **Depressed Drinker.** Forlorn solitary male drowning unspoken sorrows. Hard (–20) Gossip. | TAV 21 l.21 |
| 16 | **Drovers.** A group of three Muleskinners, driving horses, asses, or cattle from nearby farmland to market. Their beasts may be in the stables, in which case there is little room for other animals. Average (+20) Gossip. | TAV 21 l.22 |
| 17 | **Resting Mummers.** A troupe of six travelling players. These young men and women have lots of luggage and split their time between socialising and mending props and costumes. Average (+20) Gossip. | TAV 21 l.23 |
| 18 | **Beer Monsters.** A pair of drunken young men with every intention of continuing to get drunk. They are being loud and boisterous and are not too worried about who they offend. Whilst they might be intimidating, they will not be violent unless seriously provoked. Hard (–20) Gossip. | TAV 21 l.24 |
| 19 | **Talking Shop.** A pair of local Artisans (such as carpenters, masons, thatchers, or smiths) engaged in a conversation about best working practices. They would prefer to be left alone and do not gossip. | TAV 21 l.25 |
| 20 | **Reactionary Loudmouths.** Group of four folk wearing fine clothes. They are discussing local politics and tend to support the status quo. If a Character speaks with them and tends to agree with their politics, they will be Easy (+40) Gossip. If not, they will be Hard (–20) Gossip. | TAV 21 l.26 |
| 21 | **It’s a Date.** A courting couple who are getting to know one another better. They may exchange words with other clientele but save most of their attention for one another. Very Hard (–30) Gossip. | TAV 21 l.27 |
| 22 | **Academics.** A group of three Scholars. They may be taking time off from lecturing at a local university or travelling to a distant university to attend a conference. They may present themselves as genteel at the start of the night but become argumentative as the drink flows. Average (+20) Gossip. | TAV 21 l.28 |
| 23 | **Maids and Manservants.** Senior servants from a nearby noble household. They are discussing the running of the estate and the performance of their staff. They will deem it highly inappropriate to give any details of what their employers are like but other than that Average (+20) Gossip. | TAV 21 l.29 |
| 24 | **Clergy.** A group of four Nuns or junior Priests from a local shrine or temple. They will be off duty and not preaching but will still tend to uphold the tenets of their faith and brook no disrespect. Challenging (+0) Gossip. | TAV 21 l.30 |
| 25 | **Merchant and Staff.** A travelling Merchant in the company of three employees who help carry wares and tend to the pack mules. This group may be in possession of several crates of merchandise, or they may have recently made a sale, in which case they have full purses (and are keeping a close eye on them). Average (+20) Gossip. | TAV 21 l.31 |
| 26 | **Balladeer.** A very refined and talented minstrel. This individual is not necessarily here to play but does have their musical instrument to hand and could be talked into providing a virtuoso performance. Average (+20) Gossip. | TAV 21 l.32 |
| 27 | **Serious Gamblers.** A group of four gamers playing Scarlet Empress for stakes of 10 shillings. They will be happy to allow others to join their game. Each of them has a Gamble Skill of 30+4d10 and may possess the Cardsharp talent. There is a 20% chance that one of them is a cheat with a Sleight of Hand Skill of 25+4d10. Average (+20) Gossip. | TAV 21 l.33 |
| 28 | **Dashing Young Blades.** A group of officers from a local garrison or encamped army. These folk are either minor nobility, or acting as if they are. They behave with dashing and chivalrous manners in public and avoid any talk that might compromise their reputation. Hard (–20) Gossip. | TAV 21 l.34 |
| 29 | **Upper Crust.** A group of four young aristocrats. They are members of local noble households, though none of them are particularly influential in and of themselves. They are out to enjoy some civilised talk about politics and the arts. Difficult (–10) Gossip. | TAV 21 l.35 |
| 30 | **VIP.** A very important person and their entourage — this could be an ambassador from a foreign nation or province, a high-ranking member of a religious order, a plenipotentiary, or a merchant prince. Their entourage could potentially number a dozen or more but will consist of at least one Servant and one bodyguard. Hard (– 20) Gossip. | TAV 21 l.36 |

> « Roll 1d10. If the tavern is a Silver Tier location, add 5 to the roll. If it is a Gold Tier location, add 10 to the roll. » — TAV 22 l.5

| 1 | **Weirdroot Seller.** An individual sat on their own. An observer will notice that occasionally someone will meet with them and money will change hands. They may be an information broker or a seller of intoxicants such as Weirdroot. They will not Gossip but may sell information. | TAV 22 l.9 |
|---|---|---|
| 2–3 | **Petty Pirates.** A group of rough men who keep to themselves and do not wish to be disturbed. They are either a gang of highway robbers or Wreckers, depending on whether the tavern is situated. One of them may try to discover more about the Characters in the hope of robbing them later. Very Hard (–30) Gossip. | TAV 22 l.10 |
| 4–5 | **Poacher.** A Poacher or clandestine fisherman. They have some fresh, portable carcasses they would be willing to sell (a pheasant, trout, small Reik Eel or similar) for a base price of 6d but may be haggled with (they have a Haggle score of 25+4d10). Average (+20) Gossip. | TAV 22 l.11 |
| 6 | **Fence.** A desperate Fence trying to offload some jewellery acquired from a recent heist. They are offering a good deal; for a price of 4 GC, a Character could buy jewellery worth 10 GC. However, the items are hot property, and if the jewellery is pawned or worn at an event by a Character later, make a Secret Perception Test with a score of 25+2d10. If the test is passed someone in the vicinity recognises the items. Hard (–20) Gossip. | TAV 22 l.12 |
| 7 | **Problem Drinkers.** Three drunken young men. They are deliberately insulting to anyone who catches their eye and will take any excuse to start a brawl. Very Hard (–30) Gossip. | TAV 22 l.13 |
| 8 | **Gang Members.** A group of three men. They are keeping to themselves, but if they are observed, it seems that the staff and other regular patrons treat them with extreme respect. If the tavern is in a rural setting, they will be local Outlaws, if it is in a city, they will be Racketeers. Hard (–20) Gossip. | TAV 22 l.14 |
| 9–13 | **Cutpurse.** One of the guests in the tavern is a pickpocket with Stealth (Urban) and Sleight of Hand scores of 25+4d10. If given a suitable opportunity, they will attempt to rob one of the Characters. This can be one of the guests already generated or a lone individual if there is no one else in the bar. Hard (–20) Gossip if encountered alone. | TAV 22 l.15 |
| 14 | **Gang Boss.** A local Crime Lord, out for a night with their underbosses and bodyguards. This group are not looking to start trouble but will be a tough prospect if trouble comes their way. They will harbour a grudge if not treated with diffidence. Difficult (–10) Gossip. | TAV 22 l.16 |
| 15–16 | **Road Agent.** An agent of a highwayman. This individual appraises the wealth carried by guests and where their travels will take them next. Their cover story is that they are travelling to the nearest major city to deal with the effects of a recently deceased relative. They behave a little morose and taciturn if spoken to but may open if Characters persist in talking to them. After the bar closes, they will slip away to make their report. | TAV 22 l.17 |
| 17–18 | **Duellist.** Three young bravos, one of whom is an enthusiastic Duellist. They behave with fine manners but are condescending towards customers of lower Status than themselves (Gold 2). If a Character responds in kind, the duellist will ask them to step outside to satisfy his honour. Use the Excellent Doorman profile for the purpose of a fight, but the Duellist uses a rapier with a Melee (Fencing) of 35+4d10 and the Feint Talent. Difficult (–10) Gossip. | TAV 22 l.18 |
| 19 | **Gentleman Thief.** A guest in the tavern is a devotee of Ranald, with the Bless and Invoke Talents, and Pray, Sleight of Hand, and Stealth (Urban) Skills of 35+4d10. They have access to all Blessings and Miracles of Ranald from the WFRP Core Rulebook. If given an opportunity, they attempt to rob one of the Characters. This can be one of the guests already generated or a lone individual if no one else is in the bar. Hard (–20) Gossip if encountered alone. | TAV 22 l.19 |
| 20 | **Con Artist.** A high-class Charlatan. The Charlatan could be running any sort of scam the GM can think of, but a common one is to pose as a legitimate seller of luxury items, such as exquisite wine or brandy. They claim to have a shipment waiting for the right buyer at a competitive price. Whilst they are aiming this scam at the barman, if the Characters wish to purchase from them, they will be happy to do business. However, the bulk of their wares is cheap imitation plonk. Average (+20) Gossip. | TAV 22 l.20 |

> « Roll 1d10. If the tavern is a Silver Tier location, add 5 to the roll. If it is a Gold Tier location, add 10 to the roll. » — TAV 23 l.5

| 1–2 | **Travellers from Afar.** Folk from a distant land. This group of four may be a family or a group of fellow travellers. They know little of the local language and customs and tend to keep to themselves. Difficult (–10) Gossip. | TAV 23 l.9 |
|---|---|---|
| 3 | **Lurid Conspiracy Theorist.** A chatty individual who quickly turns conversation to a controversial belief, such as local rulers being Vampires, or that a local business provides cover to criminals. Very Easy (+60) Gossip. | TAV 23 l.10 |
| 4 | **Pedlars.** Group of three Strigany Pedlars with several wicker baskets containing pegs, pins, and cutlery. They keep to themselves unless approached by someone interested in their wares. Hard (–20) Gossip. | TAV 23 l.11 |
| 5 | **Confectionary Seller.** An elderly man who walks about the bar with a box of slightly stale sweetmeats. He sells a sweet for a penny. Easy (+40) Gossip but grows offended if a guest does not buy a sweet following a conversation. | TAV 23 l.12 |
| 6 | **Meat Auction.** A local pair who work in a slaughterhouse. They have cuts of beef or mutton that they are willing to sell for 2d per steak. Challenging (+0) Gossip. | TAV 23 l.13 |
| 7–8 | **Off the Beat.** An off-duty watch patrol of four men. Depending on the mien of the other customers, they may either be garrulous and talkative (Easy (+40) Gossip) or rather subdued (Hard (–20) Gossip). | TAV 23 l.14 |
| 9 | **Mootland Wine Merchant.** A Halfling Trader with a keg of Whistler’s Finest Rose Wine. She is offering glasses of it to anyone who fancies a taste. She is hoping that she can generate enough enthusiasm for the wine that the landlord will agree to stock it. Easy (+40) Gossip, but if she is seen passing out more than one glass to a particular guest, the landlord becomes angry with everyone involved. | TAV 23 l.15 |
| 10 | **Missionaries.** A pair of Shallyan Nuns. They warn folk of the dangers of drink and are stern and serious. Whilst the landlord resents them being here, he is too afraid of causing a backlash by barring them. Hard (–20) Gossip. | TAV 23 l.16 |
| 11 | **Healer.** A Physician with a Heal Skill of 30+3d10, the Surgery Talent, and a medical kit containing bandages, poultices, and herbal remedies. Average (+20) Gossip. | TAV 23 l.17 |
| 12–13 | **Sigmarite Priest.** A Priest of Sigmar with the Bless and Invoke Talents, and a Pray Skill of 35+4d10. They have the full complement of Sigmarite Blessings and Miracles from the WFRP Core Rulebook. Average (+20) Gossip. | TAV 23 l.18 |
| 14–15 | **Licensed Wizard.** A Wizard from one of the colleges. They may have their familiar with them, and if so, this will be the cause of significant consternation amongst other guests and bar staff. The Wizard’s college and abilities are left to the GM, but they should at least have the Channelling and Language (Magick) skills of 35+4d10, 4 Petty Spells, and 4 Lore Spells. Challenging (+0) Gossip. | TAV 23 l.19 |
| 16 | **Famous Face.** A celebrated Artist or cultural figure, such as a painter, playwright, sculptor, musician, architect, Scholar, or philosopher. Characters with appropriate Lore Skills may have heard of the individual. They may well be travelling to take on a commission for a new patron and have a small entourage in tow. Challenging (+0) Gossip. | TAV 23 l.20 |
| 17 | **Legal Team.** A group of four Lawyers. They take a table in the corner and are engaged in a hushed discussion. They may be dealing with the intricacies of a difficult case and will most likely be a team representing the same client. There is a chance that they are representing opposing clients and are conspiring to bring the trial to a particular conclusion. Very Hard (–30) Gossip. | TAV 23 l.21 |
| 18–19 | **Hunting Party.** A minor Noble or wealthy Merchant on a hunting expedition (if near the country) or visit from a neighbouring province (if not). They have a dozen friends and Servants with them, including well-armed Guards. If hunting, they have hounds and horses with them, and the stables are probably at capacity. Hard (–20) Gossip. | TAV 23 l.22 |
| 20 | **Regal Progress.** A senior member of an important noble family and their entourage. This may even be a noble household going about on progress. The number of Servants, Guards, and attachés is so large that they will likely command every room in the inn, and most of the seats in the taproom. The staff of the inn will be utterly devoted to providing all their attention to this individual and their senior servants and may even ask other customers to quit the premises altogether. Very Hard (–30) Gossip. | TAV 23 l.23 |

> « Many taverns keep the equipment needed to run a certain game on the premises. The GM should decide if any of the customers in the taproom are looking for a game or would be willing to play if asked. An unwilling customer might be willing to play a game if a Character asks them and passes a Charm Test (use the difficulty modifier to Gossip Tests for the purposes of Charm Tests). » — TAV 24 l.5

> « Most games are played for stakes determined by the status of the venue. A typical stake will be three pennies in a Brass Tier Venue, two shillings in a Silver Tier venue, and a Gold Crown in a Gold Tier venue. A Character who wants to play for fun, or for extra money, may make appropriate Charm or Haggle Tests, but if such tests are failed, they may be viewed as either a hustler or a time waster by other customers. » — TAV 24 l.7

> « Not only does this tavern not provide any equipment for games, but the landlord actively discourages competition. They may regard games as too déclassé for their establishment, too likely to result in brawls, or a form of immoral behaviour in and of themselves. If customers insist on playing a game, members of staff in the same room may take a Perception Test every 10 Rounds to spot them and will ask gamers to either desist or leave once they are spotted. » — TAV 24 l.13

> « There are no special facilities at the tavern for games, but if customers bring their own, the bar staff probably won't object. » — TAV 24 l.17

> « Entertainment covers acts and distractions that are paid for by the owners of the venue. These entertainments may be performed in the public areas of the tavern (in which case customers will not be expected to pay extra as the landlord hopes the acts will drum up extra custom), or in a private room or cellar (in which case tickets will be sold to cover costs and raise extra cash). » — TAV 25 l.5

> « Poorer taverns may only have entertainment at particular times – it is common for inns to make an effort to provide their customers with a distraction on Festag evenings. Silver and Gold Tier venues tend to make their entertainments available every evening, or even on-demand should a wealthy client desire it. » — TAV 25 l.7

> « Clowning and jesting, often involving good-natured mockery of local politics and patrons of the bar. In the case of poor-quality skits, the performer may be crushingly unfunny, or their mockery might not be good-natured. Brass Tier taverns may place down a crate as a stage so that anyone who fancies telling a few jokes can have a go, though venues may have a dedicated stage or function room and facilitate troupes of clowns or satirical puppet shows. » — TAV 25 l.15

> « Regular folk music is usually provided by a few local amateur musicians who provide a session in return for a few free drinks. They work their way through well-known standards such as *The Reik is Wide* and *Thomas Wanderer*. Poor-quality sessions often devolve into discordant rackets with no two players in the same key, but the better folk sessions are capable of virtuoso flourishes and spirited sing-alongs. » — TAV 25 l.23
