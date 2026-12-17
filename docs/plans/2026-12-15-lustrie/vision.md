# Le jeu, et la Lustrie : vision, itération 12

Ticket: #7005

Itération 12 du 2026-12-15. Elle **remplace toutes les précédentes** et se lit seule. Le tableau des carrières est à
part : [`carrieres.md`](carrieres.md).

Il n'y a qu'un jeu. La partie 0 dit ce qu'il doit faire ressentir ; la partie I le décrit pour tous les projets ; la
partie II dit comment le monde se calcule, en partant de ce que le noyau joue déjà ; la partie III dit ce qu'est la
Lustrie dans ce jeu, et par quel jalon elle commence ; la partie IV range Ubersreik et Chroniques au même modèle ; la
partie V liste ce qu'il reste à creuser, et ce que le jeu ne fera pas.

Réfs entre parenthèses (Lustria sans autre mention dans la partie III) ; **proposition** marque ce que les livres ne
tranchent pas ; **maison** marque une valeur de règle à fixer parce que les livres se taisent ; **adaptation** marque
une valeur de contenu à fixer ; **au noyau** dit ce que le code joue déjà.

# Partie 0. Ce que le jeu doit faire ressentir

**Une vie dans un monde qui ne t'attend pas.** Le monde a ses guerres, ses marchés, ses expéditions rivales et ses
crises ; il avance que le joueur regarde ou non. Le personnage y est un habitant parmi d'autres, soumis aux mêmes
règles que les autres. Ce qu'il devient, il le doit à ce qu'il fait.

**Grimper, ou tomber.** On peut commencer mendiant et finir maître d'une colonie, ou commencer noble et finir thrall.
Chaque marche se gagne (travail, butin, Faveurs, gens qu'on commande) et peut se perdre (dette, ruine, captivité,
mort). La pente est la promesse du jeu.

**Tout a un prix, et laisse une trace.** Le butin attire des représailles à la mesure de ce qu'on a pris ; l'aide reçue
crée une Faveur qu'on réclamera ; la carte qu'on a dressée se vend, se perd ou se vole ; le monde se souvient des
noms. Rien n'est gratuit, et rien ne s'efface.

**Le livre est le MJ.** Aucune règle inventée quand le livre en a une ; quand il dit « au MJ », le jeu tranche en
donnée visible ; quand il se tait, la valeur est maison et dite comme telle. Caché avant, expliqué après : le joueur
ne voit pas les dés du monde, mais il peut toujours savoir, ensuite, pourquoi une chose est arrivée (M6).

**Ce que le jeu n'est pas.** Pas un jeu de gestion où l'on dirige tout depuis un tableau : on dirige ce que son rang
permet, de là où l'on est. Pas une suite de quêtes écrites : les affaires naissent du monde. Pas un monde qui tourne
autour du joueur : il peut passer à côté d'une crise, et la crise passera sans lui.

# Partie I. Le jeu commun

## 1. Trois niveaux, et une seule règle pour tous

1. **La terre** : ce qui ne veut rien, mais tue, ralentit, cache et nourrit. Terrain, climat et saisons, maladies,
   bêtes, lieux inconnus. Elle se découvre lieu par lieu, pour chaque compagnie séparément (M6), et reprend ce qu'on lui prend.
2. **Les puissances** : ce qui veut quelque chose. Une colonie, un gang, une guilde, un seigneur, une cité-temple, une
   armée de morts. Chacune a ses buts, avance chaque mois, et offre au personnage de quoi la servir, commercer avec
   elle ou la combattre.
3. **Les gens**, sur trois strates : ceux qui dirigent, ceux qui font vivre, ceux qui partent à l'aventure. Le
   personnage du joueur en est un, et passe de l'une à l'autre.

**La symétrie** (**proposition**, et c'est le principe qui tient tout le reste). Un PNJ nommé vit selon les mêmes
règles que le personnage : une race, une carrière, un emploi, une Ambition, une bourse, des Faveurs dues et à
recevoir, des gens qu'il commande. Le chef d'expédition rival qui devance le joueur à Huatl a monté sa compagnie au
même tableau, acheté son équipement aux mêmes marchands et tiré les mêmes Étapes. Le sterk qui tient la rue voisine
est monté comme le joueur pourrait monter. Ce qui fait de l'IA un monde vivant, ce n'est pas un script : c'est qu'elle
joue le même jeu.

**Trois niveaux de détail** (**proposition**) : la symétrie porte sur les règles, pas sur la finesse. La scène où se
trouve un personnage se joue au geste ; les compagnies ailleurs se résolvent par affaire, avec les mêmes tables ; la
foule et les puissances vivent en agrégats, chaque mois. La scène prend toujours le pas sur le résumé. Un PNJ nommé
passe d'un niveau à l'autre selon qu'on le croise, et ne retourne à la foule que s'il ne tient plus rien (M2).

## 2. Le moteur des puissances

Les livres ne donnent d'Événements et d'Activités qu'aux lieux où les personnages passent leur entre-deux (LDB 23 ;
Lustria 86 l.5, 87 l.7-9). Pour une puissance qui n'est pas une colonie, il n'existe ni table ni règle. C'est une
lacune du système, tranchée au plus juste en valeur **maison**.

