# Les effectifs d'un lieu, d'une compagnie, d'un établissement et d'un navire

Ticket: #7672

Sources : MSRC 13 l.183-282 (garnisons, milices, qualités), Livre d'Ubersreik 06 l.125-130, ADE II 08 l.13-124 (Puissance,
siège, coût de la guerre), EERC 102-109 (Diesdorf), MDG 14 l.293-302 (équipage), ADE3 10-19 (personnel des Entreprises),
DSLF 100 (gangs). Atlas : `docs/raw/4e/combat.md` § combat de masse.

## Cadrage

- **Demande** : verbatims de laurent du 2026-12-23 au ticket, et « Regarde bien tous les systèmes concernés ».
- **But réel** : la force d'un lieu est celle de ses habitants en armes ; elle se voit, se déplace, meurt et se remplace.
- **Critère de fini** : les cinq cases du ticket, chacune par une suite de noyau à graine.
- **Ne change pas** : la fiche d'un personnage nommé, le combat tactique, les règles d'ADE II 08, les écrans (un lot d'hôte
  suit la donnée émise, maquette à valider), le relevé du catalogue (`troupeSchema`), qui cite le livre.
- **Irréversible** : rien.

## Inventaire, par système

| Système | Aujourd'hui | Ce que l'effectif y change |
|---|---|---|
| Force hostile, rapport de forces, buts de l'IA (`forcesHostiles`, `rapportDeForces`, `CANDIDATS`, `tourDeCampagne.ts`) | compte les membres debout des compagnies | compte aussi la garde du lieu et les hommes en nombre d'une compagnie |
| Rencontre de lieu (`rencontresDuMonde`, `campsDe`, `campAssaillant`) | deux camps de compagnies | la garde d'un lieu tenu par un ennemi en est un camp |
| Prise (`aPrendre`, `prendreLesLieuxSansCombat`, `prendreLeLieu`) | la seule faction présente prend | jamais tant que le lieu a une garde hostile |
| Résumé (`resumerLaRencontre`, `puissancesDeDepart`) | aucune perte, un membre une vue | pondéré par le nombre, pertes en hommes |
| Rencontre jouée (`partieDeLaRencontre`, `rendreLaRencontre`) | réserves entières | jouée à l'échelle du plateau, sinon en Puissance |
| Bataille de masse (`massBattleFlow.ts`) | Puissance écrite par l'auteur, sans soldats (#5349) | Puissance tirée des nombres, pertes rendues |
| Levées, réponses aux griefs (`leverDesCompagnies`, `leverLesReponses`, `poserUneCompagnie`) | créent des hommes | prennent ceux d'un lieu de la faction |
| Dissolution, retour (`dissoudreLesCompagnies`) | la compagnie disparaît | ses hommes rejoignent un lieu |
| Entretien (`upkeep.ts`, `reserveSoumiseALEntretien`), gages (`gages.ts`) | par fiche | ADE II 08 l.55-56, par ligne (#5349, #6075 point 1) |
| Guet et justice (`presenceDuGuet`, `auTraitDuLieu`, `eveilDuGuet`, `patrouilleAuLieu`, `sevir`, contacts) | score écrit, fixe, et compagnie de justice | le score suit les hommes au poste `guet` ; la patrouille s'y mobilise ; une garnison ne patrouille pas |
| Mine, Entreprises (`MarquePosee.compte`, `effectifsEnPlace`, `exploitations.ts`) | marque à compte | la même ligne, au poste que la sorte déclare |
| Navire (`CrewHire`, `shipboardSouls`, `applyVesselCrewLoss`, `weeklyCrewWageBrass`) | rôle et compte, la troupe du groupe invisible à bord | l'inscrit garde sa ligne, payée par rôle ; la troupe compte à bord ; un marin passe de l'un à l'autre |
| Occupants d'un site (`ActivityDef.adversaires`, `defenses`, `sites.ts`) | nombre fixe dans l'Activité, entier à chaque visite | une défense vaincue au combat manque aux visites suivantes (`EtatDuSite.vaincues`) |
| Poursuites et représailles d'un site (`poursuite`, `leverLesReponses`) | nées de rien | inchangé : le livre les envoie même quand les défenseurs du site sont défaits (Lustria 84, exemple des Norses) |
| Équipage hostile (ops `combatEnMer`, `navireHostile`) | `ref('creature', { nombre })` | forme déjà canonique, reprise telle quelle |
| Habitants d'Ubersreik en immersion (`releve/habitants.json`, `hotes/immersion/habitants.ts`, #7259) | 88 habitants nommés, lus du fichier, sans lien avec la partie | un habitant en armes est un homme du lieu : il quitte la rue quand il part, il n'y revient pas mort |
| Machines de guerre (`machinesDe`, `forceLEnceinte`) | par compagnie | aussi celles du lieu (#6075 point 2) |
| Popularité, travaux de Diesdorf | absents | jauge de lieu (`jauges.json#popularite`), travaux de place (`mass-battle.json#travaux`) |
| Patrouilles de route (`reseau-routier.json`) | calibration | inchangé |

## Modèle

- **Troupe** : `ref('creature', { nombre })` (`grammaire/effectif.ts`), un schéma partagé avec les occupants d'un site et
  l'équipage hostile. `EffectifDuLieu` les range en trois postes, fermés : `garnison` (soldats de métier, défend et se
  mobilise) et `milice` (levée sur la population, en armes l'été et l'hiver, valeur maison, hors semailles et moissons ;
  elle reste au lieu quand il change de main ; MSRC 13 l.276), et `guet`, qui veille, défend au nom du tenant, ou sert la
  faction que `MapPlace.guet` nomme, et reste au lieu pris. Pas de catalogue de postes. La bibliothèque pure (`src/engine/effectifs.ts`) sert aux lots suivants.
- **Porteurs** : `MapPlace.effectif` ; `Compagnie.effectif`, des hommes en nombre à côté de ses fiches.
- **Pas de champ de qualité** : la qualité a, b ou c du livre choisit la créature. Le `releve` d'une localisation cite le
  livre ; l'effectif du lieu, que la partie entame, en est la valeur de départ.
- **Une seule lecture des hommes** : `hommesDebout` (fiches debout et nombre) remplace le compte de `membresDebout` partout
  où il mesure une force : `enLice`, force hostile, rapport, repli, bras de fer, embuscade, valeur du camp.
- **Le camp de la garde** : le tenant du lieu, faction, ou celle de sa compagnie ou de son héros tenant.
- **Défense** : la garde n'est pas une compagnie permanente. Une telle compagnie compterait au plafond des levées, recevrait
  des ordres, recruterait et serait confrontée à toutes les autres à chaque tour. Le lieu tient ses hommes ; à la révélation
  d'une rencontre qui les engage, ils se mettent sur pied en une compagnie de garde (`Compagnie.garde`, `src/noyau/garde.ts`),
  sans pilotage, que son issue rend au lieu.
- **Prise** : `aPrendre` reste ce qu'une compagnie vise. La prise sans combat est refusée tant que le lieu a une garde
  d'un autre camp ; en ville, un cran `hostile` ne fait donc ni combat ni prise, `guerre` fait les deux.
- **Garde vaincue** : la milice reste au lieu et sert son nouveau tenant ; la garnison rejoint le lieu de sa faction le plus
  proche par les routes, dispersée (fait au journal) sans lui.
- **IA** : les forces mobiles et les gardes se lisent à part. `chasser`, `defendre` et `replier` ne voient que les
  premières ; `conquerir` pèse les deux ; un lieu dont la garde se bat avec elle et passe son `rapportMin` sort de sa route.
- **Échelle, avant le réglage `rencontres`** : une rencontre où un camp a des hommes en nombre se résout en Puissance, sous
  `jouees` comme sous `resumees`, la bataille jouée par le groupe quand il en est. Quand un joueur y prend part et qu'aucun camp ne passe douze hommes, la garde s'engage en
  fiches et se rejoue au plateau ; les survivants se recomptent. Entre camps de l'IA, toujours en Puissance. Un personnage
  que tient un joueur n'en meurt pas.
- **Siège** : à un lieu clos, jusqu'à cinq Rounds, les machines de guerre ajoutées à la Puissance (ADE II 08 l.304), chaque
  défenseur comptant pour deux derrière une enceinte que l'assaillant n'a pas de quoi forcer.
- **Pertes** (le livre n'en chiffre aucune, valeur maison révisable) : la formule de l'escarmouche, la part de Puissance
  perdue, bornée par le nombre des hommes d'en face, chacun n'en tuant pas plus d'un ; réparties au prorata des lignes.
- **Conservation** : à un lieu qui déclare un effectif, toute levée, réponse ou recrue de sa faction y prend un homme mobilisable, et
  n'a pas lieu sans lui ; chaque homme garde le poste et le profil d'où il vient (`MembreDeLaReserve.homme`), et ses vivants y rentrent
  à sa dissolution au lieu de sa faction. Un lieu sans effectif déclaré garde le régime actuel, son peuple n'étant pas compté.
- **Chef de poste** (laurent, 2026-12-23) : `MapPlace.chefs` nomme, par poste, une créature et parfois son nom. Il mène la garde en
  fiche et peut y mourir ; chassé avec sa garnison, il redevient un homme du refuge. Le poste vacant est pris par un héros dont la
  compagnie sert la faction du poste ou tient le lieu (`prendreLePoste`), sinon par un homme du rang au bout d'une semaine (valeur
  maison, `src/noyau/chefsDePoste.ts`). Le héros chef affecte les hommes de son poste sans tenir le lieu.
- **Relève des morts** : `MapPlace.manquants` compte les morts ; chaque semaine, un poste en retrouve 5 % de son complet, un au moins,
  pris sur la milice où elle est comptée (`remplacement-des-morts-pct`, valeur maison). Milice épuisée, plus personne.
- **Entreprise et concurrence** (laurent, 2026-12-23) : le personnel d'une Entreprise est une ligne du même modèle ; un rival est une
  Entreprise d'un autre tenant, qui perd ses hommes par débauchage, menace ou mort et suspend son niveau faute d'eux
  (ADE3 09, *New Competition* ; DSLF 060 l.49-53).

## Lots

1. **Défendre** : bibliothèque, `MapPlace.effectif`, `Compagnie.effectif`, garde mise sur pied, prise, Puissance en nombre,
   siège en Rounds, pertes, garde vaincue, levées, réponses et recrues débitées, rentrées créditées, patrouille et
   arrestation lisant la garde, sauvegarde, faits au journal. Données : l'index de MSRC 13 l.183-272 pour Chroniques et les
   fiefs d'Ubersreik, les karaks (LSS 15) ; quatre factions tenantes ; les compagnies `garnison` posées à un lieu deviennent
   son effectif. La Dodvakt de Skeggi reste une compagnie : elle offre des contrats (`skeggi.test.ts`).
2. **Mobiliser** : troupes en nombre dans une bande à chef nommé (`ProfilDeCompagnie.troupe`, au plus la moitié de la
   garnison), ordre d'intégrer un lieu (`rejoindre`), poste `guet` et présence du Guet qui suit ses hommes affectés (au complet
   0, une fois et demie +1, incomplet −1, sous la moitié −2, personne : aucun Guet), affectation par le tenant d'un poste et d'un
   quartier à l'autre, milice appelée au Guet (`affecterDesHommes`), un homme du Guet par ville et par tour porté où l'on sévit
   (`redeployerLesGuets`), défenses vaincues des sites de Lustrie. Données : un homme du Guet pour cent cinquante habitants
   environ à Chroniques, les quartiers et les villes du duché d'Ubersreik, les places des trois Vakts de Skeggi.
