# Les chasseurs de primes : mandats, tableaux, traque, capture (MyEdO/game#7467)

Ticket: #7467

Atlas : `docs/raw/4e/hors-la-loi.md` (DSLF 097 à 105). Socle : la justice de MyEdO/game#7420 (`Combatant.casier`,
`EtatDeJeu.detenus`, ops de la justice, `justiceDuTour.ts`), dont ce lot part.

## Cadrage

- **But réel** : une compagnie, celle du joueur ou de l'IA, lit une prime au tableau, piste sa cible, la prend vivante ou la
  tue, et touche la prime due.
- **Demande de laurent, 2026-12-22** : les primes sont au tableau de Skeggi, à côté des contrats, et à un tableau d'Ubersreik.
- **Critère de fini** : trois parcours de noyau déterministes à graine. Ubersreik : une prime s'affiche, le groupe la prend, somme ou
  combat sa cible, puis touche la prime ; Skeggi : de même pour les déserteurs ; Ubersreik encore : une compagnie de l'IA
  remplit le mandat avant lui.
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

Deux juges neufs ont relu ce plan le 2026-12-22 (doublons, puis mécanique sondée). Ce qui suit en tient compte.

**Le mandat vit sur la personne recherchée**, comme le grief vit sur l'objet pris : `Casier.mandats`, une liste de
`{ lieu, vivant, mort?, gravite?, poseur? }`, un par lieu, le plus lourd gardé. `lieu` : celui dont le tableau l'affiche et où la prime se
touche. `vivant`, `mort` : la prime, en sous de cuivre, selon l'état de la cible ; sans `mort`, la cible est due vivante. `gravite` : le délit
dont elle répondra, que `delitSolde` a effacé de son casier. `poseur` : la faction qui paie ; absent, le tribunal paie. Un module de
lecture, `noyau/mandats.ts`, pendant de `griefs.ts`. Un mandat est **ouvert** tant que son porteur vit, libre.
Remplir le mandat, acquitter ou arrêter la cible le retire : aucun état « pris » ne survit sur elle.

**Le tableau** : une sorte d'établissement, `tableau-d-annonces`, au champ `affiche` de `lieux-services.json`. Elle affiche les
mandats de son lieu ; `servicesDuLieu` lui ajoute, par la vue d'état de `placeServices`, une offre-contrat par mandat ouvert (`offreDuMandat`).
Le `tableau-de-la-place` de Skeggi prend cette sorte, ses offres de donnée inchangées ; Ubersreik en reçoit un à la
Marktplatz. `lieuxDesContrats` unit aux lieux statiques, mémoïsés, ceux des mandats ouverts : l'annonce au journal, l'IA et l'écran suivent
sans autre branchement.

**L'offre** pose l'objectif de la chasse ; elle ne se propose pas à la compagnie de la cible. Sans `exclusif` : les rivaux se disputent un
avis affiché (DSLF 102 l.9). L'objectif porte `mandat: { cible, refus? }`, champ neuf de `setObjective` et d'`Objective` : il
échoue à la relecture dès que le mandat n'est plus ouvert ou que la cible est de sa compagnie. Remplir le mandat remplace
la chasse, dans le même geste et sous la même clé, par « toucher la prime » : `quand` de `position` au lieu du mandat,
`montantAuSolde`, `poseur`. Les objectifs des rivaux échouent. Une partie dérivée (`rencontres: 'jouees'`) ne relit pas les
objectifs : le monde les solde au rapport.

**Deux sources, une op** `mandat { vivant, mort?, poseur? }`, jouée sur la personne, qui lit la gravité au casier, au tableau le plus proche par les routes, comme la geôle ;
sans tableau joignable, ou sans délit ni `poseur`, aucun mandat.

1. *L'avis de recherche* : la table `avis-de-recherche` lit la gravité du casier par des `si` ; la fuite d'`interpellation` la joue avant
   `delitSolde`. `peine-banni` ne la joue pas.
2. *La prime privée* : à Skeggi, sans tribunal, la bande du sterk, dont la maisonnée garde la tour, paie pour les déserteurs d'une
   expédition, au grand jour au Cast Away (Lustria 22 l.17). Une levée (`ReglageDuTour.levees`) les amène ; `puis`, les ops que la levée joue sur le
   premier membre de la compagnie, porte leur mandat.

