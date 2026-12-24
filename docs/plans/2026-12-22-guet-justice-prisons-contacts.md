# Le Guet, le procès, la prison, les Contacts (MyEdO/game#7420)

Ticket: #7420

Atlas : `docs/raw/4e/justice.md` (DSLF 082 à 097, LDB 04 l.32-38), `docs/raw/4e/contacts.md` (DSLF 040 à 055),
`docs/raw/4e/crime-organise.md` (gang). Lieux : BI 03 à 05 (Ubersreik).

## Cadrage

Verbatims de laurent (2026-12-22, fil « Construire les gangs du jeu ») :

1. « Donc tu n as pas fini. Je parle surtout du premier point » (Contacts, avocats du gang, Guet corrompu).
2. « Mettre ça en place va être un sacré plus pour Ubersreik et chronique si les IA qui ne cherchent pas la destruction de
   la civilisation agissent (dans l ombre ou ouvertement) et que le guet fasse des prisonniers avec procès ».
3. « Et donc aussi des prisons ».

- **But réel** : le crime a des suites. Un héros, ou un membre d'une compagnie de l'IA, pris par le Guet est jugé, puni,
  détenu, et peut s'évader ; les factions du crime agissent chaque tour, cachées ou au grand jour ; un gang donne ses
  Contacts et son avocat.
- **Critère de fini** : (a) un parcours de noyau d'Ubersreik, déterministe à graine, où des délits se commettent et des
  membres sont pris, jugés, détenus, rendus ; (b) un parcours d'interlude où un héros est pris, jugé, détenu, évadé ;
  (c) un Contact établi, qui évolue et rend son service.
- **Ne change pas** : aucun écran neuf (séquence de jets, carte, journal) ; les factions sans délits (cultes, hommes-bêtes,
  gobelins) se battent comme avant et ne sont jamais jugées.
- **Irréversible** : rien.

## Modèle

Deux juges neufs ont relu la première version le 2026-12-22 (plan, audit du neuf). Ce qui suit en tient compte.

**Le casier** (`Combatant.casier`) : `delit`, celui dont le personnage répond (gravité `mineur | modere | grave | odieux`,
`flagrant`, commis au grand jour, 084 l.37-39), `condamnations`, ce qui fait la récidive (085 l.11), et `horsLaLoi`, les
lieux qui l'ont mis hors la loi (097 l.17). La Condition `casier` le lit.

**Le détenu a une troisième place** : `EtatDeJeu.detenus`, ni `party` ni une réserve. `{ heros, compagnie (d'origine),
lieu, depuis, terme?, amende?, ensuite? }`. Tout lecteur d'une réserve l'exclut par construction ; `placeDuHeros` rend
`ou: 'geole'`, que chaque lecteur traite à la compilation ; `herosPlaces` et `touchActors` le couvrent. Deux peines se
purgent l'une après l'autre (`ensuite`).

