# Les chasseurs de primes : mandats, tableaux, traque, capture (MyEdO/game#7467)

Ticket: #7467

Atlas : `docs/raw/4e/hors-la-loi.md` (DSLF 097 à 105). Socle : la justice de MyEdO/game#7420 (`Combatant.casier`,
`EtatDeJeu.detenus`, ops de la justice, `justiceDuTour.ts`), dont ce lot part.

## Cadrage

- **But réel** : une compagnie, celle du joueur ou de l'IA, lit une prime au tableau, piste sa cible, la prend vivante ou la
  tue, et touche la prime due.
- **Demande de laurent, 2026-12-22** : les primes sont au tableau de Skeggi, à côté des contrats, et à un tableau d'Ubersreik.
- **Critère de fini** : deux parcours de noyau déterministes à graine, à Ubersreik et à Skeggi : une prime s'affiche, le groupe la prend, se
  renseigne, piste, somme ou combat, puis la touche ; un troisième, où une compagnie de l'IA remplit le même mandat avant lui.
- **Ne change pas** : aucun écran neuf (offre du lieu, carnet, carte, journal, séquence de jets) ; aucun verbe neuf.
- **Irréversible** : rien.
- **Hors de ce plan, au même ticket** : bandes, embuscade, fief, guildes (DSLF 104 l.33-41), Brunner (DSLF 105).

## Inventaire : ce qui porte le lot

| Besoin | Existant |
|---|---|
| Qui est hors la loi, où, pour quoi | `Casier.horsLaLoi`, `Casier.gravite` (`engine/justice.ts`) |
| Prendre une mission et être payé | contrat : offre à `when` qui pose un objectif (`contratsOuverts`, `prendreLOffre`, `setObjective`, `montantAuSolde`) |
| Une offre calculée | `offreQuiDeveloppe`, vue d'état de `placeServices` |
| L'IA prend le contrat, puis le mène | but `servir`, `prendreUneOffre` ; `conduiteDuQuand` |
| Deux compagnies se battent hors de leurs factions | `seBattent`, par `reclame` (grief) |
| Des Tests opposés entre membres réels de deux compagnies | bras de fer : paire de `monoStep` à `groupe`, `testDeRegle`, `resolveOpposed` |
| Un geste par tour, joué par une table | `gestesDuTour`, `jugerLeTour` (`justiceDuTour.ts`) |
| Lever une compagnie par profil déclaré | `ReglageDuTour.levees` et `reponses`, `poserUneCompagnie` |
| Mettre en geôle ; rendre à sa compagnie | op `emprisonner` ; `transfererLeReserviste` |

## Modèle

**Le mandat vit sur la personne recherchée**, comme le grief vit sur l'objet pris : `Casier.mandats`, une liste de
`{ lieu, vivant, mort?, poseur? }`. `lieu` : celui dont le tableau l'affiche et où la prime se touche. `vivant`, `mort` : la prime,
en sous de cuivre, selon l'état de la cible ; sans `mort`, la cible est due vivante. `poseur` : la faction qui paie de sa bourse ; absent, le
tribunal paie. Un module de lecture, `noyau/mandats.ts`, pendant de `griefs.ts`. Un mandat est **ouvert** tant que son
porteur vit, libre. Remplir le mandat, acquitter ou arrêter la cible le retire : aucun état « pris » ne survit sur elle.

**Le tableau** : une sorte d'établissement, `tableau-d-annonces`, au champ `affiche` de `lieux-services.json`. Elle affiche les
mandats de son lieu ; `placeServices` lui ajoute une offre-contrat par mandat ouvert (`offreDuMandat`), lue dans sa vue d'état comme
les niveaux effectifs. Le `tableau-de-la-place` de Skeggi prend cette sorte, ses offres de donnée inchangées ; Ubersreik en
reçoit un à la Marktplatz, les villes à poste du Guet des Chroniques aussi. `lieuxDesContrats` unit aux lieux statiques, mémoïsés, ceux des mandats
ouverts : l'annonce au journal, l'IA et l'écran suivent sans autre branchement.

**L'offre** pose l'objectif de la chasse, à `when` toujours vrai pour rester un contrat ; elle ne se propose pas à la
compagnie de la cible. Sans `exclusif` : les rivaux se disputent un avis affiché (DSLF 102 l.9). L'objectif porte `mandat: { cible }`, champ neuf
de `setObjective` et d'`Objective` : il échoue à la relecture dès que le mandat n'est plus ouvert (`solderLesObjectifsAtteints`).
Remplir le mandat le remplace, chez le preneur, par « toucher la prime » : même clé, `quand` de `position` au lieu du
mandat, `montantAuSolde`, `poseur`. Les objectifs des rivaux échouent.

**Trois sources de mandats, une op** `mandat { vivant, mort?, poseur? }` jouée sur la personne ; elle s'affiche au tableau le plus proche
par les routes, comme la geôle la plus proche. Sans tableau joignable, aucun mandat.

1. *L'avis de recherche* : la table `interpellation` (et celles qui mettent hors la loi) joue `rangeeDeTable` de `avis-de-recherche` par la gravité du délit,
   avant `delitSolde`, qui l'efface. Tout héros mis hors la loi en reçoit un, celui du joueur compris.
