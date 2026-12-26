# Le renseignement : ce qu'on sait d'une garnison

Ticket: #7710

## But

Aujourd'hui, le joueur et l'ordinateur lisent le nombre exact des hommes de chaque lieu. Une compagnie ne doit savoir que ce qu'elle a vu, ce qu'on
lui a dit, ou ce que tout le monde répète. Critère de fini : une même lecture sert la fiche du lieu et les ordres de l'IA ; une place vidée de ses
soldats trompe tout le monde jusqu'à ce qu'un éclaireur le découvre ; un complice ouvre une porte.

Une ronde de jugement, dix-sept points repris ci-dessous.

## Ce que disent les livres

- **Repérage** : Test combiné de Chevaucher et de Perception Intermédiaire (+0). Réussi, les effectifs et la Puissance de l'adversaire. Raté, de fausses
  informations, ou rien à temps. À −6 DR, il risque de devoir semer les éclaireurs ennemis, ou d'être pris. ADE II 08 l.102
- **Infiltration** : après une Planification réussie, Test combiné de Discrétion et de Perception, ou de Divertissement (Interprétation) et de Perception.
  Réussie, elle vole les plans de l'ennemi, +20 à la Planification. Ratée, il faut fuir le camp sous peine d'être pris. Bien plus dure chez une autre
  Race. ADE II 08 l.75-77
- **Sabotage** : après un Repérage réussi, Test de Discrétion ou de Divertissement ; −5 à la Puissance de l'ennemi, −10 à +6 DR ; raté, fuir ou se battre. ADE II 08 l.106
- **Une Activité ratée ne se retente que par une autre approche.** ADE II 08 l.67
- **Une rumeur** peut être fausse et s'achète. EDOC 08 l.149-153 ; LRC 036 l.75
- **Rien** ne chiffre un homme gagné à demeure dans une garnison, sa découverte, ni une porte ouverte de l'intérieur : valeurs maison, sous la règle
  optionnelle `renseignement`. Éteinte, tout se lit au vrai et les deux ordres ne s'offrent pas.

## Audit du neuf