**Les ops** : `delit` (gravité, flagrance), `delitSolde` (`ignore`, `coupable`, `acquitte`), `horsLaLoi`, `emprisonner`
(`geole`, et un `terme` : des `jours` avec les ops `puis` jouées à leur bout, ou une `amende` ; sans terme, à vie),
`liberer`, `confisquer`, `blessureCritique`, `tirageCommun` et `rangeeDeTable` (une table d'une seule rangée partage une suite entre plusieurs).

**Le terme** passe par la file `scheduledEffects` : l'entrée porte le détenu, et tout changement de sa détention la retire.

**La procédure est de la donnée** (`tables.json`), des Flows que joue `jouerLaRangee` ; aucun code ne la récite :

1. `presence-du-guet`, D10 plus la présence du Guet au lieu (`MapPlace.presenceDuGuet`, 084 l.15-33). Rangées 1-5 : rien.
   6-10 : un délit flagrant est vu d'office ; sinon Test opposé de Discrétion contre la Perception de la patrouille ;
2. `interpellation` : Athlétisme opposé (J6). Enfui, il est hors la loi en ce lieu ; rattrapé, il passe au suivant ;
3. `integrite-du-guet`, D10 (096 l.16-18), puis `pot-de-vin` : l'IA paie dès que sa bourse le permet ;
4. `sanction-du-guet` : noble, relâché (086 l.9) ; délit Modéré ou pire, ou récidive, un jour au poste et six en
   prison jusqu'au procès (085 l.11, J3) ; sinon amende ou correction (085 l.7-9, J2) ;
5. `proces` : un Test (Charme, Divertissement (Comédie) ou Commandement, 088 l.11), puis `audience` et `verdict` ;
6. `peines-moderees`, `peines-graves`, `peines-odieuses` : les listes de 090, en ops ;
7. `hors-la-loi-reconnu` : une fois par tour au lieu qui l'a mis hors la loi (097 l.17).

**La geôle** est un champ `geole` de la sorte d'établissement (`lieux-services.json`) : `poste` sur `poste-du-guet`,
`prison` sur `prison`. L'arrêté va à la geôle la plus proche par les routes, à défaut de prison au poste, à défaut au lieu.

**Qui fait la loi, qui la viole** (`factions.json`) : `justice`, la table par laquelle elle arrête ses vaincus (Guet,
patrouilleurs, patrouille fluviale, armée) ; `delits`, la table que tire la faction quand elle sévit. Une faction sans
`delits` n'est jamais jugée.

## Lots, une PR chacun

### Lot 1 — Le monde : agir, être pris, jugé, détenu

Le noyau ci-dessus, et son producteur réel, l'IA :

- but de campagne `sevir` : candidats, les agglomérations où une compagnie d'une faction à `delits` peut agir ; moins de
  valeur où se tient la justice ; compagnie sans le sou admise, comme `commercer` ;
- à la clôture du tour, après les bras de fer, chaque compagnie que son motif tient à sa cible tire un délit de sa table
  par ses membres, chacun leur tour. Dans l'ombre et non vu, le journal dit l'acte sans son auteur ; vu, ou au grand jour, il
  le nomme ;
- une rencontre qu'une faction à `delits` perd contre une faction de `justice` : ses vaincus vivants sont pris ;
- l'amende d'un membre de l'IA se paie sur les bourses de sa compagnie à la clôture ;
- la carte montre le détenu à sa prison, jamais avec sa compagnie ;
- contenu : Ubersreik (région en ville, ses paires restent hostiles et ne se battent plus dans la rue, #7195 ; poste et
  cellules à la caserne du Guet, BI 05 l.194 ; la Marktplatz n'a pas de cellules, BI 04 l.293) et Chroniques (geôles des villes, prison d'Altdorf, 095 l.25).

### Lot 2 — Le joueur, ses délits, sa prison

- l'interlude compte les détenus de la compagnie du groupe : Événements de 093, Activités de 094, chacun une donnée
  (`ActivityDef.enGeole`, `CareerDef.enGeole`, Condition `detenu` des tables) ;
- `evasion` (095, `evasionFlow.ts`) : Test étendu de cinq Rounds, par le détenu ou ses complices, table des issues
  `evasion`, et celle d'une prison notoire (`PlaceService.evasion`) ;
- délits du joueur : `vol-a-la-tire`, `extorsion`, `cambriolage`, `grand-larcin`, ouverts là où le Guet veille
  (Condition `presenceDuGuet`), jugés par les mêmes tables que ceux de l'IA ;
- `payer-l-amende` (resolver `amende`) ;
- *Resolve Legal Issues* (059 l.47-50) et *Trouble for the Watch* (060 l.47) : marques `protection` et
  `guet-dans-l-embarras` du gang, lues par la rangée 1 de `sanction-du-guet` ;
- les compagnies du joueur sont arrêtées et reconnues hors la loi à la clôture du tour comme celles de l'IA.

### Lot 3 — Contacts et avocat du gang

- `contacts.json`, une sorte de Contact par métier de 043 à 049 : Statut, profil du bestiaire, table d'évolution, recel
  mensuel du receleur. Un Contact (`Combatant.contacts`, `engine/contacts.ts`) a une sorte, un lieu, un service et une
  relation (052), un retour s'il est absent ; un seul de chaque sorte par ville ;
- l'Activité `etablir-un-contact` (050 l.9) compose sa sorte (axe `contact` de la composition), en paie le Statut, puis joue
  l'op `etablirUnContact`, ses deux D10 aux dés du monde. Reprise, elle resserre la relation d'un cran (052 l.9) ;
- `evolution-d-un-contact` (053) : les 16 rangées de la table, tirées à chaque interlude et par trimestre écoulé pour chaque Contact présent, en
  Flows qui jouent `contactEvolue` (`InterludeState.contactEnJeu`, `contactsTires`) ;
- la Condition `contact` (sortes, service, relation au moins ; `partout` ; `enJeu`, celui de l'étape) ouvre ses services : l'Informateur
  dispense du Ragot des Dernières nouvelles, le Gros bras facilite l'extorsion, le receleur écoule un butin par mois
  (`receleurDuHeros`), la planque, le faussaire et le charlatan aident le hors-la-loi reconnu ;
- le gang (066 l.31-35) : `contacts` et `avocat` par niveau de la sorte d'établissement, lus par la Condition `soutien` ;
- `appeler-son-protecteur` (092 l.9-17), ouverte au seul détenu : un Contact de relation Solide le libère contre une
  Faveur importante due ;
- la fiche du héros montre ses Contacts parmi ses possessions.

## Arbitrages (valeurs maison, consignés au ticket)

- J1. Deux peines tirées sur la table de la gravité, une si la clémence est obtenue (089 l.7) ; clémence : le premier Test
  en justice expéditive, les deux en audience équitable (088 l.19) ; acquitté si les deux sont des Réussites
  stupéfiantes, ce que l'avocat à 55 n'atteint pas. Un délit Mineur jugé en récidive se tire, dans les mêmes nombres, sur
  la table des modérées.
- J2. Le Guet règle dans la rue le délit Mineur, larcin d'une pistole au plus ou tapage (085 l.7) : correction sous
  l'Échelon Argent, amende au-dessus (082 l.11, 085 l.7-9), qui saisit la bourse et l'objet le plus précieux. Modéré ou
  pire, ou en récidive, il arrête (085 l.11).
- J3. Un jour au poste, six en prison, puis le procès.
- J4. Présence : grande ville (Altdorf, Nuln) +1, bourgade −1 ; à l'échelle du quartier, quartier riche (Richesse 4 et
  plus) ou marché +1, geôle au lieu +1, quartier pauvre −1, lieu tenu par une faction à `delits` −3. Le poste d'une ville
  entière n'est pas en vue de chaque délit : il ne compte pas. L'heure ne compte pas pour un acte de fin de tour.
- J5. Le dernier héros vivant du groupe n'est jamais emprisonné : la partie a toujours un groupe. Amendé le 2026-12-23 (MyEdO/game#7658) : seulement sans tour de campagne ; avec lui, il est pris, et la partie continue.
- J6. Fuir : Athlétisme opposé à celui du Guet, avant toute subornation. Une patrouille compte un sergent et deux à cinq
  hommes (084 l.45) : trois d'entre eux soutiennent celui qui jette (+30), en Perception comme en Athlétisme, la limite de
  son Bonus (LDB 12 l.187-200).
- J7. Une peine de mort s'exécute trente jours après le verdict : le temps d'un interlude, donc d'une évasion ou d'un
  protecteur (092 l.5). Un Point de Destin y soustrait le condamné, qui s'échappe hors la loi (095 l.17). Une peine à terme se purge avant la
  détention à vie.
- J8. Le Guet prend le prix de Statut moyen de son rang Argent 1 (LDB 08 l.114-118) multiplié par la gravité (096 l.17).
- J9. Se battre contre le Guet est un délit Grave, au grand jour ; le vaincu à terre est pris, le vaincu debout peut fuir.
- J10. Le délit du tour est commis par un membre debout de la compagnie, chacun son tour ; la gravité de chaque délit est
  celle de 091 pour l'acte et son butin (plus d'une couronne volée : Odieux ; une pistole au plus : Mineur, J2) ; l'extorsion, absente de la liste, vaut les
  délits Modérés du racketteur. Le gain et la part de chaque rangée sont maison. Recel, contrebande, extorsion et épave
  ne se voient pas d'eux-mêmes (084 l.37-41) : le Guet n'en cherche l'auteur que si son sergent réussit son Savoir (Loi)
  à 40.
