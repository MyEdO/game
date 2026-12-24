# Qui gouverne une ville

Ticket : #7769. Sources : EERC 100, 102-108 (Diesdorf) ; PDT 05 l.54, l.72, l.122-140 (Middenheim) ; MSR 04 l.303-307 et EDOC 05
l.106-114, l.238-240 (Kemperbad, chartes, impôts) ; EDO 10 l.23-39 (Bögenhafen) ; *Livre d'Ubersreik* 01 l.196-221, 03 l.65, l.135, 04 l.51, l.106, l.334 ; DSLF 083 ; CRB 079.
Jugé par un juge neuf le 2026-12-24, amendé sur ses neuf points, puis à l'écriture des lots 1 à 4.

## Cadrage

- **But** : une ville a des affaires, quelqu'un les tranche, et la décision engage ses hommes, son argent et ses habitants, en paix comme en guerre.
- **Fini** : les cinq villes sortent d'une même forme, sans branchement par ville ; un héros persuade une voix, prend un siège, porte une
  affaire, perd sa charge ; une ville sans joueur se gouverne seule.
- **Ne change pas** : le tenant d'un lieu, les effectifs, l'intrigue (#7489), les constructions (#6075).

## Modèle

1. **`MapPlace.gouvernement`** (`src/data/schemas/grammaire/gouvernement.ts`) : des sièges et une manière de trancher.
   - Un siège a un corps, un poids, des penchants par thème (commerce, foi, humbles, ordre, défense, impôt, étrangers), `sansVote` pour qui siège
     sans voter (le Premier magistrat de Bögenhafen), `veto` (Dame Nacht à Ubersreik, qui ne s'oppose qu'à ce qui dessert ce qu'elle défend), et la façon dont il se pourvoit.
   - Trancher se lit de la donnée (`src/engine/gouvernement.ts`) : un seigneur présent décide seul, le conseil l'avise ; un seigneur à `seuil` suit les voix
     qui l'atteignent (Middenheim, 9 sur 17) ; sans seigneur, la majorité des présents, un `departage` au besoin (Hayek).
2. **Le tenant et le conseil** : le tenant défend et prend le lieu, le gouvernement l'administre. Pris par une autre faction, son gouvernement est
   suspendu ; pris par la partie, il siège sous elle, qui en est le seigneur. Où un conseil siège, la milice ne part aux travaux que sur sa décision.
3. **Une affaire** (`src/data/affaires-de-ville.json`) : ce qui la fait naître, son délai, ses issues, chacune à ses thèmes, son coût et ses effets
   sur le lieu, et l'issue qui vaut sans décision, qui ne coûte rien. Les effets sont un vocabulaire clos de ce qu'une ville touche (humeur, impôt, Guet,
   corvée, portes, rues) : aucune op ne vise un lieu.
4. **Au terme du tour** (`src/noyau/affairesDeVille.ts`) : la caisse, les sièges des héros, les affaires nouvelles, puis les délibérations échues, à
   l'horloge du jeu.
5. **Peser et siéger** (`src/noyau/siegerEnVille.ts`) : Charme ou Intimidation, Accessible (+20), un cran plus dur à chaque reprise, jusqu'à
   l'hostilité (EERC 100 l.63) ; un siège électif se brigue, par un héros d'une classe à qui il s'ouvre (`ouvertA`), se vote, se perd à la mort, au départ, ou quand la rue se soulève. Chaque héros
   qui siège vote à son siège de joueur (EERC 102 l.17).
6. **La caisse** : l'impôt la remplit (EDOC 05 l.240), les gages du Guet et les décisions la vident. #6075 y prendra ses chantiers.
7. **Les règles de la ville** : une affaire sans naissance ne vient au conseil que si un élu la propose : l'impôt, le Guet, les portes, les
   rues, dont la ville paie les ouvriers (MCLB 02 l.2304 ; NADJ 05 l.441).

## Lots

1. Forme et moteur ; les cinq gouvernements en fixtures.
2. Affaires en jeu ; Diesdorf, Kemperbad, Bögenhafen et Ubersreik dans Chroniques.
3. Peser et siéger.
4. Règles de la ville.
5. Écran « Gouverner une ville », selon la maquette validée.

## Valeurs maison

Penchants d'une voix que le livre ne décrit pas ; l'opposition de Dame Nacht et la voix du bourgmestre d'Ubersreik ; la répartition des treize
sièges de Kemperbad ; quatre tentatives avant l'hostilité ; Statut Argent 3 pour briguer un siège, et les classes de carrière à qui il s'ouvre ; un ouvrier des rues pour cinq cents habitants, et l'humeur de rues laissées ; élection en seize jours ;
une proposition par mois de trente-deux jours (EDO 10 l.27) ; montants des décisions, en semaines de recettes ; huit semaines d'avance en caisse ; un
élu remet son siège en jeu à une humeur de 25 ou moins.