3. **Grande bataille du groupe** : une rencontre en Puissance où le groupe, tenu par un joueur, prend part s'ouvre au monde en
   bataille de masse (`ouvrirLaBataille`, `amorcerLaBataille`), aux Rounds de la rencontre (un, cinq à un siège) ; ses Scènes de
   combat opposent autant de soldats adverses que de héros debout, sur le plateau de la rencontre (`ActivityDef.contre`) ;
   elle ne se quitte ni ne se sauvegarde avant son issue, qui rend le groupe à sa scène, les pertes et le tour (clôture
   `suivreLaBataille`). Un camp allié sans Puissance se résout sans elle. Son Duel oppose le groupe au chef
   adverse, dont la défaite vaut le Général abattu d'ADE II 08.
4. **Solde et chefs** : sous la règle optionnelle `cout-de-la-guerre`, une compagnie paie chaque jour ses hommes en nombre
   (`src/noyau/soldeDesTroupes.ts`, ADE II 08 l.55-56, #5349), à demi (−10), ou impayés deux jours les voit partir, sauf Commandement
   (−20) ; les hommes d'un lieu sont payés par lui, son trésor restant à #6075 ; relève des morts ; chefs, vacance, succession, duel.
   Une unité d'élite, de Vétérans ou bien équipée compte pour l'armée à partir du dixième de ses hommes (`mightModifiers.part`).
5. **Établissements et Entreprises** : marques à compte migrées, Consciences par rangée, `indisponible jusqu'à`, manque au
   niveau, rivaux (#5481) ; après la fusion de #7659.
6. **Navire** : la troupe de la compagnie du groupe embarque avec lui (`shipboardSouls`) : ses places, ses vivres, son eau, ses bras
   (MDG 14 l.11, l.55) et le tirage d'un membre du bord ; l'équipage inscrit garde seul sa solde, son Moral et sa désertion.
   `affecterDesHommes` admet un rôle du bord pour bout : des marins vont aux rangs ou à une place, et retour, au même profil
   (`CrewRoleData.profil`). Le nombre des officiers fait au Moral ce qu'en dit le livre (`facteursDeLEncadrement`, #7282), les
   héros comptés sous la règle `mer-moral-heros-officiers`.
7. **Affecter** : trois travaux d'une place fermée (`mass-battle.json#travaux`, EERC 108-109), avancés en travailleurs-jours par
   les hommes que `affecterDesHommes` y met et rend à leur poste (`src/noyau/travauxDuLieu.ts`) ; finis, ils comptent en Puissance à
   qui défend le lieu. Attaquée, la place rappelle ses équipes ; une faction menacée y met d'elle-même sa milice. L'humeur des
   habitants est une jauge de porteur `lieu` (`jauges.json#popularite`, EERC 108, recalcul par semaine) : corvée et faubourgs rasés
   la font baisser, une indemnité la relève, et sous ses paliers la milice puis le Guet refusent de servir
   (`src/noyau/humeurDesLieux.ts`).
8. **Hôtes** : la garde d'un lieu, ses chefs, ses travaux et l'humeur de ses habitants au registre des lieux, commun à la carte et à
   l'interlude (`src/noyau/gardeEnVue.ts`, `src/hote/domaines.ts`) ; un habitant en armes d'Ubersreik porte son lieu et son poste
   (`emploi`, `projets/ubersreik/releve/habitants.json`) et ne se rencontre que tant que la partie l'y garde (`tientSonPoste`,
   #7259, #7264) ; la troupe à bord au détail des marins. L'écran « Tenir un lieu », maquette validée
   le 2026-12-24 (`tenir-un-lieu`, `hotes/godot/cibles/propositions/commerce.md`) : la plaque de l'écran du lieu l'ouvre, on y
   mobilise et laisse des hommes, compose l'équipe d'un travail, prend ou quitte un poste, indemnise les habitants
   (`src/noyau/lieuTenuEnVue.ts`, `src/hote/lieuTenu.ts`).

## Preuves du lot 1

- Un lieu à garde : pas de prise sans rencontre ; gagnée, prise, milice gardée, garnison repliée ; perdue, garde diminuée.
- Un lieu sans garde se prend comme aujourd'hui. Six hommes n'en tuent jamais plus de six.
- Hommes des lieux, mobilisés et morts : somme constante sur les levées ; sauvegarde rouverte à l'identique, rencontre en
  attente comprise.
- Un joueur devant une garde de cinq la joue au plateau, devant deux cents en Puissance, ses héros vivants.
- `places-fortes.test.ts` et les suites des projets. Durée de dix tours de Chroniques, avant (267 s sous charge) et après.

## Hypothèses

- L'index de MSRC dit l'Empereur ou un graf pour dirigeant ; le tenant du lieu est la faction du projet qui y tient garnison.
- Un lieu que le livre dit tenu sans le chiffrer (Helmgart, Wheburg, la Tour noire) porte une valeur d'adaptation, tracée au ticket.
