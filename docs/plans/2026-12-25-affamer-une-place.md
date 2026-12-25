# Affamer une place

Ticket : #7708. S'appuie sur #7712 (diplomatie), lui-même sur #7711, #7709 et #7707. Jugé une ronde (AMENDER) ; les amendements sont dans le texte.

## Sources

- **Attendre la faim ou donner l'assaut.** AA 04 l.318-320 : qui campe dehors « jusqu'à ce que les défenseurs meurent de faim ou se rendent » risque d'être « surpris en terrain découvert par une force de secours », ou de voir son armée « décimée par les épidémies » ; l'assaut coûte de lourdes pertes.
- **Une armée qu'on ne nourrit plus.** ADE II 08 l.56 : il faut « nourrir les soldats » ; à moitié entretenue, elle subit −10 aux Tests de Puissance ; plus du tout, elle « se disperse et part au bout de 2 jours », sauf si un Test de Commandement Intermédiaire la tient autant de jours que son DR, à −20.
- **Des réserves comptées en jours.** EERC 103 l.29 : « Sans réapprovisionnement, les stocks ne vont durer que deux jours. » EERC 107 l.9, l.17, l.61 : quand ils baissent, on ouvre les celliers, on abat les chevaux, on rachète le bétail. DWPG 04 l.43 : les mines naines « keep enough supplies to withstand a siege of weeks ». PDT 07 l.17 : Middenheim, assiégée neuf mois.
- **On demande des conditions, et la ville se rend.** EERC 102 l.45 (un héraut), 103 l.7 (des citoyens demandent la capitulation). Par analogie, EER 071 l.33 : Streissen, sans siège, accepte par la famine les conditions de sa suzeraine.
- **Des secours.** EER 071 l.13-19 : l'armée de Leitdorf surprend l'assiégeante devant la ville.
- **Menacer.** LDB 09 l.273 : l'Intimidation s'oppose presque toujours au Calme.
- **La faim d'une fiche.** LDB 18 l.342, déjà codée.
- **L'enceinte.** ADE II 08 l.24-34, l.124, déjà codés (`campDuSiege`).
- Aucun livre ne donne la durée générale des réserves, ni la fermeture des routes, ni un seuil de reddition, ni le taux de la maladie : ces valeurs sont maison, sous une règle optionnelle `affamer-une-place`, allumée, taguée `maison`. Éteinte : arriver devant une enceinte vaut assaut, comme aujourd'hui.

## Cadrage

- **But** : une place close peut tomber sans assaut, ou tenir jusqu'aux secours.
- **Fini** : les attendus du ticket, joués par le joueur et par l'ordinateur des deux côtés ; une simulation de plusieurs mois où des sièges finissent par la faim, l'assaut, les secours et la retraite.
- **Ne change pas** : la bataille d'assaut, les machines, les travaux ; les lieux ouverts ; la prise d'un lieu sans garde ; la faim des héros (LDB 18), qui reste celle de leurs fiches.
- **Écran** : aucun neuf ici. Les gestes entrent dans l'offre d'ordres ; leur présentation se fait avec la nouvelle interface, comme pour « Diplomatie ».

## Audit du neuf

| Neuf | Canonique | Verdict |
|---|---|---|
| camper devant une enceinte | `Compagnie.vaincue`, `cachee` : marques de position qu'`avecLaPosition` retire | `Compagnie.assiege` (minute de début), même régime |
| donner l'assaut, faire une sortie | `OrdreDeCampagne` | un verbe `assaillir`, pour les deux camps |
| vivres d'un lieu | `EtatDesPostes`, `engine/provisions.ts` (rations d'une compagnie, par fiche) | `EtatDesPostes.vivres`, en rations ; rien en fiche n'est partagé |
| malus de la faim | `lignesDeLaSolde` | lignes de règle au même endroit |
| garnison affamée qui tient ou cède | Test `retenir` (`soldeDesTroupes.ts`), jet d'un chef sans fiche (`jetSansPorteur`, `chefs.ts`) | même Test, même jet |
| reddition | `mettreSurPied`, `passerALaFaction`, `rendreLaGarde` | réemployés en suite |
| sommation | menace d'un voyageur (`issueOpposee`, `embuscade.ts`), épreuve d'un accord (`monoStep`) | une étape de Test opposé |
| pillage | humeur du lieu (`constaterAuLieu`), caisse de la ville (`puiserALaVille`) | un constat `pille`, une somme prise à la caisse |