- J11. Une faction de justice est appelée quatre tours durant là où un délit s'est commis, reconnu ou non par son sergent :
  la victime s'en plaint (084 l.37) ; sous les yeux d'une patrouille
  présente au lieu, le délit est au plus haut de la table de présence.
- J12. Une compagnie dont un détenu reviendra n'est pas dissoute par la mort des siens. Dissoute, elle laisse ses détenus
  à une autre compagnie de sa faction ; sans elle, ils quittent le jeu.
- J13. Seul l'acquittement lève la mise hors la loi, et partout (097 l.9) ; le coupable et le noble relâché restent hors la loi.
- J14. La prison nourrit ses détenus : ils ne comptent pas dans l'entretien de leur compagnie et ne touchent pas de solde.
  Ils guérissent, saignent et tombent malades comme les autres (LDB 18 l.296).
- J15. L'amende se paie de la bourse du détenu, puis de celles de sa compagnie.
- J16. Peines sans chiffre au livre : le pouce marqué, 1 Blessure ; le marteau de Sigmar, une Blessure critique à un membre ;
  les membres brisés, deux ; la roue, trois ; le masque de fer et la pancarte, un rang de Standing pendant un mois ; le front
  marqué, un rang pendant une année.
- J17. Le hors-la-loi reconnu répond d'un délit Grave au grand jour (097 l.17).
- J18. L'évasion s'ouvre chez le détenu ; la jettent ou la soutiennent le détenu et ceux du groupe debout au lieu de sa
  geôle, chacun de ceux qui y prennent part donnant une Activité (095 l.5) : un compagnon la mène seul quand le détenu n'en a
  plus. Au poste, la réussite du seul Test suffit (095 l.7). Un délit Mineur jugé en prison a la Difficulté et les DR du
  Modéré. Manquée, elle se retente.
