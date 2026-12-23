# Taverne engendrée : le générateur rend un établissement (#7489, fiche 01)

Ticket: #7489

Plan du 2026-12-23, audité et jugé en deux rondes le même jour, corrigé. S'appuie sur le générateur composé
(`docs/plans/2026-12-22-generateur-compose.md`) et sur le registre de *Taverns of the Old World* (TAV, PR #7534).

## But et critère de fini

Une taverne tirée est un établissement de la carte comme un autre : son enseigne, sa carte et ses prix, ses lits, ses
clients à qui soutirer un ragot. Fini quand la DoD de la fiche 01 (commentaire 7957604251 de #7489) est tenue par des
tests et jouée dans un scénario de test, et qu'un second générateur (une boutique de fixture) joue le même système.

## Règle

- Rang : 2d10, une colonne en ville, une à la campagne ; le relais de poste est de rang Argent, +3 au jet de couchage
  (TAV 04 ; TAV 18).
- Nom : d100 (TAV 06). Ambiance : d10, +5 au rang Argent, +10 au rang Or (TAV 07). Particularité : 2d10, mêmes
  modificateurs (TAV 08) ; l'exotique se tire sur sa table (TAV 09).
- Personnel, boisson, nourriture, couchage : un d10 chacun, sur la table du rang ; « and roll again » ajoute un second plat
  (TAV 10). Lecture : un jet par colonne, puisque le relais n'ajoute +3 qu'à celui du couchage.
- Un « Skeleton Staff » n'a pas de cuisinier : son plat est de mauvaise qualité, même tiré normal (TAV 11).
- Boissons et plats : prix, Test et nombre de Tests par consommation (TAV 16). Menu au prix normal, menu fin au double, menu
  somptueux au triple (TAV 16). Mauvaise qualité (TAV 17) : plat à moitié prix, boisson au prix plein ; un Test Facile (+40) la
  remarque ; 1d10 par consommateur, 1 expose à la Courante galopante. Mauvais lit (TAV 18) : moitié prix, 1 expose à la
  Vérole urticante.
- Capacité, jeux, spectacle : d10 sur la table du rang (TAV 20) ; mises de 3 sc, 2/– et 1 CO selon le rang (TAV 24).
- Clients : 2d10, +5 ou +10 selon le rang ; criminels et exotiques : 1d10 (TAV 21 à 23). Chacun a sa Difficulté de Ragot.

## Ce qui existe et sert

- L'établissement de la carte `placeServiceSchema` : `kind`, `label`, `rest`, `offres`. Ajout à la carte de la partie :
  `etablissementNeuf`, `etablissementAjoute`, `ecrireLaCarte`, comme `batir` (`developpement.ts`).
- Offres : `offresDEtablissementSchema`. Prix au Marchandage : le calcul de `offreAuNegoce`, extrait et partagé par `prixPct`.
- Boire et manger : l'offre donne la possession (`giveTrapping`) ; le héros la consomme, sous son propre Test. Le risque d'un
  mauvais plat est dans le `consumable` de la possession : `rollTable` en ligne d'un d10, 1 joue `exposeDisease`. Il se jette
  donc par consommateur.
- Risque du lit : `couchages[].risque`, jeté par dormeur (`restFlow.ts`).
- Rumeur d'auberge : `ouvrirLEtablissement`, écran `rumeurs` (`innFlow.ts`), dont l'offre d'un établissement joue l'Effet.
- Jeux : Effet `openTavernGames`, treize jeux dans `tavernGames.json`.
- Tables de `tables.json` : rangée à `id`, `label` français, `descRef` vers le texte VO.

## Ce qui naît

1. **Sortie `etablissement`** du générateur :
   `{ genre: 'etablissement', sorte: { id }, nom: <étape>, offres: [offre…], apports: [{ etape, parRangee }] }`.
   - `offres` : le répertoire du générateur, chaque offre écrite une fois.
   - `apports[].parRangee[<rangée>]` : `{ offres?, remplace?, rest?, prixPct? }`. Une rangée absente n'apporte rien ; une
     rangée inconnue est refusée au chargement.
   - Composition dans l'ordre des `apports`, chacun sur le résultat des précédents : `remplace` échange une offre présente
     contre une autre du répertoire, ou l'ôte (`null`) ; `offres` s'ajoutent, une fois chacune ; `prixPct` s'applique aux prix
     littéraux des offres, jamais aux lits, à l'arrondi du Marchandage. Les échanges d'une même rangée sont simultanés. Les
     `rest.couchages` de plusieurs étapes se réunissent par id ; deux étapes qui écrivent le même id sont refusées.
   - Les offres du type (`dormir`, `informations`) restent.
   - Un établissement d'une autre sorte que celle du générateur est refusé, à l'éditeur comme au chargement.
2. **Étape facultative** `si: { etape, rangees }` : tirée si l'étape lue a donné l'une de ces rangées. Un `selon`, un `mod`, un
   `nom` ou un autre `si` qui lisent une étape facultative sont refusés ; un `apport` non. Elle sert le second plat (un seul de plus : sa propre
   mention « roll again » s'arrête là), la seconde capacité, la particularité exotique, le client criminel ou exotique.
3. **Dés imposés** `des: { <étape>: dé }`, facultatif, sur l'Effet `engendrer` et sur le geste « Tirer » : l'auteur fixe la
   situation (ville, campagne, relais) et laisse tirer le reste. Une étape imposée est écrite, elle ne s'ouvre pas à la porte des
   jets. Étape inconnue ou dé hors table refusés au chargement.
4. **`PlaceService.tirage`** (`tirageDuGenerateurSchema`). Cœur pur `etablissementTire(service, gen, tirage, cat)`, jumeau
   d'`avecLePnj` : réécrit `label`, `rest`, `offres` et `tirage` ; tout autre champ de l'auteur reste. L'éditeur montre
   toutes les rangées tirées. L'écran du lieu ne montre que les étapes que le générateur déclare vues (`vues: [<étape>…]`) :
   ambiance, personnel, capacité, spectacle. Une particularité ou un client peut être un secret (TAV 09) : le joueur n'en voit que
   l'offre, dont le libellé dit l'apparence.
5. **`engendrer` à sortie `etablissement`** : `lieu?` (`refDeLieuSchema`) ; absent, le lieu du groupe. Avec `etablissement`, celui
   de l'auteur est réécrit ; sans lui, un établissement neuf s'ajoute au lieu. Les sites qui lisent un `engendrer` sans
   `entityId` comme une affaire (`objectifsDeLOffre`, `ecrireLaSortie`, `controleDuPersonnageEngendre`) lisent la sortie du générateur.
6. **Éditeur** : le geste porte l'établissement (`{ geste: 'tirer', generateur, etablissement, des? }`, `relancer` de même), sur le
   patron d'`ajouterCouchage`. « Figer » ôte `tirage`, comme pour un PNJ : l'auteur retouche ensuite par ses formulaires.
7. **Ragot selon le client** : `ouvrirLEtablissement` à l'écran `rumeurs` reçoit `difficulty?`. Deux étapes de clients ; chaque
   rangée apporte l'offre « Parler à … » à sa Difficulté, à côté du recueil d'informations du type. Le joueur choisit à qui parler. Une
   Difficulté double (tribuns, joueurs en pleine partie) donne deux offres. Un client sans Difficulté imprimée, ou qui « ne fait pas
   de confidences », n'apporte pas d'offre.
8. **Belle chambre** : un cinquième id de couchage. Un établissement à `couchages: []` refuse le repos, avec sa raison.
9. **`openTavernGames`** reçoit `jeu?` et `stakeBrass?` : le jeu tiré, seul offert, à la mise de l'établissement
   (`offreDeTaverneSchema`). *Scarlet Empress* entre à `tavernGames.json` (NADJ 16).

## Donnée

- `trappings.json` : naissent petite bière (pinte), bière forte, alcools rude et excellent, vins fin et légendaire, en-cas,
  ragoût, plat simple, leurs formes fines, repas fin et somptueux, et les plats et boissons de mauvaise qualité que les tables
  donnent ; leur `description` porte le Test Facile (+40) qui les remarque, jamais leur libellé. `biere-pinte`,
  `vin-spiritueux-verre`, `spiritueux-pinte`, `repas-auberge` servent ; la Difficulté `maison` des deux premières cède à TAV 16
  (Accessible +20). Naît aussi la bière naine à la pinte (9 s, trois Tests) ; celle de Bugman a sa
  propre règle (LDB 66) et ne change pas.
- La nourriture tirée apporte aussi le couchage `repas`, à son prix et avec son `risque`, qui lève la faim de la nuit ; l'en-cas non.
- `tables.json` : situation (maison), rangs, nom, ambiance, particularités, quatre tables par rang et la nourriture d'un personnel
  réduit, capacité, jeux et spectacle par rang, trois tables de clients.
- Particularités jouées : prix (+25 %, plafond du livre pris pour valeur maison ; moitié prix sur boissons et plats), sans plat, plats
  de mauvaise qualité et personnel réduit (le même `remplace`), tournoi (mise doublée). Les autres, dont « rang d'au-dessus » et
  « d'en dessous », sont le texte de leur rangée : l'auteur échange les offres.
- `creatures.json` : les douze profils de personnel (TAV 12 à 15), par le skill `integrer-des-pnj`.
- Les cinquante événements de taverne du livret d'écran (GMB, « You Find Yourself in a Tavern ») : une table sans opération, que tire
  l'offre « Passer la soirée » par `rollTable`. Le texte extrait perd des rangées (15 à 20, 55-56) : relu au PDF d'abord.

## Hors du plan

- L'accueil selon le Statut : fiche 02.

## Lots

| Lot | Fichiers | Preuve |
|---|---|---|
| T1 | `grammaire/generateur.ts`, `defs/generateurs.ts`, `noyau/generateur.ts`, `worldmap.ts` (`tirage`), calcul de prix partagé | taverne et boutique de fixture, même graine même établissement, `si`, `remplace`, fautes au chargement |
| T2 | `effets.ts`, `engendrer.ts`, `combatEffects.ts`, `innFlow.ts`, `lieuFlow.ts`, `lieuEnVue.ts`, `hebergement.ts`, `restFlow.ts`, `hote/ecran.ts`, `tavernFlow.ts`, `fr.ts` | établissement ajouté, puis d'auteur réécrit ; save au milieu ; offre prise ; ragot à la Difficulté du client ; sans lit, pas de nuit |
| T3 | `edition/session.ts`, `hote/editeur.ts`, `sceneEditLecture.ts` | gestes, refus, garde des champs éditables |
| T4 | données et Atlas, après #7534 | sonde de fidélité au livre, `reconcile.mjs`, `docs:check` |
| T5 | profils de personnel, scénario de test : entrer, lire la carte, boire, manger, dormir, soutirer un ragot | scénario au catalogue réel |

T1, puis T2 et T3 en parallèle (T3 demande à T2 ses clés de `fr.ts`), puis T4, puis T5.