| Naissance | Le canonique, et ce qui lui manque |
|---|---|
| genre de rumeur `garnison` | troisième genre de `RumeurQuiVoyage` (#7128) : garde, âge, passage, vente et piste au carnet déjà là |
| `src/noyau/renseignement.ts` : `gardesSues` | `gardeDuLieu` dit le vrai ; aucune lecture ne prend qui regarde |
| `EtatDesPostes.notoire` | la carte de départ ne reste pas dans la partie ; aucun compte daté des hommes |
| `EtatDesPostes.complices` | l'intrigue (`intrigueFlow.ts`) amène un puissant nommé à céder une fois, au bout d'actes en jours, et vit sur un objectif du carnet, que l'IA n'a pas ; un Contact est un PNJ d'une ville, sans poste ; un chef débauché (`chefs.ts`) livre la place entière, au grand jour. Aucun ne porte un homme anonyme, au poste, à l'insu du lieu |
| ordres `reperer`, `infiltrer` | patron d'`embusquer` : offre, refus, clôture |

## Le savoir

`gardesSues(s, observatrice)(lieu)` rend `{ hommes, jour, dOu }`, ou `undefined` : inconnu. La plus fraîche de :

| d'où | quand |
|---|---|
| `vue` | le nombre vrai, aujourd'hui : le lieu est de sa faction, elle s'y tient sans le combattre, ou elle y a un complice |
| `dite` | sa rumeur `garnison` en cours : `{ jour, lieu, hommes }` |
| `notoire` | le lieu est dans son brouillard levé (`lieuxConnus`) : l'ordre de grandeur que tout le monde répète |

- **On n'oublie pas ce qu'on a vu** : à la clôture d'un tour, chaque compagnie garde du lieu où elle se tient, siège compris, une rumeur `garnison` au
  nombre vrai et au jour, sur le modèle d'`avecLeSiteVu`. Partie, elle s'en souvient ; l'IA qui a levé un siège ne revient pas pour la même erreur.
- **La notoriété** : au premier tour, puis à la clôture qui ouvre un mois, chaque lieu compté écrit `notoire = { ordre, jour }`, ses hommes en armes
  arrondis par excès à un seul chiffre significatif (340 devient 400) : le doute rend prudent.
- **L'auberge** : un lieu dont les hommes ont changé d'un tiers depuis sa notoriété est un sujet à apprendre. Le nombre dit, vrai ou faux, est arrondi de la
  même façon ; le faux se tire du tiers au triple du vrai, à l'auberge comme au rapport
  d'un éclaireur : rien ne le trahit.
- **La plus fraîche l'emporte** : `memeSujet`, `saitDeja` et le passage comparent les jours pour ce genre, une vieille nouvelle ne bloque plus la neuve.
- **Ce qui se combat** : `forcesHostiles().gardes` part du tenant (public) et de `gardesSues`, jamais de `gardeDuLieu`. Une place vidée compte donc encore pour
  qui l'ignore, et y entrer la découvre. `pourraitAffamer` lit le nombre su et suppose les vivres pleins ; devant la place, la conduite du siège lit le vrai :
  qui campe devant voit les murs. Les batailles se jouent au vrai.
- **La diplomatie** : `forceDe` prend qui la mesure ; les lieux d'autrui s'y comptent par `gardesSues`, un lieu inconnu pour rien.

### Ce que voit le joueur

Le lieu qu'il tient ou où il se tient garde sa fiche entière. Tout autre lieu ne montre que le total su et son âge : « environ 300 hommes », « 40 hommes,
dit-on, il y a 5 jours » ; ni postes, ni travaux, ni morts, ni chef. Les faits `releve`, `garnison-repliee` et `garnison-rejointe` d'un lieu qu'il ne voit pas
se disent sans nombre.

## Repérer une place

Ordre `{ verbe: 'reperer', lieu }`, offert vers le lieu gardé au bout d'une route ouverte. À la clôture, l'Activité `reperage` se joue par un membre debout, le
meilleur, en Test secret (`tirerEnSecret`) : le joueur reçoit un nombre, sans savoir s'il est bon.

- Réussi : le nombre vrai, du jour. Raté : un faux, comme à l'auberge. À −4 et −5 DR : rien à temps.
- À −6 DR : Test opposé de Discrétion contre la Perception de la garde pour les semer ; perdu, l'éclaireur est pris par le lieu visé (`capturer`, à qui le lieu se passe).
- Une fois par mois et par lieu, réussi ou non : `Compagnie.approches[lieu]` garde le dernier jour de chaque acte. Une autre approche reste ouverte.

Il n'y a pas d'ordre de repérage vers les lieux de sa propre faction. L'IA choisit la place à repérer avant son filtre `rapportMin`, parmi les voisines où mène un but `chasser` ou `conquerir` et dont elle ne sait que la notoriété. C'est
ainsi qu'elle découvre une place vidée.

## Un complice dans la place

- **Le placer** : ordre `{ verbe: 'infiltrer', lieu }`, vers un lieu voisin ou la place qu'elle assiège, Tests de l'Activité `infiltration`, à laquelle s'ajoute dans la
  donnée la voie du Divertissement, que le livre imprime. Deux crans plus dur si l'infiltré n'est de la Race d'aucun homme de la place. Même limite que le
  repérage. Le prérequis de Planification vaut pour voler les plans d'une bataille annoncée : gagner un homme à demeure est un autre gain, maison.
- **Réussi** : `complices[]` du lieu reçoit `{ compagnie, heros, poste, depuis }`. C'est un homme de la place : le compte ne bouge pas. **Raté** : l'infiltré sème la garde,
  ou est pris, comme au repérage à −6.
- **Il renseigne** : la place se lit `vue`.
- **Il sert une fois**, à l'assaut où sa compagnie se bat. Place close : il ouvre la porte, l'enceinte ne compte plus dans la Puissance de la rencontre. Place
  ouverte : il sabote, et la garde perd la Puissance que la donnée de l'Activité `sabotage` donne à une réussite ordinaire. La reddition n'en tient pas compte : la garnison ignore qu'il est là.
- **Il disparaît** quand il a servi, quand la garnison est chassée, quand le lieu change de tenant, quand sa compagnie se dissout, ou découvert : chaque semaine, 1d100
  du monde sous la part du Guet au complet, au plus 20 ; sans Guet, sous 5. Découvert, l'entente tombe (`faireTomberLEntente`) ; déjà en guerre, rien de plus ne se perd.
- **L'IA** infiltre la place qu'elle assiège sans pouvoir la forcer ni l'affamer.

## Le secret

- L'ordre `reperer` ou `infiltrer` d'une compagnie qui n'est pas au joueur se dit « tient » au journal.
- Une rumeur `garnison` apprise par autrui se dit sans lieu ni nombre.
- La fiche de ton lieu ne dit jamais qu'un complice y est. Seuls le disent sa découverte et le récit de l'assaut.

## Hors de ce lot

**La rumeur d'un détenteur, lue par l'IA** (#7128) : la compagnie lésée poursuit l'auteur sans condition de savoir (Lustria 85 l.27, l.39), le livre l'a tranché ; la
rumeur sert donc au joueur et se vend. Rien à coder.

## Preuves

Tests par clause ; un test qui passe chaque lecteur en revue : l'IA et la fiche, sur deux mondes qui ne diffèrent que par une garnison inconnue, rendent le même
ordre et le même texte ; sauvegarde relue avec `notoire`, `complices`, `approches` ; simulations à graine de Chroniques et du duché d'Ubersreik, avec et sans la règle :
prises, places vides surprises, complices posés, servis, découverts, sièges levés puis repris.
