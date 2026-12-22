# Les embuscades : guetter une route, barrer, détrousser (MyEdO/game#7467, quatrième PR)

Ticket: #7467

Atlas : `docs/raw/4e/hors-la-loi.md` (« Embuscade et vol de grand chemin », « Mandats aléatoires »). Source : DSLF 099 l.3-21 ; DSLF 104 l.67-90.
Socle : le tour de campagne (`src/noyau/tourDeCampagne.ts`), la chasse (`src/noyau/chasse.ts`) et les trois premières PR du ticket.

## Cadrage

- **But réel** : jouer un bandit, et croiser des bandits. laurent, 2026-12-22 : « On va pouvoir jouer des bandits alors ? ».
- **Critère de fini** : au tour de campagne, le groupe guette une route, y arrête une compagnie de l'IA et la détrousse, ou se bat ; une bande de
  l'IA guette la route où passe une proie et la détrousse ; le groupe en chemin tombe dans l'embuscade d'une bande, lui cède sa bourse ou s'y bat, sous la Peur
  s'il a perdu le Test. Suites de noyau sur fixtures, et un parcours à graine dans Chroniques.
- **Ne change pas** : les croisements de compagnies ennemies, le délit de tour des gangs et des pirates (`gestesDuTour`), le combat et son plateau.
- **Hors de ce lot** : les guildes de chasseurs et Brunner (DSLF 104-105), les avis nommés de DSLF 100. Les tables de traits de DSLF 100 l.21-81 sont des
  accroches de récit sans mécanique : consultables à l'Atlas, elles n'appellent rien ici.
- **Irréversible** : rien.

## Inventaire

| Besoin | Existant étendu | Changement |
|---|---|---|
| Passer le tour à guetter une route | `OrdreDeCampagne`, `ordresPossibles`, `memeOrdre`, `refusDOrdonner` | verbe `embusquer` : `{ verbe: 'embusquer', route }` |
| L'IA qui guette | but de campagne : `BUTS_DE_CAMPAGNE`, `CANDIDATS`, `VALEURS`, `ordres.buts` d'un profil | but `detrousser` |
| L'instant où une compagnie passe un point de sa route | `partFaite` ; `minuteDeLEtapeSuivante` ; `minuteDuProchainPas` | la recherche du seuil d'une Étape devient `minuteDuSeuil`, que le passage partage |
| Des Tests opposés de groupe au tour | `testDeRegle`, `monoStep` (`groupe`, `ligne.surLeDR`), `issueOpposee`, l'applier `chasse` | applier `embuscade` |
| « La pire Discrétion », « la meilleure Perception » | `membreAuTest` (`engine/skills.ts`), `groupe.sansSoutien` ; déjà fait à la Surprise (`applySurprise`) | aucun |
| Faire passer un objet, une bourse d'un porteur à l'autre | `patchDuTransfert`, `lotDeLObjet` | aucun |
| Le délit du voleur | op `delit`, `jouerLaRangee` | table d'une rangée `detroussement-de-grand-chemin` |
| Une bagarre sur une route | `RencontreDuTour { route, minute, camps }`, `poserLesRencontres`, `MapRoute.ambush` | une compagnie sans trajet y entre |
| La Peur de qui l'on intimide | `intimider` (`combatFlow.ts`) et `regles.peurInfligee` | le calcul de l'Indice devient une fonction partagée |
| La poser au début du combat | op `effetsDeclenches` (`onCombatStart`), déjà employée par `complications-des-revenus-de-hors-la-loi` | aucun |
| Céder sa bourse ou tenir tête | `choiceStep` | une étape de choix, `sommation` |
| Offrir le geste au joueur | `TrajetEnVue`, `departDuTrajet` | champ `guet` |

## Modèle

**L'ordre `embusquer`.** La compagnie garde son lieu et guette le milieu d'une route ouverte de ce lieu ; ni mer, ni voie fluviale, ni route en ville
(`enVille`). Sa position ne change pas : son logis, son entretien et les rencontres à son lieu suivent leur cours. Elle ne travaille pas. Vaincue, elle ne
guette pas (refus `compagnieVaincue`).

**La proie** (`proiesDe`). Au pas du tour où une compagnie en lice passe le milieu de la route guettée (`minuteDuSeuil`), la première bande en lice qui la
guette lui tend son embuscade si elle n'est ni de sa faction ni tenue pour alliée, si la bande n'est pas moins nombreuse qu'elle, et si un siège ne les tient pas
toutes deux. Un trajet que sa dernière rencontre a laissé au milieu n'y repasse pas : une embuscade par passage. La bande a joué son tour
(`OCCUPER_LE_TOUR`) : une embuscade par tour. Ces minutes entrent dans `minuteDuProchainPas`, et `reprendreLeTour` ouvre l'embuscade à son pas.

**La séquence** (`src/noyau/embuscade.ts`, sur le modèle de `chasse.ts`, étapes `embuscade`, meta `{ bande, proie, acte }`) :

1. *Repérage* : la meilleure Perception des voyageurs contre la pire Discrétion de la bande, seules, +0.
2. *Barrage*, pour des voyageurs montés ou en voiture, quand un bandit sait poser un piège : Piégeage contre Chevaucher (`monture`) ou Conduite d'attelage,
   +0, les voyageurs à +2 DR s'ils ont repéré. Ils l'emportent : ils passent.
   Sans barrage, qui a repéré passe, les autres sont arrêtés.
3. *Sommation*, à la seule proie que tient un siège : céder sa bourse sans combat, ou tenir tête (DSLF 099 l.13).
4. *Menace* : Intimidation contre Calme, +0, au Test de groupe comme la sommation des chasseurs. La bande l'emporte : une proie de l'IA cède la bourse et un
   objet de plus par DR net après le premier ; une proie que tient un siège prend Peur du meneur au début du combat, sauf immunité, et se bat. La proie
   l'emporte : on se bat sur la route.

