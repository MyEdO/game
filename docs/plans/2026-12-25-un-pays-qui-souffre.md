# Un pays qui souffre

Ticket: #7713

S'appuie sur #7708 (affamer une place, PR #7844), lui-même sur le lot 42 (#7837). Prérequis partagé avec #5595 et #6075. Une ronde de juge neuf : à amender, amendements reportés ici.

## Sources

- **La Richesse d'un lieu** règle l'offre et la mise à prix du commerce : MSRC 13 l.36-60, l.146-156. Déjà codé, lu en un seul point (`richesseDuLieu`).
- **Les prix montent** à mesure que l'ennemi approche : EERC 107 l.11-13. Une mauvaise récolte double le prix des aliments, un temps détestable l'élève d'un cinquième : LDB 22 l.56, l.64. Aucun chiffre pour la guerre.
- **Les réfugiés** se ruent dans les murs (EERC 100 l.73), engorgent la ville et tendent ses habitants (EERC 107 l.19-27), donnent des bras aux travaux (EERC 102 l.15) ; des villages refusent les leurs (EER 068 l.11).
- **Le pillage** rase un village et en chasse les habitants : EER 068 l.5-13.
- **Les déserteurs** « deviennent des hors-la-loi ou des criminels » : AA 02 l.103. L'armée impayée se disperse : ADE II 08 l.56.
- Aucun livre ne chiffre ce qu'un lieu perd, le temps qu'il met à se relever, ni la part des déserteurs : une jauge maison, sous une règle optionnelle `pays-qui-souffre`, allumée, taguée `maison`.

## Cadrage

- **But** : la guerre laisse une trace sur la carte, et la paix la répare.
- **Fini** : les quatre attendus du ticket ; une simulation de six mois où des lieux tombent, se vident et se relèvent, et où les hommes se comptent juste.
- **Ne change pas** : la croissance d'une colonie (Lustria 86), l'humeur des habitants (EERC 108), les tables de MSRC 13, le coût d'une décision de la ville et sa caisse de départ, qui restent à la mesure de ses habitants.
- **Écran** : la fiche d'un lieu, commune aux hôtes, dit l'état du pays à côté de l'humeur. Les écrans validés « Tenir un lieu » et « Gouverner une ville » ne bougent pas.
- **Ce que montre chaque projet** : recrues, prix et bandes jouent partout. La Richesse joue où la carte l'écrit (trois lieux de Chroniques, vingt-trois d'Ubersreik), l'impôt aux quatre villes gouvernées de Chroniques, les réfugiés entre les lieux dont la milice est comptée (onze et six). Lustrie n'a ni tour ni réglage : rien n'y bouge.

## Audit du neuf

| Neuf | Canonique | Verdict |
|---|---|---|
| la prospérité d'un lieu | jauges, constats (`constaterAuLieu`), recalcul par semaine (`compterLHumeur`) | une jauge de plus, `prosperite`, de porteur neuf `pays` : le porteur `lieu` est lu partout comme l'humeur (postes refusés, élu destitué, travaux suspendus) |
| ce qu'elle fait | paliers d'une jauge (`conduite`, `attitude`) | un champ `pays` du palier : `richesse` (indices perdus), `habitants` (part restée, %), `prix` (%) |
| Richesse en jeu | `richesseDuLieu` | elle y descend, d'un indice au moins gardé ; la vue du monde (`MondeEnLecture`) porte le pays du lieu |
| prix des marchands | `facteurRegional` de `contexteDAchat` | un facteur de plus |
| impôt levé | `recettes`, aussi lu par le coût des décisions et la caisse de départ | la part des habitants ne vaut qu'à la levée et à sa vue |
| recrues | `remplacerLesMorts` | le nombre de la semaine suit cette part |
| lieu mis à sac | `passerALaFaction` | un champ `sac` de la faction, écrit en donnée : hommes-bêtes, gobelins, mutants, bandits, pirates |
| réfugiés | la milice d'un lieu, comptée | des miliciens qui changent de lieu, notés chez l'hôte par lieu d'origine (`EtatDesPostes.refugies`) : ni créés, ni perdus |
| bande de déserteurs | `ReglageDuTour`, `poserUneCompagnie`, `Compagnie.effectif` | un champ `deserteurs` du réglage : la faction, le profil et le libellé de la bande, et les factions dont les soldats désertent (ni morts, ni culte) |
| décision de la ville | `affaires-de-ville.json` | une affaire « Des réfugiés aux portes », une condition `refugies` et un effet `renvoi` |