## Le siège

**Arriver.** Une compagnie qui arrive devant un lieu clos (`MapPlace.assaut`) dont la garde la combattrait n'attaque plus : elle campe devant (`assiege`). Au tour suivant elle **tient** (le siège continue), **assaille**, ou part. Cela laisse un tour aux secours. Des assiégeants forment un camp par alliance ; son meneur est la compagnie qui y compte le plus d'hommes : elle seule parle pour le camp, et sa faction prend la place. Deux camps rivaux se battent entre eux, la garde restant dans ses murs.

**Qui se bat.** Tant que le siège dure, la garde et les compagnies de son camp d'un côté, les assiégeants de l'autre, ne se battent pas. La bataille a lieu au tour où :
- un assiégeant assaille : c'est l'assaut d'aujourd'hui, l'enceinte et les travaux pour les défenseurs ;
- une compagnie enfermée assaille (une sortie), ou des secours arrivent : une compagnie qui se bat avec les assiégeants et pas avec la garde. C'est une bataille en rase campagne, sans enceinte pour personne. La garde ne sort s'y joindre que si son camp, secours compris, vaut au moins les assiégeants : elle y joue alors la place. Sinon les autres se battent seuls, et leur défaite ne livre rien ;
- plus aucune garde n'est debout : les compagnies restées dans la place se battent comme en tout lieu, et sans elles la place est prise.