**La chasse** (`noyau/chasse.ts`) se joue à la clôture du tour, avant la justice : un geste par compagnie en lice qui porte une chasse et se tient
au lieu de sa cible, IA et joueur. La sommation, paire de Tests nommés de la règle `chasse-a-l-homme`, Intimidation contre Calme, à −30 ou +0
sous des termes favorables. Rendue, la cible est prise. Sinon, à charge légère, elle fuit : paire Athlétisme ; rattrapée, prise ; perdue, sa
compagnie gagne un lieu voisin. À charge lourde, elle se bat : `mandat.refus`, et la rencontre du tour suivant.

**Le combat** est celui du tour : `seBattent` lit `refus` comme il lit `reclame` ; `hostileAuLieu` ne le lit pas, une chasse ne
conquiert rien. À l'issue, la première compagnie du camp vainqueur qui chasse un membre du camp vaincu remplit son mandat : vivant, il est
pris ; mort, le mandat rend `mort`, ou, dû vivant, se perd (P3).

**Pris vivant** : sous un `poseur`, il est rendu à une compagnie de la faction qui paie ; sinon l'op `delit` lui rend sa charge et la table
`sanction-du-guet` le remet à la justice.

**L'IA** : `conduiteDeLObjectif` lit `mandat` : `chasser` au lieu de la cible, que `CANDIDATS.chasser` et `VALEURS.chasser` admettent comme
ceux du Guet. La prime à toucher suit déjà `position`. À Ubersreik, une compagnie de chasseurs de primes (DSLF 104 l.51-65), faction neuve, pèse
`servir` : c'est la rivale du joueur.

**La vie des compagnies** : une compagnie dont un membre porte un mandat ouvert tient au monde ; une compagnie sans membre ni détenu se dissout.

## Lots, une PR chacun

1. **La boucle, sur une cible au grand jour** : Atlas DSLF 097-105 et sa dette ; tout le modèle ci-dessus ; contenu d'Ubersreik et de Skeggi ; les
   trois parcours. Posée sur `chantier/7420` jusqu'à sa fusion.
2. **Les cibles cachées** : `Compagnie.cachee`, renseignements et pot-de-vin, pistage (DSLF 104 l.3-13), mandats aléatoires au tribunal, leur
   plafond (DSLF 104 l.67-90), évadés de geôle, tableaux des Chroniques.

## Lectures et valeurs maison (à consigner au ticket)

- P1. Une prime « mort ou vif » vaut moitié plus pour un vivant : le livre dit « higher » sans chiffre (DSLF 102 l.23).
- P2. Le visage détruit n'ôte pas la prime : le corps s'inspecte, les compagnons témoignent (DSLF 102 l.25), maison.
- P3. Tuer une cible due vivante : le mandat est perdu, et le premier membre debout du chasseur répond d'un délit Odieux, le meurtre (DSLF 102 l.21), par la table `meurtre-d-un-recherche` ;
  sous un `poseur`, sans tribunal, il n'en répond pas.
- P4. Le captif est remis à la geôle la plus proche, qui en donne quittance : la prime se touche au lieu du mandat.
- P5. Une cible à plusieurs mandats n'en remplit qu'un par capture, le mieux payé de ceux que porte le preneur ; les autres tombent.
- P6. Un avis de recherche suit la gravité du délit : « Fugitive from justice… Must be alive », 5, 8 ou 10 couronnes pour Modéré, Grave ou Odieux
  (DSLF 104 l.83-85) ; un délit Mineur n'en vaut aucun.
- P7. Termes favorables : délit Mineur ou Modéré, ou aucun ; à ce même seuil, qui ne se rend pas fuit, au-delà il se bat. Le livre dit
  « minor » et « likely execution » (DSLF 104 l.17-19) ; la frontière est maison.
- P8. Les déserteurs de Skeggi valent la rangée 3 du livre, 5 couronnes, vivants seulement : l'expédition veut ses hommes.
- P9. Le dernier héros vivant du groupe n'est jamais pris (J5 de MyEdO/game#7420) : la chasse continue, aucune prime n'est due. Amendé le 2026-12-23 (MyEdO/game#7658) : là où un tour de campagne mène la partie, un chasseur le livre à la justice ; dû à une compagnie qui paie, il reste intouchable.