**Proposition**, au plus près des livres :
- une puissance a un **état en agrégat** : sa force, ses lieux, ses biens, son humeur envers chacune des autres
  (l'attitude entre factions est au noyau), son but en cours, et ses **griefs** : ce qu'on lui a pris, et par qui ;
- son **but** vient de son livre : Harkon veut détruire Axlotl (Lustria 29 l.25-39), Skrolk rouvrir Quetza (25
  l.29-35), Lokhir prendre des esclaves (39 l.49) ;
- chaque mois, elle fait **un pas** vers son but : une rencontre hors écran entre compagnies (le noyau joue déjà les
  compagnies de l'IA), une expédition, un échange, un siège ;
- quand deux puissances se font la guerre, le pas est une **bataille de masse**, **au noyau** (ADE II 08 l.13-321 ;
  `src/engine/massBattle.ts`, `src/noyau/massBattleFlow.ts`) : sa Puissance de 0 à 100, « la taille de l'armée entière
  et la maîtrise de ses soldats » (l.17-19), est la force de la puissance. Un siège dure cinq Rounds de bataille ou plus
  (l.124). Un personnage présent y joue ses scènes cinématiques (tenir la brèche, prendre le rempart par une tour de
  siège, abattre le monstre de l'ennemi) ; absent, la bataille se tire hors écran ;
- **les griefs se paient** : une puissance lésée répond à la mesure de ce qu'on lui a pris. Le livre l'écrit pour les
  Lézards (Lustria 85) : pour de l'or, une petite troupe qui ne poursuit pas hors du territoire ; pour de l'obsinite,
  des chasseurs d'élite ; pour une stèle, des armées qui assaillent la colonie qui l'abrite ; pour une plaque sacrée,
  on traverse les océans. Et la réponse ne dépend pas de la manière dont on a pris : passer les gardes sans combat
  n'efface pas le grief (84 l.19). **Le grief suit l'objet** : la réponse va à qui le détient, et à celui qui l'a
  pris si on le sait ; vendre une stèle, c'est envoyer l'armée chez l'acheteur. Le même modèle sert à toutes les
  puissances : un gang qu'on a volé, une maison noble qu'on a trahie.

Ce n'est pas une règle de faction : le personnage n'a aucune jauge d'appartenance à remplir. L'attitude et les griefs
sont l'état de la puissance ; le joueur en voit les effets, puis les causes au journal (M6). C'est la façon dont le
monde avance quand personne ne le regarde, et dont il se souvient de ce qu'on lui a fait. Comment il se calcule :
M3.

## 3. Les gens

**Toutes les races sont jouables, sauf le Slann.** On naît dans une puissance, et l'endroit où l'on naît fixe le
premier écran.

**Chaque race a son plan d'évolution**, comme pour Malepierre (#5197) : soit des **carrières**, que le livre ouvre
aussi aux créatures (TT 03 l.336), soit des **gabarits** de créature (*templates*) : ceux de la 5e (Leader,
Commander, Soldier…, CRB 113) et ceux de *Tribes and Tribulations*, du Soldat au Seigneur chaman, qui s'ajoutent à la
créature de base (TT 03 l.338-342). Un plan à gabarits les enchaîne, du Soldat au Chef puis au Seigneur de guerre ;
leur prix en PX et le choix, race par race, entre carrières et gabarits sont des valeurs **maison**. Le Skink suit un
« chemin de vie » plutôt que des carrières (Lustria 67 l.11) : il change de vie en changeant de rôle auprès de sa cité.

**Le départ suit le personnage.** Quand on intègre son personnage au jeu, sa **race**, son **ethnie** (Norse,
Reiklander…) et sa **carrière**, avec le Statut qu'elle donne (LDB 08 l.17-22), décident des départs qu'on lui offre :
où il commence et pour qui il travaille. Ces choix restent des options, mais ils les orientent, et en ferment
certains. Être chargé de fonder une colonie revient à qui en a le rang : un noble, un ambassadeur, un bailli. Chaque
départ d'un théâtre déclare en contenu les races, ethnies, carrières ou Statuts qui y ont accès.

**Changer de vie** : de métier (gratuit si la carrière est achevée, sinon 100 PX en 4e, LDB 23 l.108 ; en 5e, 100 PX
dans la classe, 200 hors classe, CRB 048 l.72), de Statut (il suit la carrière, LDB 08 l.32-34), de guilde, de
faction, de bande, d'expédition, en rejoignant ou en créant. Guildes et factions sont du contenu ; un compteur propre
à un livre (preuves du *Roi Cornu*, allégeance d'*Empire en ruines*) reste à son livre.

**Les gens qu'on croise restent** (tant qu'ils tiennent quelque chose, puis à la chronique, M2) : collègues, chef,
clients, Contacts, rivaux sont des PNJ nommés, qui se souviennent
du personnage et vieillissent avec le monde (§ 1, symétrie).

## 4. Le travail, et les trois strates

**La carrière est un emploi** : chaque carrière correspond à un vrai travail dans le monde, qui est l'emploi du temps
principal du personnage et sa source de revenu. Un soldat est dans une armée, un marin sur un navire, un interprète
loué à une expédition, un prêtre à son temple, un mendiant à sa rue.

**Ce qui le fait travailler** prend trois formes :
- **un employeur** sur place, à n'importe quelle échelle du monde : une puissance (la ville, la marine, une faction),
  un de ses établissements (une taverne, un comptoir), une personne (un chef, un maître, un patron), une Entreprise,
  une compagnie, un navire, ou soi-même. Le soldat de Skeggi sert dans une Vakt (Lustria 18), celui de la Citadelle dans
  sa garnison (34-35) ; le marin peut servir la flotte de la Citadelle (86 l.20), ou une marine du Vieux Monde, dont le
  livre dit seulement qu'elle traite en pirate qui accoste à Port Reaver (23 l.9) : sa présence en Lustrie est une
  valeur d'**adaptation** ;
- **une mission** pour une puissance lointaine ou étrangère : l'émissaire, l'espion, le répurgateur envoyé par son
  Église, l'explorateur d'un mécène du Vieux Monde, l'oracle guidé par les Slann. La mission fixe le but et ce qu'elle
  paie, souvent au retour. Les **ambassades** sont la place de ces missions : la Maison des nombreuses nations de
  Skeggi, une longue maison de la Stockade qui abrite plusieurs ambassades, avec un contrôle des papiers à chaque
  frontière intérieure (Lustria 21 l.21-23) ; l'Ambassade du Messager de Tlaxtlan, où logent les envoyés skinks et,
  rarement, des sang-chaud sous escorte (47 l.101-107) ; la cour de Harkon, qui reçoit des ambassadeurs druchii et des
  visiteurs du Vieux Monde (30 l.21) ;
- **une vocation**, sans employeur : le Tueur nain qui cherche sa mort glorieuse, le Flagellant qui prêche la fin des
  temps. Leur travail est leur quête ; ils vivent de ce qu'on leur donne et de ce qu'ils trouvent.

**Le travail ordinaire est un jet.** Entre deux affaires, on est à son poste : c'est l'Activité *Revenus*, un Test qui
paie selon la carrière et le Statut (LDB 23 l.191 ; LDB 08 l.107-120 ; CRB 048 l.143-153), ou des gages quand on est
engagé (LDB 75, CRB 101). Il se résout sans qu'on le joue.

**Le travail donne les affaires, et elles se jouent** : le soldat est envoyé en patrouille, le marin prend la mer, le
guet enquête, l'interprète part avec l'expédition qui l'a loué. On peut aussi en prendre ailleurs, à ses risques : une
absence se retient sur la paie, une désertion fait perdre l'emploi.

**Une carrière a sa place et son travail concret.** Elle est jouable dans un théâtre quand elle y a sa **place** (un
lieu de travail dans une scène, où l'on croise collègues, chef et clients), sa **paie** (Revenus ou gages), et **au
moins une affaire de travail** jouée par un des verbes ci-dessous, pas par un seul jet. C'est le critère de fini d'une
carrière dans un jalon.

**Les verbes du travail, liste fermée** (**proposition**) : chaque affaire se joue par un ou plusieurs de ces verbes,
et une carrière n'en demande pas d'autre. Ce que le noyau joue déjà se mesurera avant les tickets ; la colonne de
droite en donne une première lecture, à vérifier.

| Verbe | Carrières, par exemple | Au noyau, à vérifier |
|---|---|---|
| combattre, garder, escorter | Soldat, Garde, Milicien, Spadassin, Mercenaires d'*Aux Armes* | combat, bataille de masse |
| voyager, guider, cartographier | Éclaireur, Défricheur, Survivaliste, Messager, Cartographe | voyage par Étapes (partiel) |
| naviguer, combattre en mer | Marin, Officier, Artilleur de navire, Naufrageur | voyage maritime et fluvial (partiels), combat naval |
| acheter, vendre, transporter | Marchand, Colporteur, Receleur, Contrebandier | négoce et cargaison |
| fabriquer, bâtir, réparer | Artisan, Ingénieur, Apothicaire, Alchimiste | Activités d'entre-deux |
| soigner | Médecin, Nonne, Herboriste, Apothicaire | soins hors combat |
| enquêter, espionner | Enquêteur, Espion, Répurgateur, Magister vigilant | carnet d'enquête (#670) |
| convaincre, négocier, traduire, divertir | Émissaire, Interprète, Conseiller, Saltimbanque, Artiste, Entremetteur, Charlatan | Faveurs, taverne |
| voler, se faufiler, racketter | Voleur, Rançonneur, Pilleur de tombes, Hors-la-loi | à mesurer |
| prier, bénir, lancer des sorts | Prêtres, Sorciers, Oracle, Sorcier de village | magie, miracles |
| chasser, cueillir, extraire, cultiver | Chasseur, Herboriste, Mineur, Villageois | repos et survie |
| diriger : affecter, placarder, embaucher, juger | Noble, Intendant, Bailli, Chef d'expédition, chef de bande | gages, compagnies |

**L'emploi au noyau** (**proposition**) : un lien entre un personnage et son employeur ou sa mission, avec ce qu'il
paie et ce qu'il demande ; une vocation n'a pas ce lien. C'est le même lien que l'engagement à gages des Hommes de
main (§ 5), vu de l'autre côté, et il vaut pour les PNJ comme pour le joueur (§ 1).

**Les annonces et le carnet** : une affaire qu'on prend, au travail ou ailleurs, entre au carnet comme un **contrat**,
une offre de lieu dont le service est un objectif (M4) : qui l'a posé, ce qu'il demande, ce qu'il
paie, son échéance, son état (offert, accepté, rempli, échoué). Il naît d'une annonce écrite en contenu, ou du besoin
d'un employeur ou d'une puissance ; il n'a aucune règle de jeu. Les annonces de la ville sont celles que les
puissances et les PNJ placardent pour leurs propres buts : le tableau est la vitrine du moteur des puissances.

Toutes les vies suivent le même rythme (§ 8) : **une affaire, puis un entre-deux où l'on travaille**. Ce qui change
d'une strate à l'autre, c'est le travail et l'affaire.

### Ceux qui partent à l'aventure

L'affaire est une **expédition ou un voyage** : destination, Étapes, temps, Activités de voyage, rencontres, arrivée,
butin, retour (EDOC 08 ; en Lustrie, sa variante plus dure, Lustria 83 l.5). Détail au § 9 et en partie III.

### Ceux qui font vivre

Le garde, le juriste (l'Interprète en Lustrie), l'étudiant, la catin (l'Entremetteur du livre), l'artisan, le
mendiant, le tueur à gages. L'affaire est **locale** : une annonce de la ville, un contrat de garde, un procès, un
client, une commande, un vol, un meurtre commandé. Outre leurs Revenus, sans condition de lieu en 5e (CRB 048
l.143-153), ils ont :
- les **Sources de revenu** des Entreprises de la ville, chacune un couple compétence et Statut (ADE3 10 l.15), à
  servir comme employé ou à tenir comme patron ;
- les **Activités** de l'entre-deux, trois au plus (LDB 23 l.5) ;
- la **rue** : Contacts, marché noir, gang, racket (DSLF 040-061) ; pour beaucoup, le seul moyen de vivre ;
- la **loi** : Guet, procès, prison (DSLF 083-096), que le garde sert, que le juriste plaide, que le tueur à gages fuit.

Ceux qui font vivre sont aussi ceux **sur qui vivent les aventuriers** : l'équipementier qui vend l'outil, le faux et
le vrai, l'informateur qui vend la rumeur, le receleur qui rachète le butin. Leur clientèle, ce sont les autres strates.

### Ceux qui dirigent

Le chef de bande, le patron d'Entreprise, le maître d'une colonie. L'affaire est **une décision et ses suites** :
- **affecter** ses gens : déboiser, bâtir, garder la frontière, rationner (les Activités de Lustria 88),
  cartographier (83 l.82-85), chasser, détruire un camp, avec une affectation automatique pour qui ne veut pas tout
  régler ;
- **placarder** les annonces de sa puissance, **embaucher** à gages (LDB 75, CRB 101), accorder des **licences** ;
- **financer** les expéditions des autres et en toucher les fruits (§ 7 ; Lustria 88 l.70-87, par contrat là où il n'y a pas de Capitole, M2) ;
- **tenir son rang** : les devoirs du rang, faute de quoi on redescend (LDB 23 l.29-31 ; CRB 048 l.17-19) ; tenir sa
  Réputation, faute de quoi des rivaux saisissent le Capitole (Lustria 86 l.98) ;
- **défendre** : quand une armée vient, c'est une bataille de masse ou un siège (§ 2), en scène ou hors écran selon la
  cadence ; les Fortifications servent alors (86 l.48).

**Bâtiments et Entreprises sont une seule chose** : une structure de colonie (ferme, port, lieu de culte, taverne,
Capitole : Lustria 86) est un lieu, et une Entreprise, tenue par le joueur ou par l'IA, en est l'exploitant.
L'auberge, le cartographe et les autres bâtiments de Grisefosse deviennent ainsi des structures tenues par des
Entreprises.

## 5. On ne joue jamais seul

Le joueur mène **un personnage**. Autour de lui, une compagnie, qui grandit avec lui.

**Les Hommes de main** à gages (`Combatant.patron`, #4907 ; LDB 75, CRB 101) ou des pairs : payés chaque semaine au
barème du livre (`src/engine/gages.ts:13`), un compagnon non payé s'en va ; joués par l'IA hors combat ; ils meurent
pour de bon, se remplacent au tableau d'embauche, et peuvent devenir le personnage suivant. Le livre a aussi le
compagnon **permanent**, qui reste et progresse avec la moitié des PX du personnage (CRB 101 l.17). **En combat, on joue ceux
qu'on commande**, sauf si la cadence confie le combat à l'IA ou au hors-écran (§ 8).

**Les gens de la carrière.** La 5e les écrit dans ses Possessions : l'Apprenti du Maître apothicaire (CRB 018 l.253),
l'Assistant du limier (l.1503), les serviteurs du Noble (l.1971), l'Escouade de gardes de l'officier (l.1277), le Gang
de racketteurs du trafiquant (l.1101), le Navire et son équipage du maître de navire (l.2837) ; des dizaines de niveaux de
carrière portent ainsi des gens. Acquérir une Possession du niveau suivant coche une case vers ce niveau (CRB 018
l.21-27 ; CRB 048 l.45) : recruter un assistant ou lever une escouade fait monter dans sa carrière. Ces gens tiennent
la boutique, le comptoir ou la rue quand le personnage part (c'est l'Entreprise du § 4).

**La main-d'œuvre achetée.** À Skeggi, des marchands vendent des centaines de thralls chaque mois (Lustria 18 l.19) ;
les thralls défrichent, bâtissent et portent les charges (17 l.13, l.31 ; 21 l.19). Un thrall acheté travaille sans
gages et peut devenir un compagnon permanent, s'il ne s'enfuit pas d'abord. Le prix d'un thrall est une valeur
d'**adaptation**.

**Les liens.** Les compagnons de route deviennent des amis ou des rivaux, et le monde se souvient de ce qu'on lui
doit. Le livre en donne la monnaie, la **Faveur** (Mineure, Majeure, Importante : une aide reçue tout de suite contre
un service rendu plus tard, LDB 23 l.141-151), que son créancier réclame (LDB 22 l.87 ; en Lustrie, 87 l.83) ; un
patron prête sa réputation à une colonie contre une Faveur (Lustria 86 l.38). Les Faveurs sont **au noyau**
(`src/noyau/favorFlow.ts`). **Proposition** :
- chaque personnage du monde, joueur ou PNJ, tient le compte de ce qu'il doit et de ce qu'on lui doit ; une Faveur due
  à un mort passe à ses héritiers ou à son patron ;
- l'amitié d'un compagnon se gagne par ce qu'on a vécu ensemble : les combats côte à côte, les gages payés à l'heure,
  les Faveurs rendues. Elle ne se lit pas comme un compteur ; elle se voit à ce que le compagnon accepte de faire : un
  ami suit dans une désertion, refuse une trahison payée, prend une flèche. Sa mesure est une valeur **maison** ;
- un compagnon a sa propre Ambition (§ 6) ; quand elle s'écarte de celle du joueur, il le dit, puis il part, ou il
  trahit. C'est ce qui fait d'une compagnie une histoire, et pas un inventaire.

## 6. Les Ambitions : la progression d'ensemble du personnage

**Ce que disent les livres.** En 4e, deux Ambitions : à court terme (quelques semaines, +50 PX) et à long terme (des
mois ou des années, +500 PX ou la retraite) ; on en change entre deux séances (LDB 05 l.730-802). En 5e, une seule
Ambition longue, +50 PX à chaque séance de **progrès réel et mesurable**, +250 PX accomplie (CRB 017 l.11-25). Les
deux éditions ont une Ambition de groupe (LDB 05 l.810-841 ; en 5e, un Point de Destin, CRB 017 l.68-70). La
**Motivation**, un mot, rend de la Détermination à qui agit selon elle (LDB 05 l.434 ; LDB 17 l.81-83). **Au noyau** :
les barèmes (`modeleDeProgression.ts`), mais les Ambitions n'y sont que du texte libre (`types.ts`) et c'est
un MJ qui coche la case.

**Ce que le jeu en fait.** Une Ambition est un **arc visible** : un but et ses étapes, chacune une **condition que le
monde constate** : sur le personnage (posséder, atteindre un Statut ou un niveau de carrière, tenir une place,
rejoindre ou fonder, rembourser) ou sur le monde (une puissance disparue, une attitude atteinte, un lieu tenu par les
siens, un ennemi mort, un objet rendu). **C'est le jeu qui valide**, au moment où la condition devient vraie,
jamais le joueur.
- **Le progrès mesurable** de la 5e est une étape franchie ; l'Ambition courte de la 4e est l'étape en cours, ou un but
  court choisi librement. Une étape franchie reste acquise.
- **D'où elles viennent** : proposées par la race, l'ethnie, la carrière et le départ (§ 3), et par le théâtre ; le
  livre en donne déjà des listes, par cadre de départ (en Lustrie, 81 l.17-79 : trouver une carte de Huatl, prendre
  pied à Port Reaver, voler le Cimeterre du Soleil resplendissant, trouver une passe vers Cathay, rentrer chez soi) ;
  ou composées par le joueur, mais seulement à partir des étapes du catalogue, pour qu'une Ambition ne se remplisse
  pas d'elle-même ; les PX se gagnent par affaire où une étape est franchie (M0).
- **Visibles et changeables** : au carnet, à côté des contrats et des rumeurs ; on en change entre deux affaires (LDB
  05 l.736 ; CRB 017 l.13).
- **La Motivation** est l'autre moitié : un mot choisi, des actes que le jeu reconnaît comme lui répondant, et la
  Détermination qui revient. La table Motivation vers actes reconnus est une valeur **maison**.
- **L'Ambition de compagnie** lie les joueurs en coop et la compagnie du joueur (§ 5, § 11).

**Les Ambitions des autres** (§ 1, symétrie). Chaque PNJ nommé et chaque chef de l'IA a une Ambition, tirée des mêmes
listes ; c'est ce qui le fait agir. **Le récit naît des Ambitions qui se croisent** : deux compagnies veulent la même
carte, un sterk veut la rue du joueur, un compagnon veut rentrer au Vieux Monde quand le joueur veut fonder. Le jeu
n'écrit pas de quête : il met en présence des gens qui veulent des choses incompatibles. Comment une Ambition
devient un geste de l'IA : M3.

## 7. L'argent, les biens, le commerce

La règle du livre est dure : tout l'argent qui reste à la fin d'un entre-deux est dépensé, sauf placé en banque ou
planqué (LDB 23 l.15, l.166-170 ; CRB 048 l.53). En Lustrie, il n'y a pas de banque et les prix sont gonflés (88
l.9) : on planque, on prête, on investit. Elle fait l'économie du jeu, fermée au M5 :
- on **dépense** pour vivre selon son Statut, on **investit** dans une Entreprise, une expédition, un bateau, ou on
  **planque** ;
- l'argent qui dure est dans les **biens** : Entreprises, structures, navires, gangs, cartes, gens. C'est ce qui pousse
  l'aventurier riche vers la strate de ceux qui dirigent.

**Le commerce suit le livre.** Entre ports, avec la taille, la richesse, ce que chacun produit et ce qu'il demande
(MDG 15 l.309-402 ; Lustria 86 l.52), **au noyau** (`merchantFlow.ts`, `portFlow.ts`, `negoceDeCargaison.ts`). Un butin se vend au
premier venu, ou plus cher à l'acheteur qui en a l'usage (Lustria 85 : jusqu'à quinze fois pour une plaque sacrée
chez les mages elfes). Le butin est ainsi une marchandise qui a un trajet : du lieu où on le prend à celui où il
vaut le plus.

**Financer les autres.** Le livre a déjà la règle : on investit de 1 à 20 couronnes d'or dans l'expédition d'un PNJ,
qui part hors écran ; au retour, 1d100 plus la mise : perdue, perdue avec des survivants, doublée, ou décuplée avec
des représailles des Lézards à la clé (Lustria 88 l.70-87). C'est l'entrée de l'argent dans la strate qui dirige.
La table vaut pour les expéditions anonymes ; celle qu'on suit, ou qu'une compagnie du monde mène, paie selon son
contrat (M2).

**La connaissance est un bien.** Une carte, une rumeur, la lecture d'un glyphe, l'emplacement d'une ruine se vendent,
se volent et se trompent. Une carte dressée au cours d'une expédition (Lustria 83 l.82-85) sert au retour par le même
chemin et se revend une couronne (83 l.84) ; une carte récente donne +20 au Test qui ôte une Étape (83 l.17) et
oriente la découverte (84 l.11) ; une carte fausse ou trop vieille mène à « rien »
(84, table : *Nothing Remains*). **Proposition** : une carte est une Possession avec un auteur, une date et une
fiabilité que le porteur ignore ; elle vieillit, et la jungle la rend fausse (83, *Shifting Trails*).

## 8. Le temps

- **Le rythme** : une affaire, puis un entre-deux (LDB 23) avec son Événement, son travail, ses Activités et ses
  dépenses ; **au noyau**, l'interlude.
- **Un calendrier, des cadences** : le monde tient un calendrier continu ; chacun y vit sa cadence d'affaires et
  d'entre-deux, dont les règles restent celles du livre ; la semaine en est l'unité, le mois celle des puissances (M1). Les
  saisons du théâtre ne changent que la terre (en Lustrie, la saison sèche, temps des explorations et des razzias, et
  la saison des crues, Lustria 83 l.21-23).
- **La cadence** : manuelle, semi-automatique, automatique, jusqu'au hors-écran. Une prévision avant d'accepter ou
  de jouer. Rejouer un combat repart de l'état d'avant, ce qui reste à construire ; on ne le peut qu'en sauvegarde
  libre, et en coop tant que la semaine n'est pas validée par tous (§ 11, § 12). Les pertes du hors-écran restent
  bornées et lisibles.

## 9. Voyager, découvrir, prendre

C'est la boucle de l'aventurier, et le livre la donne presque entière ; **au noyau**, le voyage par Étapes est
partiel (`travelStages.ts`, `travelFlow.ts`), et les données de Lustria 83 à 85 sont entrées (`activities.json`,
`profils-de-voyage.json`).

**Partir.** On choisit une destination ou une direction ; le trajet se compte en **Étapes**, des moments de péril plus
que des distances ; le plus lent, la barque sans voile, la monture rapide, une carte récente en ajoutent ou en ôtent
(Lustria 83 l.7-18). Partir se prépare : l'équipement, les rations (rationner dans une colonie qui a une ferme donne
trois Étapes de vivres, 88 l.62-68), la patrouille de la frontière (88 l.54-60), les gens qu'on emmène.

**Chaque Étape.** Le temps qu'il fait (83 l.19-60), puis une **Activité de voyage** par personnage : abri, fourrage,
veille, cartographie, camp, entraînement, réparation ; un échec fatigue, et seul le camp ou la colonie ôtent la
fatigue (83 l.62-97). Puis la rencontre (83 l.106-128). **Une rencontre n'impose pas le combat** : le livre dit
qu'on ne se bat que si on le cherche (83 l.104), et c'est une règle de rythme qu'on garde.

**Le fleuve.** Le bateau porte le fret là où rien ne passe, avec ses propres périls : gréement, gouvernail, rapides,
hauts-fonds (83 l.129-147) ; les bateaux du fleuve ont prix, vitesse, coque et cale (83 l.148-157). Le combat naval et
le voyage fluvial sont **au noyau**, partiels.

**Arriver.** Ce qu'on trouve dépend de ce qu'on savait : sans carte, on erre et le hasard décide ; avec une bonne carte,
un guide ou une vision, on trouve mieux (84 l.9-11). Puis la table : rien, une cité enfouie, engloutie, souillée,
déjà pillée par une compagnie rivale qu'on peut poursuivre, abandonnée, en ruine, ou vivante (84 l.21-34), chacune
avec ses gardes et son butin (84 l.40-48).

**Prendre.** On passe les gardes en se faufilant, en combattant ou en négociant ; une armée de Lézards venue reprendre
son trésor peut accepter un marché (84 l.48). Le butin a un poids, une valeur et un acheteur (85 l.11-21).

**Payer.** Le grief suit le butin (§ 2) : on ne choisit pas d'avoir pris une stèle sans en recevoir les suites.

**Rentrer.** Vendre, payer ses gens, rembourser ses Faveurs, recruter les remplaçants des morts. Puis l'entre-deux.

## 10. Une partie, ses vies, sa fin

- **Plusieurs vies dans un même monde**, par les Ambitions : qui accomplit son Ambition longue peut se retirer et
  devient un PNJ (en 4e, avec la moitié de ses PX pour le suivant, LDB 05 l.799-802, l.842 ; en 5e, 250 PX et la
  retraite au choix, sans report, CRB 017 l.25 : la règle suit l'édition de la composition jouée). Le retraité reste
  dans le monde, tenu par l'IA, avec ses biens et ses Faveurs ; le personnage suivant peut être son héritier, son
  apprenti, son second, ou un inconnu qui croisera son nom.
- **Les échecs qui ne tuent pas** : la captivité (les fosses à esclaves de Lokhir, d'où l'on peut s'évader, Lustria 39
  l.49), la prison, la ruine, la dette, la corruption. Chacun est un état du personnage, avec sa sortie. **Endetté sans rien
  pour payer, on finit thrall et revendu**, et la partie continue : une dette que les biens ne couvrent pas vend le débiteur (M5) ;
  il attend sa vente sur Keðja Nes (Lustria 21 l.69-71), sert un maître, et en sort en s'évadant sur un navire en
  partance (18 l.21, l.33), en étant racheté (18 l.37), par une révolte (21 l.71), ou affranchi après un temps de
  service. L'état est borné : une de ces sorties s'offre toujours dans les mois qui suivent, pour que la chute reste
  une histoire et pas une attente. Le livre ne fait pas du débiteur un thrall : la règle et sa durée sont **maison**.
- **Le jeu est infini.** Le monde ne s'arrête pas de lui-même ; il traverse des **crises**, tirées des livres. Une
  crise que personne n'arrête change le monde pour de bon.
- **Le but, et la fin qu'on se donne** : l'Ambition longue donne au personnage un objectif et une fin. L'atteindre ne
  clôt rien : on continue de jouer ce personnage, ou on en prend un nouveau.
- **La chronique** : le jeu tient l'histoire du monde, les vies, leurs Ambitions, ce qu'elles ont changé, les
  colonies fondées et rasées, les morts et leurs tombes. **Proposition** : la chronique est aussi du contenu pour la
  vie suivante ; les rumeurs d'une taverne parlent des personnages d'avant, et le cairn d'Eriksson porte une pierre
  pour chacune de leurs expéditions (Lustria 21 l.77-79).

## 11. Le jeu à plusieurs

Chaque joueur mène son personnage dans le même monde. **Proposition** : chacun joue ses affaires à son rythme, et le
monde n'avance d'une semaine que quand tous l'ont jouée, comme un tour simultané ; qui attend peut confier sa semaine
à l'IA, et un combat ne se rejoue plus une fois la semaine validée. Les joueurs peuvent partager une
compagnie, l'un employer l'autre (l'emploi du § 4 vaut entre joueurs), ou se faire concurrence. Qui perd son
personnage reprend une vie dans le même monde. Le besoin est commun avec Malepierre (#5197) ; la coop en ligne est
**au noyau** (relay).

## 12. Entrer dans le jeu, le recommencer, le sauver

- **Prise en main**, **proposition** : la première vie propose un départ guidé, l'aventurier qui débarque, sa première
  annonce, sa première expédition courte ; toutes les autres naissances restent ouvertes.
- **Rejouabilité**, **proposition** : un monde naît d'une graine (le noyau a un RNG à graine) ; l'état de départ des
  puissances et des lieux se tire dans les bornes du livre. La létalité vient des tables du livre, pas d'un narrateur
  qui doserait les crises : le monde ne s'adapte pas au joueur.
- **Sauvegarde**, **proposition** : libre par défaut, où l'on peut rejouer un combat ; un mode sans retour pour qui
  le veut, où rien ne se rejoue.

## 13. Les écrans

Chaque écran montre d'abord un lieu ou des gens, et les chiffres au survol, pour sortir du tableur. Le fil de la
maquette commune les dessine. Trois écrans portent la vision et méritent d'être pensés tôt : le **carnet** (Ambitions,
contrats, rumeurs, Faveurs, cartes), le **tableau d'annonces** d'un lieu (la vitrine des puissances), le **journal
des causes** (ce qui est arrivé, et pourquoi, M6) et la **chronique** du monde.

## 14. Ce que d'autres jeux ont déjà appris

Des leçons, pas des modèles : *Mount & Blade* pour des seigneurs qui guerroient sans le joueur et la montée de
strate ; *Kenshi* pour l'esclavage et la ruine comme états jouables ; *Battle Brothers* pour la compagnie à gages et
ses morts ; *Crusader Kings* pour le récit né des ambitions croisées et l'héritier qui reprend ; *Sunless Sea* pour la
carte qui se découvre et la mer qui use ; *Dwarf Fortress* pour la chronique dont hérite la partie suivante.

# Partie II. Comment le monde se calcule

La partie I dit ce que le monde produit ; celle-ci dit comment il le calcule. Chaque mécanisme part de ce que le noyau
joue déjà (**existe**), puis dit ce que la vision y ajoute. Les valeurs **maison** sont des points de départ, que la
mesure du jalon 0 règle.

## M0. Une édition de référence

La 5e est l'édition de référence (doctrine du dépôt `user-doctrine-edition-5e-coeur-remplace-ldb-raw-sauf-errata`) ;
la 4e reste une variante, choisie à la création du monde et jamais mélangée. Là où la vision cite les deux éditions,
la 5e fait foi par défaut. La **séance** de la 5e, qui rythme les PX d'Ambition (CRB 017 l.11-25), est ici une
**affaire** (**maison**).

## M1. Le temps

**Existe** : le calendrier (`src/engine/clock.ts`) ; le tour de campagne (`src/noyau/tourDeCampagne.ts`), qui avance
le monde d'une durée réglée et y fait jouer rencontres et levées, inachevé (#5221 ouvert) ; l'interlude d'entre-deux.

**La vision** :
- **un seul calendrier, continu**, que le tour de campagne avance d'une semaine à la fois ;
- **la semaine est l'unité du livre** : hors aventure, une Activité par semaine, trois au plus par entre-deux, et
  l'argent restant perdu à la fin (CRB 048 l.5, l.53). Chaque personnage, joueur ou PNJ, y vit la cadence du livre :
  une affaire, puis un entre-deux ;
- **qui reste à son poste** (le garde, le marchand, le sterk) voit son entre-deux se clore chaque mois, avec sa
  dépense et ses intérêts, puis un autre s'ouvrir (**maison**) ;
- **la paie** : à son poste, on prend l'Activité Revenus de sa carrière (CRB 048 l.143-153), que l'employeur verse de
  sa bourse quand il y en a un. Le barème d'Homme de main, vingt-quatre fois le Statut par semaine (CRB 101 l.9-13),
  est le prix d'un bras loué pour une affaire, danger compris : il ne paie pas le travail à poste (**maison**) ;
- **l'Événement d'un lieu** (Lustria 86-87) se tire au plus une fois par mois pour le lieu, et touche qui y passe son
  entre-deux (**maison**) ;
- **une Étape** (Lustria 83 l.7-18) dure une semaine de marche (**maison**) ; une traversée de l'océan suit les
  vitesses des navires (MDG 15 l.53-80) sur des distances d'**adaptation** ;
- **le mois** est quatre semaines : les puissances y font leur pas, les lieux y tirent leur Événement, les PNJ oubliés
  y retournent à la foule ;
- **vieillir** suit le calendrier, sans effet de règle, que le livre ne donne pas : aucun PNJ ne meurt de vieillesse ;
  l'âge sert au récit et à la succession (M9).

## M2. La simulation, et son budget

**Existe** : les compagnies de l'IA, qui recrutent, s'équipent, progressent et reçoivent des ordres (#5214) ; les
levées de faction, avec leur rythme et leur plafond (`LeveeDeFaction`) ; le combat auto, une rencontre de quinze
contre quinze en dix à vingt secondes (`docs/plans/2026-12-02-monde-qui-joue-seul.md`) ; la croissance d'un lieu
(`src/engine/croissances.ts`, Lustria 86) ; la région et sa maison noble (#5490) ; la chronique de Chroniques ;
l'Activité de financement d'une expédition (`financerUneExpedition`, Lustria 88 l.70-87) et les découvertes de la
table 84 (`src/data/sites.json`).

**La vision** :
- **l'unité simulée est la compagnie**, pas l'individu : une expédition, une bande, une garnison, un équipage, la
  maisonnée d'un marchand. Les PNJ nommés en sont les membres ou les tenants ; un PNJ seul est une compagnie d'un ;
  la foule est un chiffre de lieu (sa Taille) ;
- **la symétrie à trois finesses** (§ 1) : la scène où se trouve un personnage se joue au geste ; une compagnie hors
  scène se résout par affaire avec les mêmes tables (une expédition tire ses Étapes et sa découverte, un marchand son
  négoce), mais sans jouer de combat : quand deux compagnies hors scène se battent, l'issue se tire de leurs forces
  relatives, comme une bataille de masse (**maison**) ; une puissance se résout chaque mois, en agrégat (§ 2). Quand une compagnie entre en scène, la scène prend
  le pas sur le résumé ;
- **appliquer aux PNJ des tables écrites pour les personnages est la première valeur maison du jeu**, et la vision
  l'assume : c'est elle qui fait jouer au monde le même jeu que le joueur ;
- **la table de financement** (88 l.70-87) ne sert qu'aux expéditions anonymes, qu'on ne simule pas ; une expédition
  simulée paie son bailleur selon son contrat, une part du butin (**maison**) ;
- **le budget** : un nombre borné de compagnies actives par théâtre et de PNJ nommés par lieu. Un PNJ nommé sans lien
  avec un personnage depuis plusieurs mois retourne à la foule, sauf s'il tient une place, une dette ou un grief ;
  son nom reste à la chronique, et il en ressort si on le cherche (**maison**) ;
- **les sources et les puits de gens**, pour que dix ans ne vident ni ne saturent le monde : entrent les levées, les
  navires de chaque semaine (04 l.7), les colons qu'attire une colonie (88 l.39) ; sortent les morts au combat, la
  jungle et ses maladies, les Événements, les expéditions perdues ;
- **la mesure**, comme pour Chroniques : des graines fixes, des mois simulés, des populations qui restent dans leurs
  bornes, et la semaine à trois places (partie III), reproductible à graine égale.

## M3. L'IA : de l'Ambition au geste

**Existe** : les buts de campagne, conquérir, défendre, chasser, se replier (`BUTS_DE_CAMPAGNE`,
`src/engine/journal.ts`), et l'ordre de l'IA avec son motif, un but et une cible (`ordreDeLIA`,
`src/noyau/tourDeCampagne.ts`) ; la bataille de masse (ADE II 08).

**Ce que l'existant ne couvre pas** : `ordreDeLIA` choisit par utilité, aux poids d'un profil, entre quatre buts de
guerre ; `chasser` ne vise qu'une force hostile, `conquerir` qu'un lieu à prendre. Rien n'y porte une expédition, un
commerce ou un contrat. C'est une construction, pas une traduction.

**La vision** :
- **trois buts de plus**, à côté des quatre de guerre : **explorer** (partir vers un site connu ou à découvrir),
  **commercer** (porter une cargaison où elle vaut plus), **servir** (prendre un contrat ou un emploi) ;
- **le but vient de l'Ambition**, plus du seul profil : l'étape en cours de l'Ambition d'une compagnie (§ 6) fixe le but et la
  cible, le profil décide sans elle. « Trouver une carte de Huatl » devient explorer vers la ruine où un
  vitki la dit cachée ; « tenir la rue » devient conquérir la rue voisine ; « rentrer riche » devient servir, puis
  commercer ;
- **une puissance** choisit chaque mois dans cet ordre (**maison**) : une menace sur ses lieux, elle défend ; un grief
  mûr, elle chasse l'auteur ou conquiert le lieu qui abrite l'objet ; sinon le but que lui donne son livre (§ 2) ;
  sinon s'enrichir, par le commerce et les contrats qu'elle placarde ;
- **sa force n'a qu'une source**, ses compagnies et ses garnisons ; l'agrégat du § 2 en est la somme. Sa Puissance de
  bataille de masse s'en déduit par les modificateurs que le livre donne au MJ (30 au départ, ADE II 08 l.22-36) ;
  l'entretien de ses troupes, la somme des Statuts de ses soldats par jour (l.56), est un puits.

## M4. Les contrats

**Existe** : l'offre commune d'un lieu, avec son prix et son accès (`src/data/schemas/grammaire/offre.ts` ;
`docs/plans/2026-12-01-lieu-unique.md`, #5064 ouvert), à laquelle il manque un preneur ; les objectifs du noyau, soldés par des drapeaux de fait
(`setObjective`, #5213), dont le roguelite tire déjà ses quêtes.

**La vision** :
- **un contrat est une offre de lieu dont le service est un objectif** : qui l'a posé, ce qu'il demande (livrer,
  escorter, tuer, retrouver, cartographier, tenir), ce qu'il paie, son échéance. Il entre au carnet quand on le
  prend ; le journal en garde la trace. Aucune règle de jeu nouvelle : un poseur, un objectif, un prix ;
- **la fabrique** : un contrat naît du besoin de son poseur. La puissance qui défend placarde une garde ; celle qui a
  un grief, une chasse ; le marchand dont la cargaison part, une escorte ; l'expédition en partance, des places. Les
  annonces écrites des livres s'y ajoutent en contenu ;
- **le prix** (**maison**) : les gages du Statut demandé, multipliés par la durée prévue, plus une prime de risque selon
  la destination. Le poseur paie de sa bourse ;
- **exclusif ou ouvert** : un seul preneur, ou le premier qui remplit. Les compagnies de l'IA en prennent aussi, ce qui
  fait la concurrence ; un échec se paie auprès du poseur, qui s'en souvient.

## M5. L'économie fermée

**Existe** : la bourse et les gages (`src/engine/gages.ts`) ; le négoce et la cargaison ; la banque refusée au Nouveau
Monde (Lustria 88 l.9, testée au noyau) ; la planque ; la vie matérielle, logement, possession, argent, privation
(#5906) ; la croissance des lieux ; les investisseurs d'une Entreprise (`src/engine/factions.ts`) ; un créancier
dans les ops (`src/engine/ops.ts`). Le modèle de dette d'ADE3 n'est pas livré (#5481 ouvert).

**La vision** :
- **pas de banque en Lustrie, et des prix gonflés** (88 l.9) : l'argent s'y planque, s'y prête ou s'investit ;
- **la dette** : le modèle d'ADE3, créancier, intérêts, impayés (ADE3 07 l.15-29), porté par les Entreprises (#5481),
  vaut pour tout prêt. En Lustrie, les prêteurs sont les négociants et les sterks, les Marchands faisant office de
  banque (LDB 08 l.393) ;
- **le défaut suit le livre** : une dette n'a pas d'échéance, mais ses intérêts se paient à chaque entre-deux (ADE3
  07 l.15-19). Le premier impayé vaut une Conversation, le deuxième un Avertissement (saisie des biens les plus
  précieux), le troisième un Exemple : la prison pour dettes, la fuite, ou la mort (l.23-29). **En Lustrie**, où il
  n'y a pas de prison pour dettes, l'Exemple est la vente comme thrall à Keðja Nes, dont le prix éteint la dette
  (**maison**) ;
- **qui prête à qui n'a rien** : l'arrivant sans le sou s'endette pour son passage et son équipement auprès de son
  handler (18 ; 20 l.11-13), le mendiant auprès du sterk de sa rue. Le jeu de Skeggi est que l'arrivant n'en reparte
  pas (20 l.9-13) ;
- **les sources** : gages, Revenus, butin, commerce, contrats, financements réussis ; **les puits** : la dépense de fin
  d'entre-deux, les prix gonflés, l'entretien des compagnies et des structures, le tribut, les pertes en mer et en
  jungle, les intérêts. Les bourses des puissances et des compagnies se mesurent au jalon 0, pour que ni l'or ni la
  misère ne débordent.

## M6. L'information

**Existe** : les lieux révélés par des drapeaux (`MapPlace.when`) et les sites connus ou à découvrir (`MapPlace.site`,
Lustria 84) dans `src/noyau/worldMap.ts` ; le carnet d'enquête et ses indices (#670) ; le tableau des rumeurs
commerciales, qui désignent un autre lieu (`src/noyau/etat.ts`, MSRC 13 l.180), base des rumeurs de M6 ; les états
d'un lieu au journal (ruine annoncée, ruine tombée, blocus, jungle, défriché).

**La vision** :
- **chaque compagnie a ses drapeaux de connaissance** : les lieux, les puissances, les gens. Le brouillard est par
  compagnie, et le personnage voit ce que sait la sienne ;
- **une rumeur est un fait daté** qui voyage avec les compagnies et les navires, de lieu en lieu ; elle vieillit, et
  peut être fausse dès le départ. Elle se vend, se partage, se paie d'une Faveur ;
- **une carte est un objet** qui révèle un lieu à son porteur, avec sa date (§ 7) ;
- **caché avant, expliqué après** : le joueur ne voit pas les dés du monde, mais tout ce qui lui arrive se lit ensuite
  au journal des causes, qui dit qui, pourquoi et par quelle règle.

## M7. La langue

**Existe** : la compétence Langue.

**La vision** : une offre, une négociation ou un contrat déclare sa langue ; sans langue partagée, il faut un
Interprète, joueur ou loué, ce qui donne au métier sa place. En Lustrie, les glyphes des Lézards demandent leur propre
lecture (82 l.192-199), et l'hostilité des Lézards envers les sang-chaud (67 l.7-9) ferme sans elle la plupart des
échanges.

## M8. Les échelles de combat

**Existe** : le combat tactique, le combat auto, la bataille de masse (ADE II 08), le combat naval (partiel).

**La vision** (seuils **maison**, à mesurer) :
- jusqu'à une quinzaine par camp, le combat est tactique, joué au geste ou par l'IA ;
- une armée se joue en bataille de masse, où les personnages présents jouent leurs scènes (§ 2) ;
- **entre les deux**, de seize à une cinquantaine par camp (la rixe de deux gangs, l'assaut d'un camp), rien n'est
  tranché : c'est la piste la plus urgente de ce mécanisme. La guerre des gangs du livre n'y répond pas : c'est un
  Événement criminel, un Test opposé d'Intimidation par entre-deux (DSLF 060 l.51 ; #5482) ;
- une compagnie n'aligne en scène qu'une quinzaine des siens (**maison**) ; le reste garde le camp ou le navire.

## M9. La succession

**Existe** : rien.

**La vision** (**maison**) : à la mort ou à la retraite d'un personnage, ses biens vont à l'héritier qu'il a désigné
(le personnage suivant, un compagnon, un PNJ) ; sinon à son patron, à sa puissance, ou à qui s'en empare. Ses Faveurs
et ses dettes passent à ses héritiers, les dettes à concurrence de ce qu'ils reçoivent. Une Entreprise ou une colonie
sans tenant revient au rival qui en a les moyens, comme le Capitole (86 l.98).

# Partie III. La Lustrie

Le théâtre continental. Elle est « un piège mortel » où les colons « ne prospèrent pas » (04 l.9) ; tout le monde y
vient pour l'or, le savoir et les artefacts des ruines (04 l.7, l.13). Ses colonies ne sont qu'une puissance parmi une
douzaine, et à notre lecture la plus fragile : la plupart ne survivent pas à leurs
expéditions (86 l.9).

## Le grand cycle

Le livre décrit l'économie qui fait tourner le continent (20 l.5-15) : le Vieux Monde envoie hommes, navires, armes
et acier ; ils vont dans la jungle arracher les trésors des cités ; le butin repart vers les princes du sud et les
banques d'Altdorf et de Marienbourg, qui renvoient d'autres hommes. « Les chances sont maigres, mais comme tous les
grands jeux de hasard, elles paient juste assez pour tenter, juste assez pour détruire. » Et Skeggi est la tique posée
sur la veine : chaque navire s'y arrête, chaque explorateur y achète son équipement, et les marchands s'arrangent pour
qu'il n'en reparte pas, ou reparte ruiné, en lui vendant au besoin du répulsif à Sang-froid et des manuels de
conversation saurienne (20 l.9-13).

C'est la boucle de la Lustrie, et chaque strate y a sa place : l'aventurier part et revient, ceux qui font vivre
l'équipent et le dépouillent, ceux qui dirigent le financent, le taxent et en subissent les représailles. **Le jeu de
la Lustrie, c'est ce cycle, vu de la place qu'on y occupe.**

## La terre

| Ce qui la compose | Ce qu'elle fait au jeu | Réfs |
|---|---|---|
| **La jungle**, plus des quatre cinquièmes du continent, enchantée, « en partie sapiente, et personnellement vindicative » | ralentit, épuise, cache, égare ; se referme sur ce qu'on a déboisé | 05 l.35-45 ; 22 l.9 ; 87 l.89-91 |
| **Les côtes brûlantes** | typhons, raz-de-marée, monstres marins, pirates | 05 l.57-71 |
| **L'Épine de Sotek** | volcans, glaciers, un seul col gardé, le Gouffre du Condor | 05 l.73-77 |
| **Les fleuves**, Amaxon et Qurvesa | les seules vraies routes vers l'intérieur | 05 l.79-81 ; 83 l.129-157 |
| **Les marais**, dont les marais aux Piranhas | parasites, gaz, crocodiles ; une Étape de plus | 05 l.83-91 ; 83 l.11 |
| **Les plaines de Culchan**, au sud | plus sûres, sauf les bêtes et les patrouilles | 05 l.93-97 |
| **Le climat et ses deux saisons** | la saison sèche pour explorer et razzier, celle des crues pour les tempêtes et les fleuves dans les arbres | 05 l.21-33 ; 83 l.19-60 |
| **Les maladies, la flore, les bêtes** | ce qui tue le plus ; aussi ce qui se chasse et se vend | 68-79 ; parts de monstre, 85 |
| **Les sortilèges anciens** | égarent qui veut retrouver un lieu ; une ruine trouvée se perd si on ne la cartographie pas | 05 l.9-19 ; 83 l.82-85 |
| **Les routes, tunnels et canaux des Lézards** | des voies droites le long de la Toile, des galeries sous la jungle, des canaux où les Kroxigors poussent les radeaux : des raccourcis pour qui les trouve, et des lieux où l'on croise un Slann et sa garde | 65 l.29-49 |
| **Les Lieux de pouvoir** et la Toile géomantique | trésors et savoir, gardés, et dont le pillage déchaîne les Lézards | 10-15 |

## La mer

Tout se relie par mer : les colonies sont côtières (86 l.70), le commerce suit le gazetteer des ports (86 l.52-64) et
les règles de *Mer des Griffes* (MDG 15 l.309-402), les pirates, les naufrages de Harkon et l'Arche noire de Lokhir passent par là.
Navires, équipages, voyage et combat en mer viennent de MDG, et le combat naval est **au noyau**, partiel (#6523). Au large, le
**Vieux Monde** est un lieu hors carte qu'on atteint par navire : on y vend aux acheteurs qui paient le mieux (85 :
sorciers impériaux, Zoo impérial), on y trouve un mécène, des renforts, des lettres (87 l.129-131), et on y rentre
riche (04 l.13 ; « Sail away home », 81 l.61). « Sur dix hommes envoyés à l'ouest, deux se perdent en mer, deux dans
les rues de Skeggi, et cinq dans la jungle » (22 l.5).

**Les ports du livre** (86 l.56-62) :

| Port | Taille | Richesse | Produit | Demande |
|---|---|---|---|---|
| Skeggi | 2 | 3 | or lustrien, bois, commerce | armes, grain |
| Citadelle du Crépuscule | 2 | 2 | pièces de navire, commerce | bois |
| Port Reaver | 2 | 2 | or lustrien, bois | armes, pièces de navire |
| Swamp Town | 1 | 1 | poteries, bois | grain |
| Santa Magritta | 2 | 2 | bois, commerce | armes, grain |

Une colonie neuve commence à Taille 1 et Richesse 1 et produit du bois ; cinq structures font Taille 2, une Réputation
établie fait Richesse 2 (86 l.64).

## Les puissances

| Puissance | Ce qu'elle veut | Ce qu'elle fait | Avec elle ou contre elle | Réfs |
|---|---|---|---|---|
| **Les Slann et les cités-temples** (Tlaxtlan, Itza, Xlanhuapec, Huatl en reconstruction…) | le Grand Plan des Anciens | gardent les sites, épient, punissent le pillage à la mesure du vol, peuvent raser une colonie entière | interprète, oracle, émissaire ; ou pilleur pourchassé | 41 ; 44 l.21-23 ; 54 l.43 ; 85 ; 87 l.13-15 |
| **Hexoatl**, la cité-temple de l'isthme, à quelques centaines de milles de Skeggi | chasser les sang-chaud du continent | son Slann, Mazdamundi, a déjà rasé bien des colonies ; ses Lézards vénèrent Chotec et tolèrent encore moins les intrus | la menace la plus proche | 17 l.29 ; 18 l.43 ; 84 l.38 |
| **Le réseau des Lézards** : communes, camps de Skinks, bandes nomades, sanctuaires | servir leur cité | chassent, patrouillent, paient tribut aux cités, portent les messages | le premier contact, le plus fréquent | 65 l.9-35 |
| **Les cités en ruine** (Pahuax, Tlax, Xahutec, Quetza…) | — | le terrain des expéditions et des trésors | les piller | 42 ; 84-85 |
| **Skeggi**, Norses | survivre, piller, commercer | vend l'équipement, ruine les naïfs, prie le Chaos | s'y établir, y monter | 16-22 ; 19 l.9-19 |
| **Port Reaver, Swamp Town, Santa Magritta** | tenir, s'enrichir | tribut, procès, piraterie | marchés, refuges, rivaux | 23 ; 86 l.56-62 |
| **Les Hauts Elfes** de la Citadelle du Crépuscule et des avant-postes | garder les routes de mer et les sites de la Grande Garde | inspectent, confinent les étrangers, interdisent le commerce des artefacts | servir l'Amiral ; ou contrebande | 34-36 ; 35 l.143, l.171 |
| **Les Elfes noirs** de Lokhir Fellheart | butin, esclaves | razzias sur les côtes et les cités, marchés d'esclaves de Karond Kar | être capturé et s'évader ; s'allier ; les combattre | 39 l.5-9, l.49 ; 08 l.27 |
| **La Côte des Vampires**, Harkon | ouvrir l'intérieur, détruire Axlotl | provoque des naufrages, recrute les morts, rassemble des objets de pouvoir | lui échapper, l'affronter, ou lui servir | 28-33 ; 29 l.25-39 |
| **Le clan Pestilens**, Lord Skrolk | reprendre Quetza | creuse et répare les galeries sous les ruines | le découvrir, l'arrêter, ou piller ce qu'il a laissé | 24-27 ; 25 l.29-35 |
| **Les Orques sauvages et les Gobelins des forêts** | la guerre | tribus de jungle, souvent détruites par les Lézards | le combat | 08 l.43 ; 78 l.11-30 |
| **Les Amazones** | garder le Sanctuaire de Rigg | chassent Lézards et Vieux-Mondiens | une énigme | 54 l.53 |
| **Les cultes du Chaos** | la corruption | à Skeggi même, et dans la jungle (le culte de Nurgle de la Jungle rampante) | les débusquer ou y tomber | 19 ; 81 l.74, l.80 |
| **Ceux qui ont quitté les colonies** : les Skinkens, humains et elfes qui imitent les Lézards pour survivre ; la mission myrmidienne des Enfants du Soleil couchant, qui veut convertir le continent ; les goules de Darien's Folly | survivre, convertir, se nourrir | des lieux autour de Skeggi (le Cast Away à une journée, Darien's Folly à quatre-vingts milles au nord), avec leurs accroches d'aventure | les rejoindre, les sauver, les fuir | 22 l.19-41 |
| **Les compagnies d'expédition** de toutes ces puissances | le butin | partent, se devancent, pillent, rentrent ou meurent | s'y engager, les monter, les financer | 84 l.29 ; 86 l.19 ; 87 l.85-95 ; 88 l.70-87 |

Leurs conflits du livre se jouent sans le personnage : Harkon contre Axlotl, Skrolk sous Quetza, Lokhir contre la
Citadelle. Il en voit les effets : un navire qui ne rentre pas, une colonie rasée, une rumeur, une annonce.

## La loi

Chaque puissance a la sienne : les Vakts de Skeggi et un roi contesté (18), les querelles et la législation sans fin
de Swamp Town (23 l.11-13), la justice d'officiers de la Citadelle (35 l.47-53). Le Guet et la justice des règles
(DSLF 083-096) s'y appliquent.

## Qui peut-on être

- **Les peuples du livre** : Humain du Vieux Monde, Norse, Nain, Halfling, Haut Elfe, Elfe sylvain (82 l.36-114) ;
  l'Ogre (82 l.370-382, règles dans *Archives de l'Empire II*) ; le Skink (67).
- **Les carrières** : les 60 carrières du Livre de base que garde la table lustrienne, les côtières de la *Mer des
  Griffes*, et les quatre du continent (tableau ci-dessous). Leur employeur, leur place et leur travail, carrière par
  carrière : [`carrieres.md`](carrieres.md).
- **Les autres races**, sans carrières au livre (Saurus, Kroxigor, Elfe noir, Orque sauvage, Skaven, mort-vivant,
  Amazone) : chacune a son plan d'évolution, par carrières ou par gabarits de créature (§ 3).
- **Où l'on commence** se tire de la race, de l'ethnie et de la carrière (§ 3) : le Norse naît à Skeggi, le colon du
  Vieux Monde y débarque, le Haut Elfe sert à la Citadelle, le Skink sort d'un camp de sa cité, le naufragé se
  réveille sur une plage (81 l.47-63), l'Orque dans sa tribu, le Skaven dans les galeries de Quetza.
- **Les cadres de départ** du livre (81), chacun avec ses Ambitions : *Colonial Settlement* (débarquer dans une colonie
  ou en fonder une), *Voyage of Discovery* (apprendre et rentrer), *Shipwrecked* (naufragé), *Call of the Old Ones*
  (appelé par les Slann sans le savoir). Et le **fondateur**, avec sa dotation en navires, hommes, ressources et colons
  en valeur d'**adaptation**, ouvert seulement à qui a le rang d'en être chargé.

**Les quatre carrières du continent dans la boucle.** Aucune n'est une strate : chacune fait traverser les strates à
mesure qu'on monte ses échelons (82 l.124-468).

| Carrière | Échelons | Où elle joue dans la boucle |
|---|---|---|
| **Survivaliste** | Subsistant (Bronze 1), Survivaliste (Bronze 4), Murmure des bêtes (Bronze 5), Instructeur (Argent 3) | naît du naufrage ou de l'expédition perdue : « chaque colonie est jonchée d'âmes perdues revenues seules » ; puis vend son savoir aux expéditions comme guide ; finit par former les nouveaux venus en ville (82 l.350-369) |
| **Défricheur** (*Trailblazer*) | Pionnier (Bronze 3), Défricheur (Argent 1), Meneur d'allure (Argent 2), Chef d'expédition (Or 1) | part seul, revient avec quelque chose de valeur, trouve un mécène, mène l'avant-garde, puis commande une expédition entière : d'aventurier à dirigeant (82 l.444-467). C'est aussi la carrière des chefs des compagnies de l'IA |
| **Interprète** | Traducteur (Bronze 4), Interprète (Argent 1), Polyglotte (Argent 3), Polymathe (Argent 5) | se loue aux expéditions et dans les ports, remplace le Juriste (82 l.202-206) ; à notre lecture, c'est à lui de marchander avec l'armée de Lézards venue reprendre son trésor (84 l.48) et lit les glyphes des Lézards, qu'on écrit mieux qu'on ne les parle (82 l.192-199) |
| **Oracle** | Visionnaire (Bronze 2), Oracle (Bronze 5), Prêtre des Anciens (Argent 2), Polymathe (Argent 5) | reçoit des visions et enquête sur les violations du Grand Plan (82 l.208-223) : ses affaires lui viennent des Slann, comme le cadre *Call of the Old Ones* (81 l.65-81) ; il fait le lien avec la puissance des Lézards (82 l.276-281) |

**Les places de Skeggi** (18, 19, 21, 86 l.19). Le détail par carrière est dans le tableau des carrières.

| Métier | Sa place | Son travail |
|---|---|---|
| Soldat | une des trois Vakts : la palissade de la Veslvakt, la palissade et le port de la Dodvakt, la Jarlvakt du roi | garde, patrouille, défense de la ville |
| Marin, débardeur | le port de la Dodvakt, la Playa | charger, décharger, prendre la mer |
| Porteur, rat des quais | la Playa, où « tout arrivant pose d'abord le pied » | porter les bagages des arrivants, de gré ou de force (21) |
| Guide, garde du corps, équipementier | les « handlers », dans le quartier des étrangers et celui des explorateurs ; entre les deux, la rue des plaisirs du Rauður (21 l.85-87) | loger, équiper (et dépouiller) et escorter les visiteurs (18 ; 20 l.11-13) |
| Défricheur, mercenaire | la tour d'Eriksson, le cairn du fondateur, où l'on ajoute une pierre à chaque départ (21 l.77-79) | se faire engager pour une expédition (21 l.81) |
| Prêtre, vitki | le Godspile (19 l.17 ; 86 l.19) | servir les dieux et les rois, vendre des visions (18 ; 20 l.23) |
| Aubergiste, serveur, saltimbanque | l'Eureka, à mi-hauteur de la Stockade | servir, divertir, écouter |
| Négociant de thralls (carrière Marchand, premier niveau Négociant, LDB 08 l.413) | Keðja Nes | garder et vendre les thralls (21 l.69-71) ; une des puissances de Skeggi, que les jakkers de ses rues peuvent appuyer (18 l.19) |
| Thrall | Keðja Nes, puis la maison de son maître | porter, défricher, servir ; s'évader sur un navire (18 l.21) |
| Jakker, sterk | les rues de son quartier, qu'il tient en seigneur | racketter, protéger, se battre (18) |
| Fermier, laboureur | les dix fermes | nourrir la ville, servir un jakker |
| Roi, jarl | le Highholt, sur la colline du Roi | tenir les trois Vakts, rester roi (18) |

Et à une journée à l'ouest, au bord du lac, **le Cast Away** : une taverne-hôtel où l'on loue des canots taillés dans
des cosses géantes, des radeaux et même des vapeurs, et où échouent les déserteurs des expéditions, poursuivis par les
hommes de main de leurs chefs (22 l.11-17). C'est le vrai point de départ de l'intérieur, et le refuge de qui a
déserté.

## Les vies de la Lustrie

Chaque vie est une manière d'occuper une place dans le grand cycle. Toutes suivent la partie I ; ce qui suit dit ce
qui les distingue.

### L'aventurier

C'est la vie pour laquelle le livre est écrit : « tôt ou tard », tout personnage part en expédition, « une épreuve à
laquelle peu survivent » (83 l.5).

Elle débarque avec une Ambition courte, trouver une carte vers Huatl (81 l.20). Elle s'équipe dans une ville qui ruine
les naïfs (20), achète une carte récente ou une fausse, cherche une compagnie au tableau des annonces ou monte la
sienne : deux Hommes de main à gages, un porteur, un interprète. Elle part par le Cast Away ou par la côte, voyage par
Étapes, arrive, prend, paie, rentre (§ 9). Au retour, elle vend au receleur de Skeggi ou garde la plaque sacrée pour
un mage elfe ; elle rembourse la Faveur du guide qui l'a sortie des marais ; elle enterre ses morts ou ajoute leur
pierre au cairn.

**La fin** : elle meurt dans la jungle, ou devient Chef d'expédition (Or 1, 82 l.426) et passe chez ceux qui dirigent ;
avec une Ambition longue accomplie, comme voler le Cimeterre du Soleil resplendissant (81 l.26), elle peut se
retirer.

### Le négociant

Il vit du cycle sans entrer dans la jungle. Il achète l'équipement au Vieux Monde et le revend à Skeggi, rachète le
butin aux aventuriers et le revend à qui en a l'usage, charge du bois à Port Reaver pour la Citadelle qui en manque
(86 l.56-62). Son risque est la mer : pirates, Elfes noirs, naufrages ; et la loi : les Hauts Elfes interdisent le
commerce des artefacts (35 l.171), même si le capitaine du port se laisse acheter (35 l.143), la Marine traite en pirate qui accoste à Port Reaver (23 l.9). Il monte de
Négociant à Prince marchand (LDB 08 l.387-439), arme un navire, puis une flottille, puis finance les expéditions des
autres (88 l.70-87 ; à Skeggi, par contrat, M2). Sa tentation : la contrebande, le faux, et les thralls.

### Le fondateur

Réfs : Lustria 86 à 88.

**L'arrivée.** Deux navires, des hommes, des vivres, des colons et un mécène (dotation d'**adaptation**). Une plage, la
jungle. Une colonie neuve commence à Taille 1 et Richesse 1, sans structure, et produit d'ordinaire du bois (86 l.64).

**Les premières semaines.** Il affecte ses gens : déboiser pour le Bois, bâtir, garder la frontière, rationner (88).
Chaque structure demande son Bois : 100 pour une ferme, 80 pour une fortification, 150 pour un port, un lieu de culte
ou une taverne, 200 pour un Capitole (86). Les fermes nourrissent les autres structures : s'il en manque, des
structures se vident (86 l.30). Le bois et la nourriture s'importent ou s'exportent, à perte (86 l.32-40). La jungle
repousse (87 l.89-91).

**Attirer.** Chaque structure bâtie attire des explorateurs venus d'autres colonies, « prêts à l'occuper ou à la
fréquenter » (88 l.39) : les premiers aventuriers, marchands et artisans arrivent d'eux-mêmes. Il placarde ses
annonces, accorde des licences, confie ses structures à des Entreprises. Un port ouvre le commerce (86 l.74).

**Les menaces.** Les Skinks viennent « commercer », en vérité épier (44 l.21-23). Un pillage de ses colons fait venir
une armée (85). Les pirates proposent leur « protection » (87 l.31). La Ruine des cités annonce la fin de la colonie
au tirage suivant (87 l.13-15).

**Diriger.** Cinq structures font Taille 2 ; trois ports, lieux de culte ou tavernes font la Réputation établie,
Richesse 2, et ouvrent le Capitole (86 l.64, l.92-98). Le Capitole protège du rang et de ses devoirs quand le chef est un personnage, un allié ou un homme de paille, et
ouvre le financement d'expéditions ; perdre la Réputation établie le livre aux rivaux (86 l.98-100). Le fondateur peut alors se retirer :
sa colonie reste un lieu du monde, et peut-être la ville de départ de la vie suivante.

### Le jakker

Pour beaucoup, la rue est le seul moyen de vivre. À Skeggi, le pouvoir passe par les *jakkers* : des bandes de six à
deux douzaines, menées par un *sterk* et ses fidèles, chacune « seigneur » de son quartier, servie par des laboureurs
et des thralls (18). Le mendiant de la Playa s'y loue comme homme de main ; il racle, protège, se bat contre la bande
voisine ; les Vakts l'appellent en renfort sans pouvoir l'y obliger (18). S'il survit, il devient fidèle du sterk, puis
sterk à son tour, et tient sa rue : le gang (DSLF 056-061 ; ADE3, Entreprise *Criminal Gang*). Les négociants et les
« handlers » ont besoin des jakkers de leurs rues (18 l.19) : la bande se loue aussi aux puissances qui ne se battent
pas.

### Le pirate

Réfs : Lustria, et MDG pour la mer.

**La carrière.** Le Naufrageur des côtes : Pilleur d'épaves, Naufrageur, Pirate, puis Capitaine pirate, de Bronze 2 à
Argent 2 (MDG 09 l.343-415). Ou le Marin qui tourne mal, du Mousse au Bosco (MDG 09 l.255-315).

**Le port.** Port Reaver vit sous la loi pirate : son Capitaine en chef est toujours un pirate retiré, et tout navire
sans couleurs pirates est refoulé ou coulé (23 l.7). Qui y accoste paie un lourd tribut sur sa cale, et devient pirate
aux yeux de la Marine impériale (23 l.9). Swamp Town, fondée par des déçus de Port Reaver, rêve d'une « justice des
mers » : tribunal de bord, parts de prise, capitaine élu (23 l.11).

**L'équipage.** Il suit le code sartosien, ses parts, ses votes et ses duels (MDG 09 l.438-456), et son Moral se joue
chaque semaine (MDG 14 l.133-146).

**La proie et les prédateurs.** Les marchands entre les colonies, les navires qui rentrent au Vieux Monde chargés d'or
lustrien ; contre lui, les marines, les patrouilles de la Citadelle, l'Arche noire de Lokhir, les monstres marins (05
l.61), et la Côte des Vampires, où Harkon recrute les noyés (05 l.65 ; la Brine Wife, 33). Le pirate prie Stromfels
plutôt que Manann (MDG 11 l.27-29) ; dans le désespoir, on pactise avec pire (MDG 15 l.91-94).

**La fin** : la corde de la Marine, l'équipage noyé de Harkon, ou la retraite, qui mène à diriger Port Reaver (23 l.7).

### Le naufragé

Il n'a rien choisi (81 l.47-63). Il commence sur une plage, avec ce qu'il a sauvé de l'épave, parmi des gens qu'il
n'aurait jamais fréquentés au Vieux Monde. Ses premières Ambitions sont celles du livre : récupérer ses affaires dans
l'épave, défricher un camp sur la plage, survivre jusqu'à Swamp Town (81 l.53-57). C'est la vie du Survivaliste, et
celle qui apprend le jeu par la terre avant les gens.

### L'appelé des Anciens

Il croit venir pour la gloire, la foi ou le hasard ; en vérité, les Slann l'ont choisi et l'ont fait venir (81
l.65-69). Ses affaires lui viennent de visions, et ses Ambitions du livre : trouver la source des visions, arrêter
l'invocation de Matanugrek, ou briser le lien et fuir (81 l.71-80). C'est la vie de l'Oracle, et la seule qui donne
accès au point de vue des Lézards. Le livre recommande de garder le secret du cadre en jeu sans le cacher au joueur
(81 l.69) : le jeu le dira au départ.

### Le thrall

Ce n'est pas une vie qu'on choisit au départ, c'est un état où l'on tombe (§ 10). Mais c'est un état jouable : servir,
porter, défricher, attendre une occasion ; un ami peut vous racheter, un navire peut vous emmener, une révolte peut
naître sur Keðja Nes, que le livre dit possible en quelques mois si quelqu'un l'organise (21 l.71).

## Les crises du continent

La Ruine des cités (87 l.13-15), Harkon qui marche sur Axlotl (29 l.25-39), Skrolk qui rouvre Quetza (25 l.29-35),
l'invocation de Matanugrek (81 l.80), les razzias de Lokhir (39), la révolte des thralls de Skeggi (21 l.71). Chacune
s'annonce, et se joue sans le joueur s'il ne s'en mêle pas.

**La colère des Slann est la plus grande menace.** Le livre en donne les précédents : pendant que les Slann dormaient, un Astromancien skink arracha seul une
comète au ciel et rasa Quetza avec l'armée skaven qui l'occupait (25 l.27) ; une décharge de magie anéantit l'armée de
Harkon devant une porte de Huatl (32 l.13) ; Mazdamundi a déjà rasé bien des colonies (18 l.43). Le livre en fait un Événement : deux structures détruites, puis la colonie entière au tirage
suivant, sauf si l'on passe l'aventure à dresser des défenses magiques, à négocier avec les Slann, ou à tuer le
Mage-Prêtre responsable (87 l.13-15). **Proposition** : la règle reste celle-là, mais ce qui la déclenche n'est plus
seulement le hasard : les griefs (§ 2) la rendent plus probable. Elle s'annonce par des signes (les visions de l'oracle ; la réponse des Lézards au pillage des
temples, 54 l.43) ; on peut aussi la prévenir en rendant ce qu'on a pris. Une colonie rasée disparaît de la carte, avec ce qu'on y possédait.

## Une semaine en Lustrie, vue de trois places

Ce qui suit n'est pas du contenu à écrire : c'est ce que les règles ci-dessus doivent produire seules.

**L'aventurière.** Lundi, elle débarque à la Playa ; un porteur lui prend son sac de force et le lui revend. Elle loge
au quartier des étrangers, achète une carte de Huatl à un vitki qui la lui jure récente. Le tableau de la tour
d'Eriksson cherche des bras pour une compagnie qui part vers les ruines de Pahuax ; elle s'y engage à gages, sous un
Chef d'expédition PNJ dont l'Ambition est de rentrer riche à Marienbourg. Samedi, la compagnie part par le Cast Away.

**Le sterk.** La même semaine, le roi lève des hommes pour la Dodvakt : des thralls se sont évadés sur un navire. Le
sterk loue sa bande au négociant qui les a perdus, contre une Faveur Majeure. Une bande rivale lorgne sa rue pendant
qu'il patrouille le port. Dimanche, il apprend qu'une stèle est arrivée en ville, vendue sous le manteau par un
receleur : il sait ce qui vient ensuite, et le roi ne le sait pas encore.

**Le fondateur d'une colonie voisine.** Ses fermes ne suffisent pas : il importe de la nourriture à dix couronnes la
ferme, et placarde une annonce pour des défricheurs. Un émissaire skink vient « commercer ». Il finance à vingt
couronnes l'expédition d'un défricheur ambitieux vers Pahuax, la même que celle où s'est engagée l'aventurière.
Comme l'expédition est suivie, elle lui paie sa part du butin, au contrat (M2) ; si elle rapporte une stèle et qu'il
la garde, l'armée des Lézards viendra à sa colonie (85 l.51).

Trois places, une seule semaine, une seule expédition, et chacun la vit à sa manière. C'est la vision.

## Ce que Lustrie garde de Grisefosse

Lustrie et Grisefosse se séparent. Grisefosse reste le roguelite du Vieux Monde. Lustrie en garde l'expérience : le
chef de compagnie qui part piller avec ses Hommes de main, en cadence automatique (§ 5, § 8), c'est la partie de
Grisefosse jouée par un seul personnage ; ses bâtiments deviennent des structures tenues par des Entreprises (§ 4).

## Ses jalons

Chaque jalon construit ce que son contenu demande des parties I et II, et rien d'autre.

**0. La tranche.** Solo, en 5e, mesurée d'abord sans écran (l'hôte texte joue le noyau), puis jouée dans l'hôte
2D (`pions`) sur la maquette validée du carnet et du tableau d'annonces (laurent, 2026-12-17, verbatim : « On reste sur l hôte 2D » (courrier sur #7024 et #7025)).

- **Le contenu** : un Skeggi réduit (la Playa, la tour d'Eriksson, l'Eureka, la Dodvakt et sa garnison) ; le Cast
  Away ; une ruine, Pahuax, la Cité de cendres, que les Caméléons fouillent pour Hexoatl (42 l.7-11), avec sa
  distance en Étapes, sa rangée de la table 84, ses gardes et son butin en valeurs d'**adaptation** ; une puissance à
  griefs, le réseau skink d'Hexoatl ; deux compagnies rivales menées par des Défricheurs ; un sterk et sa bande ; un
  négociant qui prête et finance ; les navires de chaque semaine.
- **Une vie jouable**, l'aventurier, et **six carrières** : Soldat (combattre), Garde (garder, escorter), Éclaireur
  (voyager, guider, cartographier), Pilleur de tombes (se faufiler, prendre), Médecin (soigner), Défricheur (diriger
  une expédition). Les cinq premières ont leur forme 5e au noyau ; le Défricheur, carrière d'un supplément, est offert
  tel quel sous le cœur 5e (CRB 116 l.7). Les autres gens de la tranche sont des PNJ.
- **Ce qu'on construit**, et rien d'autre :

| Système | Existe | À construire dans la tranche | Prérequis |
|---|---|---|---|
| Calendrier, semaine, mois (M1) | tour de campagne | le pas d'une semaine, l'entre-deux mensuel à poste | #5221 |
| Compagnie résumée (M2) | compagnies de l'IA, Étapes, sites, financement | l'expédition hors scène, l'issue d'une rixe hors scène, l'oubli | #5214 (clos) |
| Buts de l'IA (M3) | quatre buts de guerre | explorer, commercer, servir ; but tiré de l'Ambition | |
| Puissance et griefs (§ 2, M3) | attitude entre factions | l'état, le grief qui suit l'objet, la réponse | |
| Contrats et emploi (M4, § 4) | offre de lieu, objectifs à drapeaux | le preneur, la fabrique, le prix, le lien d'emploi | #5064 |
| Rumeurs, cartes, brouillard (M6) | drapeaux de lieu, rumeurs commerciales | la rumeur datée qui voyage, la carte objet, les drapeaux par compagnie | |
| Journal des causes (M6) | journal | la cause de chaque fait | |
| Ambitions à conditions (§ 6) | barèmes de PX | le catalogue des conditions, la validation par le jeu | |
| Verbes des six carrières (§ 4) | combat, voyage, soins | garder, se faufiler, diriger | |

  Hors de la tranche : la dette et le thrall, le rejeu, la coop, la langue, les combats au-delà du tactique, la
  succession, la loi.
- **Le critère d'acceptation**, sous vingt graines, sans joueur, dix mois simulés. Bornes de départ (**maison**),
  réglées à la première mesure :
  - au journal, sous au moins seize graines sur vingt : une compagnie rivale part pour Pahuax et en rentre ou y
    meurt ; un contrat naît d'un besoin et une compagnie de l'IA le remplit ; un objet pris à Pahuax et revendu
    déplace le grief vers son acheteur, et la réponse des Lézards l'atteint ; chacun de ces faits a sa cause au
    journal ;
  - sous les vingt : entre trois et douze compagnies actives ; au plus quarante PNJ nommés à Skeggi ; l'or total entre
    la moitié et le double de celui du départ ; au moins trois expéditions parties et une rentrée ; dix mois simulés en
    moins d'une minute ; une sauvegarde de moins de deux mégaoctets ;
  - puis, joué : un aventurier débarque à la Playa, prend un contrat au tableau de la tour d'Eriksson, part avec une
    compagnie, rentre ou meurt, et voit sur son carnet une étape de son Ambition franchie par le jeu.

1. **L'isthme.** La terre de l'isthme et ses saisons ; Skeggi entier et le Cast Away en scène ; Port Reaver et Swamp
   Town ; les ruines voisines ; Hexoatl et son réseau, les Elfes noirs et les Orques en puissances actives. La loi
   des Vakts et le Guet ; la dette et le thrall ; le rejeu. Jouables de bout en bout : l'aventurier, le négociant, le
   jakker et son gang, le pirate depuis Port Reaver. Les carrières offertes sont celles qui ont leur place à Skeggi,
   chacune avec sa place, sa paie et une affaire de travail (§ 4). L'aventurière et le sterk de la semaine à trois
   places doivent se produire seuls.
2. **Fonder et diriger.** Le fondateur, la colonie qui naît, vit, attire et meurt ; le Capitole et sa chute ; le
   financement d'expéditions par contrat, faute de Capitole accessible à Skeggi (86 l.19) ; les Entreprises et les
   licences. La semaine à trois places doit se produire seule, fondateur compris.
3. **D'autres naissances.** Le naufragé, l'appelé des Anciens, le Haut Elfe, le Skink, l'Ogre, puis les races sans
   carrières, chacune avec son plan d'évolution (§ 3).
4. **Tout le continent.** Tlaxtlan, la Citadelle, la Côte des Vampires, Quetza, Huatl, le sud, les plaines, les
   Amazones, et leurs crises.

# Partie IV. Les autres théâtres

| Théâtre | Échelle | La terre | Les puissances | Le grand cycle |
|---|---|---|---|---|
| **Chroniques** (#5580) | une province, le Reikland, puis l'Empire | routes, fleuves, forêts, saisons | seigneurs, villes, compagnies de factions rivales | le monde qui joue seul, observé sans siège |
| **Ubersreik** (#5993) | une ville | quartiers, rues, rempart | gangs, Guet, guildes, puissances de la ville | la ville : Entreprise, gang, Contacts, Guet et justice |
| **Lustrie** | un continent | jungle, côtes, mer, montagnes, fleuves | colonies, cités-temples, Elfes, morts, Skavens, Orques | partir, piller, vendre, payer |

Ce qu'un théâtre apprend sert les deux autres : le gang d'Ubersreik vit dans les ruelles de Skeggi, l'expédition de
Lustrie suit les règles de voyage du Reikland, le monde qui joue seul de Chroniques est celui qui tourne autour du
joueur en Lustrie. **Proposition**, à creuser : les théâtres sont des régions d'un même monde, reliées par la mer ; un
personnage peut s'embarquer à Marienbourg et débarquer à Skeggi, avec sa bourse, ses Faveurs et ses ennemis.

# Partie V. Ce qu'il reste à creuser, et ce que le jeu ne fera pas

**Pistes ouvertes** :
- la mesure de l'amitié et de la trahison d'un compagnon (§ 5) ;
- la table Motivation vers actes reconnus (§ 6) ;
- la fiabilité d'une carte et la façon dont la jungle la rend fausse (§ 7) ;
- le grief : comment il se mesure, s'oublie, et à quelle vitesse il mûrit en armée (§ 2) ;
- le combat de seize à une cinquantaine par camp (M8) ;
- les théâtres reliés par la mer (partie IV) ;
- la Haute Magie (53) et l'arsenal elfique (38), comme butin et comme voie de personnage.

**Valeurs maison** (règles que les livres taisent) : les tables des personnages appliquées aux PNJ (M2) ; le moteur
des puissances, ses griefs et l'ordre de ses choix (§ 2, M3) ; la durée d'une Étape, l'Événement mensuel d'un lieu et
le pas mensuel d'une puissance (M1) ; le budget de la simulation (M2) ; le prix d'un contrat (M4) ; le défaut de
paiement en Lustrie (M5) ; la paie à poste et l'entre-deux mensuel (M1) ; l'issue d'une rixe hors scène (M2) ; les
seuils d'échelle de combat (M8) ; les bornes du critère du jalon 0 ; la succession (M9) ; le plan d'évolution de chaque race sans carrières, et le prix en PX
d'un gabarit (§ 3) ; le thrall pour l'endetté insolvable (§ 10, M5) ; l'amitié d'un compagnon (§ 5) ; la Motivation (§ 6) ;
l'arrivée des colons selon l'attrait d'une colonie ; le gouvernement d'une colonie ; le salaire dans une Entreprise.

**Valeurs d'adaptation** (contenu que les livres taisent) : la dotation du fondateur ; le prix d'un thrall ; Santa
Magritta au-delà de sa ligne du gazetteer ; les prix du commerce avec les Lézards ; la carte du continent et ses
distances ; une marine du Vieux Monde en Lustrie.

**Ce que le jeu ne fera pas** :
- simuler chaque habitant hors écran : la foule est un chiffre (M2) ;
- donner au joueur la diplomatie d'une puissance au-dessus de son rang ;
- bâtir librement : on bâtit les structures que les livres décrivent ;
- faire jouer un Slann ;
- doser les crises selon la force du joueur ;
- écrire des quêtes à la main au-delà des accroches des livres ;
- faire varier les prix hors des règles de commerce des livres.