**Routes fermées.** Un camp enferme la place quand ses hommes debout sont au moins aussi nombreux que ceux de la garde et des compagnies de son camp. Alors :
- aucune compagnie de ce camp ne part par la route, sauf vaincue : elle doit d'abord assaillir ; une compagnie neutre s'en va librement ;
- nulle compagnie n'y entre, hors qui se bat contre l'un des deux camps. Un convoi (#7625) est une compagnie en marche : il est arrêté comme les autres, ou vient en secours ;
- les hommes d'une compagnie vaincue qui se dissout, et les garnisons repliées, vont à un autre lieu ; une compagnie déjà en route quand les routes se ferment arrive ;
- le lieu vit sur ses réserves.

Qui campe devant la place n'y achète, n'y loge et n'y travaille pas.

## Les vivres

Une ration par homme et par jour. Un lieu clos garde 28 jours de rations pour ses hommes. Enfermé, il perd une ration par bouche et par jour : ses hommes de tous les postes, ses prisonniers, dont le pain ne coûte alors plus rien à personne, et les compagnies de son camp qui s'y trouvent. Libre, ses routes et sa campagne lui rendent chaque jour la ration d'un jour en plus de ce qu'il mange, jusqu'au plein.

**À vide** (ADE II 08 l.56) :
- les deux premiers jours, −10 aux Tests de Puissance de la garde ;
- au deuxième, le chef de la garnison la retient au Test `retenir` (Commandement Intermédiaire) : réussi, elle tient autant de jours que son DR, à −20, puis il recommence ; raté, elle se rend à l'assiégeant qui fait des prisonniers, prisonnière ; à un autre, elle se disperse, et la place est vide ;
- un captif qu'on n'y nourrit plus s'échappe, comme aujourd'hui ;
- une compagnie enfermée n'y est ni nourrie ni servie : ses membres vivent sur leurs rations, puis LDB 18.

**Le camp.** Chaque semaine entière devant l'enceinte, la maladie prend un homme en nombre sur vingt aux assiégeants, un sur dix en hiver.

## Se rendre

| Condition | La garnison | Le lieu | La garnison y consent quand sa résistance tombe à |
|---|---|---|---|
| libre sortie | part, armée, chez les siens | intact | 7 |
| prisonniers | est captive, son chef compris | intact | 0 |
| pillage | est captive | sa caisse de ville paie au vainqueur quatre semaines de solde de la garnison, ce qu'elle a au plus ; ses habitants s'en souviennent (−3d10 d'humeur) | −4 |

`résistance` = jours de vivres restants, ou moins les jours de faim ; +14 si des secours en marche rendraient son camp au moins égal aux assiégeants ; −7 si les assiégeants valent la garde derrière son enceinte. Les compagnies enfermées sortent libres dans tous les cas. Une faction qui ne fait pas de prisonniers (`connaitLesPrisonniers`) ne se rend pas, et à elle nul ne se rend.

- **Le joueur assiège.** Une garnison qui consent à une condition le fait savoir (journal), et le meneur l'obtient sans dé. Il peut exiger plus dur, une fois par semaine et par place, sur un Test d'Intimidation opposé au Calme du chef de la garnison : gagné, chaque DR net vaut, pour cette sommation, un jour de vivres en moins.
- **Le joueur commande la place** (sa compagnie y est, et il la tient, ou un de ses héros est le chef de la garnison ; absent, la garnison répond d'elle-même) : il offre de se rendre à la condition qu'il choisit. L'assiégeant accepte la libre sortie tant qu'il reste des vivres et qu'ils ne sont pas en guerre, et les deux autres toujours.
- **Entre deux camps de l'ordinateur**, la garnison se rend sans dé, à la première condition où les deux s'accordent.

## L'ordinateur

- **Il vise** une place close s'il a de quoi l'emporter d'assaut (`rapportMin`), comme aujourd'hui, ou de quoi l'enfermer jusqu'à la faim : assez d'hommes pour que la maladie ne le ramène pas sous l'enfermement avant la fin des réserves.
- **Devant elle**, compté avec son camp : il assaille s'il vaut la garde derrière son enceinte. Sinon, si des secours trop forts pour lui approchent, il assaille à `rapportMin`, à défaut il se retire. Sinon il attend tant qu'il enferme la place ; quand il ne le peut plus, il assaille à `rapportMin`, à défaut il se retire.
- **Enfermée**, une compagnie assaille si son camp vaut au moins les assiégeants. Au dehors, `defendre` mène déjà les siens à une place menacée.
- **Qui assiège.** Aujourd'hui aucun profil à troupe ne vise une place : la troupe en campagne d'Ubersreik (`forte-troupe`, `regiment`) reçoit le but `conquerir`, sous celui de défendre, à une journée de route, et `ordres.conquetesDeGuerre` : elle ne prend que les places de qui est en guerre avec les siens. Sans cette borne, la simulation montrait la maison von Jungfreud prendre les quartiers de la ville.

## Lots

1. Règle, vivres, faim (moteur pur `engine/siegeDUnePlace.ts`, état, clôture du tour, save, journal).
2. Le siège au tour : arrivée, `assaillir`, rencontres, routes fermées, services refusés.
3. Se rendre : conditions, sommation, reddition, pillage.
4. L'ordinateur, la donnée des troupes d'Ubersreik, puis la simulation.
5. Atlas (`docs/raw/4e/combat.md`), solde, suites complètes, PR.

## Ce que la simulation a montré

Cinq places closes en chaîne, deux factions qui lèvent cent hommes par quinzaine, six mois, huit graines, à un jour puis à une semaine par tour :

- en hostilité, un petit fort enfermé par deux fois ses hommes sort libre ; les autres tiennent, sont délivrés ou tombent d'assaut ;
- en guerre, sans libre sortie, les sièges durent, la maladie prend des hommes au camp, et les places tombent par la faim, l'assaut, ou sont délivrées ;
- une troupe dont le seul chef était pris se battait seule à chaque tour, jusqu'à soixante et onze fois : ses hommes rentrent désormais chez les leurs, et elle attend son chef.