2. *Le mandat aléatoire* (DSLF 104 l.67-90) : au `poste-du-guet`, l'offre « Traîner au tribunal » joue un Test de Ragot
   Intermédiaire (+0) ; à chaque DR, un tirage de `crimes-de-mandat` (D10) puis de `primes-de-mandat` (D10).
3. *La prime privée* : à Skeggi, sans tribunal, la maisonnée du négociant paie pour les déserteurs d'une expédition réfugiés
   au Cast Away (Lustria 22 l.17).

**Le fugitif** : une compagnie cachée, levée par `poserUneCompagnie` sous un profil que le jeu déclare. Deux levées : celle d'une faction au
réglage (`levees`, Skeggi, faction `deserteurs`), et l'op `fugitif { recrues, gravite, puis }` des rangées de `crimes-de-mandat`, sous
le profil `ReglageDuTour.fugitifs`, à un lieu tiré au dé ; `puis` se joue sur son premier membre. Le profil de compagnie gagne
`cachee`, et `recherche`, les ops jouées sur le premier membre à la levée.

**La cachette** : `Compagnie.cachee`, la liste des compagnies qui connaissent son lieu. Une compagnie cachée tient son lieu ;
`compagniesEnVue(s, pour)` est la seule porte des lecteurs qui l'ignoraient : `enLice`, `compagniesDuPlan`,
`factionsPresentes`, `compagnieDeLaFactionAuLieu`. Une cible non cachée se chasse tout de suite.

**La traque** (`noyau/traque.ts`) se joue à la clôture du tour, avant la justice, un geste par compagnie qui porte une chasse, IA et joueur ; le
membre le meilleur au Test jette :

1. sans piste, au lieu du mandat : table `renseignements`, `choix` d'un pot-de-vin puis Test de Ragot (+2 DR s'il est payé, DSLF 104 l.9) ; réussi, l'op
   `piste` donne le lieu de la cachette ;
2. avec piste, au lieu de la cachette : table `pistage`, Test de Pistage ; réussi, l'op `piste` débusque ;
3. la cible au même lieu, en vue : la sommation, paire de Tests nommés de la règle `chasse-a-l-homme`, Intimidation contre Calme, à
   −30 ou +0 si les termes sont favorables. Rendue, elle est prise. Sinon, à charge légère, elle fuit : paire Athlétisme ;
   rattrapée, prise ; perdue, elle se cache ailleurs (`deplacerCompagnie`), la piste éteinte. À charge lourde, elle se bat : la rencontre du tour suivant.

**Le combat** est celui du tour : `seBattent` et `hostileAuLieu` lisent `pourchasse(s)` comme ils lisent `reclame`. À l'issue, une cible du camp
vaincu est remplie par la compagnie du camp vainqueur qui la chasse : vivante, elle est prise ; morte, le mandat rend `mort`, ou, dû vivant, se perd.

**Pris vivant** : avec un délit au casier, `emprisonner` à la geôle la plus proche, le procès de la justice s'applique tel quel ; sans délit, sous
un `poseur`, il est rendu à une compagnie de la faction qui paie.

**L'IA** : `conduiteDeLObjectif` lit `mandat` : sans piste, `defendre` le lieu du mandat ; avec piste, ou cible en vue, `chasser` son
lieu, que `CANDIDATS.chasser` admet comme il admet ceux du Guet. La prime à toucher suit déjà `position`.

## Lots

1. Atlas DSLF 097-105 et sa dette (`raw.manifest.json`).
2. Mandat, tableau, offre, objectif, prime, avis de recherche ; contenu d'Ubersreik, des Chroniques et de Skeggi.
3. Cachette, fugitifs, traque, sommation, prise, mise à mort, conduite de l'IA ; les trois parcours du critère de fini.

Une PR, posée sur `chantier/7420` jusqu'à sa fusion.

## Lectures et valeurs maison (à consigner au ticket)

- P1. Une prime « mort ou vif » vaut moitié plus pour un vivant : le livre dit « higher » sans chiffre (DSLF 102 l.23).
- P2. Le visage détruit n'ôte pas la prime : le corps s'inspecte, les compagnons témoignent (DSLF 102 l.25).
- P3. Tuer une cible due vivante : le mandat est perdu, et le chasseur répond d'un délit Odieux, le meurtre (DSLF 102 l.21) ; sous un `poseur`, sans tribunal, il n'en répond pas.
- P4. Le captif est remis à la geôle la plus proche, qui en donne quittance : la prime se touche au lieu du mandat.
- P5. Une cible à plusieurs mandats n'en remplit qu'un par capture, le mieux payé de ceux que porte le preneur ; les autres tombent.
- P6. « The number of warrants available is equal to +SL » se lit tel quel : une Réussite à 0 DR n'en ouvre aucun.
- P7. La prime d'un avis de recherche suit la gravité du délit : rangées 6 à 8, « échappé », 8, 10 ou 15 couronnes ; un
  délit Mineur ne vaut aucun mandat.
- P8. Termes favorables et charge légère : délit Mineur ou Modéré, ou aucun (« particularly if their charge is minor », DSLF 104 l.17-21).
- P9. Le tribunal d'une ville siège à son poste du Guet, où la justice du tour juge : on y traîne pour trouver un mandat.
- P10. Les prix de Skeggi : ceux de la rangée 3 du livre, 5 couronnes, vivant seulement : l'expédition veut ses hommes.