**Le butin** (`detrousser`) : la bourse la plus garnie des voyageurs, puis leurs objets à prix, non équipés d'abord, les plus chers en tête ; tout va à qui
mène l'Intimidation, qui joue la table `detroussement-de-grand-chemin` au rang de la valeur prise, en sous : Grave jusqu'à une couronne, Odieux au-delà,
flagrant (DSLF 091 l.59-61).

**Le combat.** Une compagnie d'une rencontre de route qui n'a pas de trajet est la bande embusquée : cela se lit, rien ne se sauve de plus. Le combat dérivé
de la rencontre pose toutes ses compagnies sur la route (`partieDeLaRencontre`). Les camps sont ceux de toute rencontre (`campsDe`). Vaincue, la bande
l'est à son lieu (`vaincreAuLieu`) ; victorieuse, elle détrousse le vaincu, bourse seule, sauf la compagnie d'un siège. Le vaincu en chemin rebrousse,
comme après un croisement.

**L'IA.** But `detrousser` : seul candidat, le lieu où elle se tient, quand une proie doit passer ce tour le milieu d'une route qu'elle peut guetter ; valeur 1.
Elle lit les marches entamées et les ordres déjà donnés (`marchesAnnoncees`) ; un profil qui pèse `detrousser` ordonne après les autres. Au motif
`detrousser`, elle ordonne `embusquer` sur cette route. Le but n'étant pas `sevir`, elle ne tire pas d'autre délit ce tour. Dans Chroniques, le profil
`brigands` le reçoit au poids 1,5, devant ses autres buts.

**Journal** : fait `embuscade` { bande, proie, route, issue : `evitee` | `detroussement` | `combat` } ; le combat garde ses faits `rencontre` et `issue`. Le fait `ordre` nomme la route guettée.

**Écran** : `TrajetEnVue.guet` (geste, refus, donné), `null` hors d'un tour ou sur une route qui ne se guette pas ; un bouton de plus au choix du trajet (`departDuTrajet`) et une ligne à la vue texte.

**Mandats 9 et 10.** `mandat-du-tribunal` se tire au D10 : le chef de bande, 40 CO, et le roi des bandits, 80 CO, morts ou vifs, délit Odieux. La bande du
recherché l'attend au combat : `effetsDeclenches` au début du combat, op `summon` alliée, que lève `leverLEffetDurable` : deux `hors-la-loi-dslf` pour le
chef ; un `chef-de-hors-la-loi-dslf` et quatre `hors-la-loi-dslf` pour le roi. Aucune op neuve.

## Lectures et valeurs maison

- P34. L'embuscade se tend au milieu de la route : le livre ne donne ni lieu ni attente, « hours or even days » (DSLF 099 l.7).
- P35. La bande laisse passer qui la surpasse en nombre : « just the right target » (DSLF 099 l.7).
- P36. Sans barrage, faute de voyageurs montés ou d'un bandit qui sache poser un piège, le seul Test de Perception décide : le livre n'oppose le barrage qu'à Ride et Drive (DSLF 099 l.9).
- P37. À égalité parfaite des deux Tests, la bande n'est pas vue, les voyageurs passent le barrage et gardent leur bourse (`issueOpposee`).
- P38. La bourse prise est celle des voyageurs, non un tirage à la table des bourses : ils en ont une au jeu (DSLF 099 l.19).
- P39. Le délit suit la valeur prise, objets compris : Grave jusqu'à une couronne, Odieux au-delà, flagrant, au dossier de qui a menacé (DSLF 091 l.59-61).
- P40. Contre un joueur, la Peur suit l'Indice d'Intimider en combat de l'édition (`intimider-en-combat`), puis le combat s'engage (DSLF 099 l.21).
- P41. Le combat gagné par la bande de l'IA lui vaut la bourse, sans objet de plus ; jamais celle d'un joueur, que la défaite éprouve déjà.
- P42. La sommation à la bourse, comme celle des chasseurs, est un Test de groupe ; les Tests d'embuscade se font seuls, au meilleur contre le pire (DSLF 099 l.9).
- P43. L'escorte d'un chef de bande et d'un roi des bandits : la bande et le fief au plus petit effectif du livre (DSLF 099 l.43 ; DSLF 100 l.5).
- P44. Le délit d'un chef et d'un roi, que le livre ne classe pas, est Odieux (DSLF 104 l.89-90).
- P45. Une proie de l'IA ne cède pas d'elle-même : le Test de Calme tranche, et tenir bon mène au combat (DSLF 099 l.13, l.19).

## Limites

- Une rencontre `resumees` et une chasse au tour (`chasserLeTour`) ne comptent que les membres présents : l'escorte d'un recherché n'existe qu'au combat joué.
  Aucun jeu livré ne résume ses rencontres et ne tire `mandat-du-tribunal` à la fois.

## Preuve

- `src/noyau/embuscade.hors-store.test.ts`, sur la fixture du testkit du tour : route guettée et refus (mer, voie fluviale, ville) ; repérée, à pied, la proie passe ; montée, le
  barrage à +2 DR ; détroussée, la bourse et l'objet passent, le délit est au dossier ; refus, combat à la route ; proie du joueur, bourse cédée, ou Peur puis combat ;
  bande vaincue à son lieu ; IA qui guette ; une embuscade par tour ; aller-retour de sauvegarde à la séquence ouverte.
- Chroniques : un parcours à graine où les brigands détroussent une compagnie, et une mesure de fréquence sur cent tours au rendu.
- `npm run gen`, typecheck, périmètre, `docs:check`, `raw:*`.