## La jauge

`prosperite`, base 100, recalcul par semaine, bornée 0 à 100. Elle naît au premier malheur et s'oublie revenue à 100.

| Constat | Effet | Quand il se note |
|---|---|---|
| `pille` (existe) | −4d10 | reddition au pillage ; lieu pris de force par une faction qui met à sac |
| `bataille` | −1d10 | la garde du lieu s'est battue chez elle |
| `assiege` | −2d10 | ses routes sont fermées à une clôture de tour de la semaine |
| `detrousse` | −1d5 | une bande a détroussé quelqu'un sur une de ses routes, à chaque bout |
| `enPaix` (lu à l'échéance) | +3 | aucun des quatre n'est noté |
| `garde` (lu à l'échéance) | +2 | en paix, il compte des soldats ou des hommes du Guet, et nul n'y manque |

Un pillage se répare en un à trois mois ; un pays ruiné, en cinq à huit.

| Palier | Score | Richesse | Habitants restés | Prix d'achat |
|---|---|---|---|---|
| Prospère | 76-100 | 0 | 100 % | +0 % |
| Éprouvé | 51-75 | −1 | 85 % | +10 % |
| Appauvri | 26-50 | −2 | 60 % | +25 % |
| Ruiné | 0-25 | −3 | 30 % | +50 % |

La Richesse reste au moins à 1, l'indice le plus bas que chiffrent les tables. Une Richesse absente reste absente.

## Les réfugiés

À la clôture d'un tour, après les conseils de ville. Les habitants d'un lieu : sa milice, sans les réfugiés qu'il abrite, avec les siens abrités ailleurs. La part perdue s'en va au lieu le plus proche par les routes qui l'accueille : sa milice est comptée, son pays est prospère, nul siège ne l'enferme, il n'a pas renvoyé de réfugiés cette semaine, et son tenant n'est pas ennemi du leur. Sans tel lieu, elle reste. Le pays relevé, ils rentrent, sauf si les tenants des deux lieux sont ennemis. Un hôte qui n'accueille plus voit ses réfugiés partir vers le suivant, leur origine gardée ; sans suivant, ils restent. Le registre d'un hôte ne dépasse jamais, profil par profil, la milice qui lui reste. Règle éteinte, tous rentrent.

Chez l'hôte : des bras (sa milice), et des bouches. Ses vivres pleins se comptent sans les réfugiés, qui mangent : une place qui les abrite tient moins longtemps. Au dixième de ses hommes, ils l'engorgent : le constat `refugies` pèse −1d10 sur la popularité de la semaine (EERC 107 l.21-23), et naît l'affaire « Des réfugiés aux portes » : les nourrir (une semaine de recettes, l'humeur remonte), les laisser, les renvoyer (l'humeur baisse, EERC 107 l.25).

## Les déserteurs

Les soldats qui se dispersent sans lieu où rentrer sont notés au tour (`TourDeCampagne.disperses`) ; à sa clôture, ils rejoignent la bande la plus proche de la faction du réglage dans leur région, sinon en forment une où ils se sont dispersés, ses membres pris parmi eux ; trop peu pour une bande, ils rentrent chez eux. La milice et le Guet, qui sont du lieu, ne désertent pas. Les bandes de cette faction vivent de ce qu'elles prennent, sans solde ; leurs propres hommes, eux, quittent le jeu quand elles se dissolvent. Chroniques et Ubersreik : `bandits`.

## Preuves

Tests par clause ; conservation des hommes sur chaque trajet ; simulations à graine, six mois sur un banc de cinq lieux, trois sur le duché, dix-huit semaines sur Chroniques ; règle éteinte : rien ne bouge.