- J19. L'évadé est hors la loi au lieu de sa geôle (095 l.17). Un complice y est reconnu quand un Round au moins a échoué ;
  pris (095 l.15, l.21), il répond d'un délit Grave au grand jour. Au donjon Mundsen, chacun bat un geôlier au Test opposé de
  Corps à corps (095 l.25).
- J20. Le protecteur que promet *Unexpected Esteem* (093 l.33) libère le détenu contre une Faveur importante (092 l.11), au choix du héros.
  Le délit pas encore jugé s'éteint avec elle. La dette d'*Old Debts* se garde en une Faveur mineure due (093 l.25). Le tuteur de prison est dû d'une Faveur Majeure (094 l.9-11).
- J21. Les délits du joueur sont quatre Activités : larcin (Mineur), extorsion (Modéré), cambriolage (Grave), grand larcin
  (Odieux). Test, butin et coût d'une Activité sont maison, à l'échelle des délits de l'IA. Manqué, le délit est commis au grand jour ;
  dans les deux cas la présence du Guet se tire.
- J22. Payer l'amende d'un détenu ne prend aucune Activité ; sa compagnie complète sa bourse (J15).
- J23. La protection vaut selon l'homme que tient le niveau du gang (059 l.15-21, l.47-50) : un homme du Guet étouffe un délit
  Modéré au plus, le capitaine un Grave, le juge un Odieux. Elle sert le chef du gang une fois, dans la ville du gang, jusqu'à
  la fin de la prochaine aventure, et remplace alors la relance d'*Exert Influence*, au choix.
- J24. Le Guet dans l'embarras (060 l.47) l'est jusqu'à la fin de la prochaine aventure ; les *petty crimes* sont les délits Mineurs
  du chef du gang.
