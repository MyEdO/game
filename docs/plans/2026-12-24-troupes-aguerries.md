# Des troupes qui s'aguerrissent

Ticket : #7709

Sources : ADE II 08 l.34-46 (Unités Vétérans à 45, Élites à 60), l.55 (la solde est la somme des Statuts) ; MSRC 13 l.276-278 (garnison, milice, qualités a, b, c) ;
EERC 128 l.11 (deux sergents et un caporal pour vingt hommes), l.25 (une milice s'entraîne quatre jours par an) ; LDB 08 l.1332 (des miliciens rarement meilleurs que des recrues) ;
LDB 75 (des mercenaires plus expérimentés coûtent plus cher). Aucun livre lu ne dit comment une troupe en nombre gagne en métier, ni en combien de temps.
Jugé par un juge neuf le 2026-12-24, amendé sur ses six points bloquants.

## Cadrage

- **But** : une vieille garnison vaut mieux que des recrues, et la perdre coûte.
- **Fini** : une part des survivants d'un combat monte d'un niveau ; la garnison et le Guet forment leurs recrues ; la relève et la levée arrivent en recrues.
- **Ne change pas** : le nombre d'hommes, les PX des hommes en fiche, le calcul de la solde et celui de la Puissance, qui lisent déjà les profils.
- **Aucun écran neuf** : « Tenir un lieu » montre déjà chaque profil et son nombre, le journal du tour dit le reste.

## Règle

1. **Le niveau d'après.** Un homme en nombre est un profil (`creatures.carriere {id, niveau}`). Son niveau d'après est un profil de même carrière, de niveau + 1 et de même
   espèce (`grantGroups`) : celui que son poste compte déjà, sinon celui de ses milieux (village ou ville), puis de son livre. Aucune paire en code. Un nain, que le bestiaire ne
   décrit qu'à un niveau, reste ce qu'il est.
2. **Un gradé pour dix hommes.** Le niveau 3 (sergent, sous-officier, chef de la garde) encadre : un poste en a au plus un pour dix hommes, arrondi au-dessus (EERC 128 l.11). C'est le
   dixième qui fait l'Unité Élite d'une armée (+20 de Puissance) : le sommet d'une troupe, pas une étape. Le niveau 4 commande un poste, il ne se gagne pas en nombre.
3. **Au combat** (`suivreLIssue`) : dans les deux camps d'une rencontre qui a un vainqueur sans fuite, une part `aguerrissement-pct` de chaque troupe, arrondie au-dessus, monte
   d'un niveau, au plus un homme par adversaire debout avant le combat, comme les pertes : trois brigands ne font pas cinquante sergents. Les hommes engagés en fiches comptent aussi.
4. **À l'entraînement** (`cloreLeTour`, chaque semaine franchie) : une part `entrainement-pct` des hommes d'une garnison ou d'un Guet, un au moins, prise sur ses recrues, monte au niveau 2.
   Un poste dont le chef est mort ou parti n'entraîne personne ; un héros chef doit se tenir au lieu. La milice n'apprend qu'au combat (LDB 08 l.1332).
5. **La relève et la levée** (`remplacerLesMorts`, `rejoindreSonLieu`) arrivent au niveau 1 de la carrière du poste.

## Ce que cela vaut

Une recrue de soldat a Corps à corps 45 : elle est déjà « Vétéran » au sens d'ADE II 08 l.41. Contre cent recrues de village, cent soldats valent donc autant que cent recrues de soldat (40), et
coûtent trois fois leur solde ; le dixième de sergents porte la garnison à 70. C'est lui que l'on perd avec une vieille garnison, et que la relève ne rend pas : il se regagne au combat.

## Valeurs maison

5 % au combat ; 5 % par semaine à l'entraînement ; un gradé pour dix hommes ; un homme monté au plus par adversaire ; la relève novice.
