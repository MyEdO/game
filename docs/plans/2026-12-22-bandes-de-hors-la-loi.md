# Les bandes de hors-la-loi : rejoindre, mener, régner (MyEdO/game#7467, troisième PR)

Ticket: #7467

Atlas : `docs/raw/4e/hors-la-loi.md` (« Rejoindre une bande », « Revenus du hors-la-loi », « Former une bande », « Bâtir un fief »). Source :
DSLF 098 l.5-7, 099 l.23-51, 100 l.5-9 ; la bourse, DSLF 027 l.29-77. Socle : le gang (`2026-12-21-gang-dslf.md`) et les deux premières PR
du ticket.

Un auditeur du neuf, puis un juge, ont relu ce plan le 2026-12-22 (« exécuter après corrections ») ; ce qui suit intègre leurs constats.

## Cadrage

- **But réel** : jouer un bandit. laurent, 2026-12-22 : « On va pouvoir jouer des bandits alors ? », « Et avoir son fief ? ».
- **Critère de fini** : dans Chroniques, dont le joueur ouvre un interlude où il se tient (`semaine`), un parcours à graine à
  l'auberge isolée du Swollen Corpse : un héros hors-la-loi y rejoint la bande de l'IA après son initiation, vit de ses Revenus avec leurs complications ; dans une
  ruine sans maître, il forme sa bande, passe chef, la change en fief, passe roi des bandits ; sa bande dépérit s'il la délaisse.
- **Ne change pas** : le gang et ses Activités, la reconnaissance du hors-la-loi (`hors-la-loi-reconnu`, MyEdO/game#7420), les écrans.
- **Tranché** : la bande n'est ni le gang de DSLF 058 ni l'Entreprise `entreprise-bande` d'ADE3 ; un héros peut tenir les trois.
- **Irréversible** : rien.
- **Hors de ce lot, dans la PR suivante du ticket, à son propre plan** : l'embuscade sur une route, le barrage (Pose de pièges contre Chevaucher
  ou Conduite), le détroussement (Intimidation contre Calme, Peur pour un Personnage), l'IA qui les joue, les mandats 9 et 10 contre des chefs
  de bande, et les tables de traits de DSLF 100 l.21-34, l.68-81.

## La bande est un établissement, comme le gang

Sorte neuve `bande-de-hors-la-loi` de `lieux-services.json` : `bienDeHeros`, deux `niveaux` au coût nul (la bande, le fief), `quotaParNiveau: 1`,
`entretien`, `marques`. Tout le reste existe : `adherer`, `batir`, `developper`, `niveauPerdu`, `marquer`, la bande dissoute au niveau 1
(`dechoir`). La bande vit où elle campe : on la rejoint et on la mène sur place.

| Besoin | Existant étendu | Changement |
|---|---|---|
| Un entretien que plusieurs Activités rendent | sorte, champ `entretien: { id }` ; `entretiensManques` | `entretien` : une liste d'Activités, une seule suffit ; le gang migre |
| Savoir qu'un héros tient une bande, où que ce soit | Condition `etablissements { duHeros }`, `batisDeLaCarte` déjà sans lieu | `duHeros: 'ici' \| 'partout'` ne naît pas : champ `partout: true`, admis avec `duHeros` seul |
| Un Niveau de carrière qui demande une bande, un fief | `refusDuChangementDeCarriere`, à côté de `refusDOffrande`, dispensé `horsPartie` | `careerLevels.json` reçoit `champsDAcces` (`when`, `refus`) aux niveaux 3 et 4 de `hors-la-loi` et `hors-la-loi-5e`, jugé sur le héros seul (`refusDAccesDuPreneur`) ; la donnée lève elle-même la réserve sans la règle optionnelle `mener-une-bande` ou sans `interlude-actif`, et un jeu qui n'ouvre aucun interlude éteint la règle (`regles` de sa composition : le jeu de rôle, le roguelite) |
| Les Revenus d'un hors-la-loi appellent une suite | `appliquerLActivite`, la rangée jouée sur un héros | `careers.json`, champ `suiteDesRevenus` : un Flow joué une fois l'Activité dépensée ; aucun par une Source d'Entreprise |
| Un camp menacé ferme les Revenus | `when` d'une Activité, jugé sur le preneur seul (`refusDeLActivite`) | en donnée : `revenus` et `revenus-5e` se refusent sous l'effet durable `camp-menace` |
| Une rangée tirée pendant les Activités en ôte | op `activitesDIntermede`, que seul le dénouement du tirage retranche | jouée en phase d'Activités, elle retranche `left` sur-le-champ ; forme `toutes` |

**Activités** (`activities.json`, à `flow`, sans code) :

- `rejoindre-une-bande` : Ragot, puis l'initiation, un délit Grave (`delit`), dont dispense la Condition `casier` ; `adherer`.
- `former-une-bande` : `when` carrière de hors-la-loi, aucune bande à soi où que ce soit ; `batir`, qui fait quitter
  celle d'un autre (`carteQuittee`).
- `soigner-le-camp` : Survie en extérieur ; pose la marque `bon-camp`, une clôture, dès l'interlude suivant.
- `amenager-un-antre` : Test ; pose la marque `antre`, sans durée.
- `batir-un-fief` : `when` niveau 1 et marque `antre` ; Commandement ou Intimidation, au choix, opposé au Calme du chef voisin, +2 DR au seul Commandement
  sous `bon-camp` ;
  `developper`.
- `lever-le-camp` : lève l'effet durable `camp-menace`.