- J25. J9 et J17 valent pour les compagnies du joueur : la perdante d'une rencontre du tour contre une faction de justice est
  arrêtée, son hors-la-loi reconnu là où il l'est.
- J26. Après *Crime Crackdown* ou *Riots*, le Guet est renforcé (+1, 084 l.18) au lieu du groupe et dans sa ville, jusqu'à
  l'ouverture de l'interlude suivant (op `renforcerLeGuet`).
- J27. Un détenu ne prend pas les Revenus (094 l.5) : l'interlude lui coûte ce qu'il coûte à qui ne les prend pas (LDB 23 l.33).
- J28. Le Statut du Contact se paie avec le Test, réussi ou non : le livre demande les deux ensemble (050 l.11). Un gang dont
  le niveau présente cette sorte facilite le Test de deux crans (066 l.31, *Facilitate Links to Contacts*), un Informateur de
  service Correct au moins d'un cran. Une relation déjà Solide ne se resserre plus : l'Activité est refusée.
- J29. L'évolution se tire à chaque interlude, et autant de fois que de trimestres pleins écoulés depuis le dernier tirage
  quand il y en a plusieurs (053 l.9) : les trimestres passés en aventure se tirent à l'ouverture de l'interlude suivant. Un
  Contact absent ne se tire pas, son trimestre court de son retour. *34 – 39* est imprimé deux fois : 34 à 36 pour la première rangée, 37 à 39 pour la seconde.
- J30. Une absence sans durée au livre tient 90 jours, jusqu'à la consultation suivante (053 l.9) ; 30 pour un Contact
  surveillé que l'on évite. Quelle que soit la cause de l'absence, prison et maladie comprises, établir un Contact de cette
  sorte dans sa ville le retrouve : 053 l.15 ne parle d'effort que pour celui qui se cache. Une semaine compte huit jours, un mois trente.
- J31. La relation au moins Bonne garde le Contact : 053 l.28 le dit de la vie rangée. En dessous, un déménagement ou une vie
  rangée le perdent, et un gang qui le prend sous sa coupe l'éloigne 90 jours. Au-dessus, celui qui déménage s'établit dans
  la ville la plus proche où veille un Guet.
- J32. Le Contact démuni emprunte dix pistoles ; les refuser, ou refuser de fermer les yeux sur son client douteux, coûte un
  cran de relation. Y consentir expose à une Corruption mineure (053 l.18-19). Agressé, un Contact sur dix meurt.
- J33. Le receleur écoule par mois, selon son service, 5, 10, 20, 40 ou 80 couronnes : les plafonds des quatre niveaux
  d'un gang (066 l.32-35), et la moitié du premier.
- J34. Un Gros bras de service Correct facilite l'extorsion d'un cran, Supérieur de deux. L'Informateur dispense du Test de
  Ragot des Dernières nouvelles à partir de Correct (055 l.7).
- J35. Le protecteur est un Contact Solide de la ville de la geôle : *They will always try to help the Character out*
  (052 l.18). Il n'intercède pour aucun détenu d'un délit Odieux, jugé ou non.
- J36. L'avocat du gang ne coûte rien et plaide où que se tienne l'audience équitable (088 l.15-17), pour la gravité que le niveau
  du gang couvre ; l'accusé peut le refuser et plaider lui-même, seule voie d'un acquittement (088 l.19).
- J37. Le Contact surveillé (053 l.22) : l'entrevue remarquée est un délit Mineur au grand jour, et le Guet interpelle. Malade
  ou surveillé, il ne se voit que dans la ville où se tient le héros, jamais depuis une geôle.
- J38. *In touch* (053 l.24) se lit au tirage : le héros est dans la ville de son Contact, présent. Ses services s'y prennent tous.
- J39. Contre la reconnaissance d'un hors-la-loi (097 l.17), une planque de service Correct l'abrite sans Test, un faussaire ou un
  charlatan de service Correct la rend plus facile à éviter d'un cran (045, 048, 049).
- J40. L'influence corruptrice et la conversion d'un Contact (053 l.21, l.23) ne changent aucune règle : elles se lisent au journal.