`entretien` : `revenus`, `revenus-5e`, `soigner-le-camp`, `amenager-un-antre`, `batir-un-fief`, `lever-le-camp`. Bâtir compte déjà
(`entretiensManques`).

**La table `complications-des-revenus-de-hors-la-loi`** (D10, DSLF 099 l.31-41), tirée au choix du joueur (« they may decide ») :

| d10 | Effet |
|---|---|
| 1 | au chef ou au roi, marque `homme-perdu`, l'interlude suivant : `batir-un-fief` interdit, un niveau de moins ; rien au simple bandit |
| 2 | effet durable `camp-menace`, jusqu'à `lever-le-camp` |
| 3-4 | `activitesDIntermede` : plus aucune Activité cet interlude |
| 5-6 | un tirage à `contenu-d-une-bourse` |
| 7-8 | au chef, `choix` : payer le tribut, ou `niveauPerdu` ; au membre et au solitaire, rien : le roi s'en prend aux bandes |
| 9 | `delit` Grave, puis `mandat`, mort ou vif, là où un tableau l'affiche ; et un `effetsDeclenches` au prochain combat, qui fait venir un `chasseur-de-primes-dslf` ennemi (`allyOfCaster: false`), gardé jusqu'à lui |
| 10 | deux tirages à `contenu-d-une-bourse` |

Tables de DSLF 027 : `contenu-d-une-bourse` et `objet-compromettant`, 2D10 chacune, une rangée par résultat du livre, l'objet au butin du héros. Le tribut de la rangée 7-8 est une
table à part (`tribut-au-roi-des-bandits`) : son dé ne se jette que pour un chef.

**Contenu** : Chroniques, une bande de l'IA, que tiennent les bandits, à l'auberge isolée du Swollen Corpse (le Cercle du Reikwald est aux cultistes et aux
hommes-bêtes). Le chef voisin que l'on rallie est le profil *Outlaw Chief* de DSLF 100, saisi avec l'*Outlaw* dans ce lot.

## Lectures et valeurs maison

- P18. Trouver une bande : Ragot Complexe (−10) ; le livre la dit « hard » sans nommer de Difficulté (DSLF 098 l.5).
- P19. L'initiation est un délit Grave au dossier du héros ; qui a déjà un casier en est dispensé (« if you aren't particularly notorious », DSLF 098 l.5).
- P20. La part d'un membre suit le quota du gang : une pièce de l'Échelon par niveau et par mois. La plus grande part du chef est son Statut (DSLF 098
  l.7, sans chiffre). Impayé, le quota reste dû et rien d'autre ne suit : le livre n'en dit rien.
- P21. Former une bande ne coûte rien et n'a pas de Test : le livre n'en demande pas (DSLF 099 l.43). Elle
  campe dans les bois du lieu où elle se forme. Ses deux hors-la-loi sont
  des figurants que son niveau représente.
- P22. L'Antre s'aménage par une Activité, Survie en extérieur Intermédiaire (+0) : « ruins or caverns » suffisent, sans prix (DSLF 100 l.5).
- P23. Rallier la seconde bande : Intimidation ou Commandement Intermédiaire (+0), opposé au Calme du chef voisin, « sufficiently impressed or intimidated » (DSLF 100 l.9).
- P24. Une bande que son chef ne mène pas pendant un interlude perd un niveau ; au premier, elle se donne un autre chef (DSLF 099 l.45). La mener : y
  prendre l'une des Activités de la bande, sur place. Soigner le camp en est une : bien traités, les hors-la-loi attendent leur chef (DSLF 099 l.51).
  Des Revenus pris sur place comptent aussi, même par une Source d'Entreprise.
- P25. Le tribut au roi des bandits : 8D10 sous, ce qu'un Chef de bande de la 4e gagne par interlude, dans les deux éditions (DSLF 099 l.37, sans chiffre). Qui n'a
  pas la somme en poche subit le refus.
- P26. L'homme perdu ne dissout pas une bande : le livre en veut deux au moins, le chef le remplace, mais n'impressionne personne d'ici là, et le fief
  d'un roi compte un niveau de moins (DSLF 099 l.33).
- P27. Lever le camp prend une Activité et vaut l'une ou l'autre issue du livre : s'être défait du groupe, ou s'être établi ailleurs, dans les mêmes bois
  (DSLF 099 l.34). Il lève la menace sans déplacer la bande.
- P28. Une victime de grand chemin a la bourse d'un villageois, Bronze 3 (DSLF 027 l.31). Le monogramme d'un mouchoir ne change rien au jeu : le livre ne
  lui donne aucun effet.
- P29. La bande et le fief ne sont exigés qu'aux passages de Niveau en partie, sous la règle optionnelle `mener-une-bande` (DSLF 099 l.43 ; DSLF 100 l.9).
- P30. La fiole mystérieuse, sans contenu dit (DSLF 027), se tire : de l'alcool sur 1-5, l'une de cinq potions sur 6-10.
- P31. La prime du hors-la-loi que traque un chasseur est celle des crimes graves, 10 couronnes, mort ou vif (DSLF 099 l.38 ; DSLF 104 l.87).
- P32. Soigner le camp : Survie en extérieur Intermédiaire (+0) ; le livre n'en dit pas la Difficulté (DSLF 099 l.51).
- P33. L'homme perdu et la colère du roi des bandits frappent la bande là où elle vit : le chef qui vole loin de son camp n'en répond pas (DSLF 099
  l.33, l.37).
