# Des villes qui s'administrent

Ticket: #6075

S'appuie sur #7566 et #7708 (assaut, siège), #7672 (hommes et travaux d'un lieu), #7769 (conseil et caisse d'une ville), #7713 (pays qui souffre), #5480 (structures de colonie).

## Re-mesure sur main (`8ded23206`)

- Garnisons, Guet, milice, sièges, faim, travaux de défense, conseils et caisse existent.
- Les hommes d'une compagnie sont payés (`solderLesTroupes`), mais une compagnie d'IA l'est sans que rien ne soit débité (`parLesSiens`). **La garnison d'un lieu n'est payée par personne** ; seul le Guet d'une ville gouvernée l'est.
- Aucune faction n'a d'argent à elle, aucune ne bâtit : `batir` n'a qu'un appelant, le groupe, au lieu où il se tient.
- L'enceinte d'un lieu est écrite par la carte (`MapPlace.assaut`) et ne change jamais. Le Vol, le Fouissement ou la taille d'un assaillant ne comptent pas quand les murs pèsent.
- Une `fortification` de colonie bâtie n'est lue par aucun combat (`docs/raw`, `4e/lustrie#colonie-fortifications-…`).

## Sources

- **Solde** : ADE II 08 l.55-56 (l'armée impayée se disperse).
- **Revenus** : EDOC 05 l.236-242 (impôt par tête) ; EDOC 10 l.28-32, LDB 53 l.7 (péages et octrois).
- **Murs** : EERC 102-104 ; AA 10 l.86-135 (structures, taille, bris) ; ADE II 08 l.233-304 (prix et Puissance des machines).
- **Colonie** : Lustria 86 l.24-100 ; l.37, une couronne par point de Bois importé ; l.48, couvert et hauteur d'une Fortification attaquée.
- **Constructions** : inventaire ci-dessous. Aucun livre ne chiffre le coût, la durée ni le rapport d'un bâtiment de ville impériale : ces trois nombres sont des valeurs d'adaptation, taguées `maison`, accordées entre elles (une construction de rapport se rembourse en une année environ).

## Cadrage

- **But** : à Chroniques, chaque lieu tenu vit de son argent : son tenant paie ses hommes, le fortifie, y bâtit.
- **Fini** : une faction paie ses garnisons, fortifie un lieu et y bâtit ce qui rapporte ; un lieu ouvert, une fois clos, se défend et s'assiège ; ailes, galeries et géants amoindrissent ses murs ; la Fortification bâtie d'une colonie se joue en combat. Le siège avec et sans machine pèse déjà différemment sur main (#7632, `tour-de-campagne-factions.hors-store.test.ts`) : la preuve se rejoue sur une enceinte bâtie.
- **Ne change pas** : le tour des autres projets (règle éteinte, journal et sauvegarde identiques) ; les règles de colonie de Lustria 86 ; les écrans validés « Tenir un lieu » et « Gouverner une ville », qui gagnent des lignes de données dans leurs listes, aucune primitive ni disposition neuve.

## La règle

`regie-des-lieux`, « Les lieux s'administrent », éteinte par défaut, allumée par la composition de Chroniques. Un nombre, `revenu-du-lieu-sous` : 500 sous par jour, × Taille × Richesse (loyers, marchés, justice). Ce revenu n'est pas l'octroi : `MapPlace.octroi` et `MapRoute.peage` restent les droits que paient les voyageurs. La solde suit la règle `cout-de-la-guerre`, déjà là : éteinte, les lieux touchent leur revenu et bâtissent, et leur garnison ne coûte rien, comme les compagnies.

La règle est distincte de `colonies-hors-du-nouveau-monde` (#5480) : l'une laisse un héros mener une ville impériale comme une colonie de Lustria 86, à niveaux et à colons ; l'autre fait vivre de leur argent des lieux que des factions tiennent. Une campagne peut vouloir l'une sans l'autre.

## Audit du neuf

Rendu d'un auditeur neuf le 2026-12-29, corrections portées ici.

| Neuf | Canonique lu | Verdict |
|---|---|---|
| trésor d'une faction (`Jeu.tresors`) | caisse d'une ville (`villes`), bourses par héros (`bourseFlow`), `bourseDe` (`captifs.ts`), qui rend `null` pour une faction | une somme par faction. `bourseDe` sort de `captifs.ts` vers `noyau/bourseDuLieu.ts`, gagne `{ faction }` sous la règle, et devient la seule réponse à « qui paie ici » : solde, impôt, constructions, captifs |
| solde des compagnies d'IA | branche `parLesSiens` de `solderLesTroupes`, et la même dans `captifs.ts` | sous la règle, leur faction paie ; règle éteinte, inchangé |
| solde de la garnison | `soldeDuJour({ garnison })` | même calcul. Un mort-vivant (capacité `undead` de ses Traits) n'est payé nulle part : la branche entre dans `soldeDuJour` et vaut pour toute compagnie |
| désertion | `disperser` (`garde.ts`), puis les bandes de déserteurs du tour | exportée et appelée sans `rejoindreUnLieu`, qui ramène au même poste. Ses limites valent : règle `pays-qui-souffre`, factions de `deserteurs.de` ; ailleurs, les hommes quittent le jeu |
| jours impayés d'un lieu | `Compagnie.solde.impayee`, `JOURS_SANS_SOLDE` | même forme et même seuil : `EtatDesPostes.solde` |
| habitants d'un lieu (`MapPlace.habitants`) | `gouvernement.habitants` | déplacé, pas doublé : exigé quand le lieu est gouverné ; `recettes` et `impotLeve` prennent `Pick<…, 'habitants'>` |
| `construction` d'une sorte | `niveaux[].price`, `prerequis` | la sorte la porte hors de `niveaux` : une sorte à niveaux ne compte bâtie qu'au niveau 1 (`etablissementsBatis`), et les auberges, forges et casernes d'auteur cesseraient de compter. `price` réemploie le schéma du prix. L'exigence est une liste de sortes déjà là : une Condition se juge au lieu du groupe, pas à celui d'une faction |
| le chantier en cours | `travaux` (`mass-battle.json`) | état à part, `EtatDesPostes.chantier` `{ sorte, jours }`. Un travail avance par bras et jamais par argent, l'IA met sa milice à tout le catalogue, il se refuse à un lieu ouvert, et fini il ne laisse aucun établissement |
| fin du chantier | `batir` (`developpement.ts`) | `batir` reçoit le lieu, et le tenant d'une sorte sans héros est celui du lieu |
| choix de l'IA | `accord(penchants, issue)` du conseil | la même fonction, sur les thèmes de la construction ; `penchants` descend sur la faction |
| décision d'une ville | affaire `caisse-pleine` | une issue « Bâtir » de plus, et une seule affaire neuve, sans `when`, sur le patron `regler-*`, qu'un héros élu propose ; effet d'issue `construit: { theme }` |
| enceinte bâtie | `MapPlace.assaut`, `rencontreDAssaut` | un seul lecteur, `enceinteDuLieu`, pour les quinze lectures d'`assaut` ; la carte dit le plateau des enceintes bâties (`WorldMap.enceinteBatie`), validé comme `assaut` |
| murs franchis | `fly`, `autoClimb` (`traits/dispatch.ts`), Taille | un prédicat moteur qui les lit ; une capacité neuve pour le Fouissement, le Tunnelier et l'Éthéré, qui n'en ont aucune |
| poids derrière les murs | trois calculs séparés (`rapportAuxMurs`, `rapportDesHommes`, `puissancesDeLaRencontre`) | une fonction, `poidsDerriereLesMurs`. La bataille compte les défenseurs en liste : elle en reçoit `arrondi(n × poids)`, pris dans l'ordre |
| Puissance d'une construction | `puissanceDesTravaux` | `puissanceDuLieu` les réunit, seule lue par la bataille ; elle ne se bâtit que derrière une enceinte |
| hommes d'une construction | `porterLeGuet`, `ecrireLesManquants` | recrues à pourvoir, au rythme de `remplacement-des-morts-pct` ; pour le Guet, son complet monte d'autant |
| vivres d'une construction | `JOURS_DE_RESERVE`, `rationsDe`, `vivresApres` | les jours de réserve du lieu passent en argument |
| production | `marcheDuLieu` | les cargaisons bâties s'y joignent ; à un lieu de Taille et de Richesse connues sans marché, elles en ouvrent un. Les lieux tenus de Chroniques reçoivent leur Richesse (MSRC 13) |

Déjà là, retiré du neuf : la machine de siège qui force l'enceinte (#7632).

## L'argent

- **Revenu d'un seigneur**, par jour et par lieu tenu : le revenu du lieu ; l'impôt des habitants là où aucun conseil ne le lève ; ce que rapportent ses constructions là où aucun conseil ne les tient. Le tout à la part d'habitants restée (`paysDuLieu`). La ville gouvernée garde son impôt et ses constructions dans sa caisse. Une compagnie de joueurs qui tient le lieu touche ce revenu dans sa bourse (`toucherPourLaCompagnie`), en plus de ce qu'écrit `MapPlace.rapporte`.
- **Habitants** : ceux de l'index de MSRC 13 (l.183-272) ; un lieu qu'il ne nomme pas porte une valeur d'adaptation à sa Taille : 75 âmes et une Richesse de 1 pour un hameau, 120 et 1 pour un village, 3 000 et 3 pour une ville, 10 000 à Nuln et Carroburg, plafond de leur classe (l.49). Blutroch, que la Vérole a vidé, n'en a pas.
- **Charges** : la garnison de chaque lieu tenu ; le Guet d'un lieu sans conseil ; les compagnies de campagne de la faction, à solde pleine, sur leur bourse si le trésor n'y suffit pas.
- Le trésor part de huit semaines de revenu, comme la caisse d'une ville (`SEMAINES_D_AVANCE`), comptées en paix, et n'y gagne rien au-delà : le surplus de ses revenus se dépense en train de maison, et aucune faction n'amasse sans fin. Un lieu assiégé ne rapporte rien, mais ni un siège ni un lieu perdu ne lui prennent ce qu'elle a déjà.
- **Solde** : entière, sinon la demi-solde, sinon due ; les hommes dus depuis `JOURS_SANS_SOLDE` partent, et le tour le dit. Un mort-vivant n'est payé nulle part ; une faction de morts, de bêtes ou de brigands qui tient un repaire sans habitants n'y touche rien.

Seuil de la sonde : sur une année, aucune faction à garnison payée ne passe sous deux semaines de charges, sauf Wittgenstein, dont le village affamé (MSR 08) n'a pas de quoi ; aucun trésor ne dépasse son plafond de huit semaines.

## Les constructions

`construction` d'une sorte : `price`, `jours`, `taille` minimale, `fleuve`, `exige` (l'une de ces sortes, déjà là), `themes`, et ce qu'elle fait : `clos`, `puissance`, `revenu` (sous par jour, négatif s'il coûte), `produit`, `vivres` (jours), `humeur`, `hommes`. L'effet tient à la sorte : un établissement d'auteur le rend aussi ; `humeur` et `hommes` ne jouent qu'à la fin du chantier. Ce qui vit de clients ou d'âmes (`revenu`, `humeur`) ne se bâtit qu'à un lieu dont la carte dit les habitants. Les prix sont ceux d'ADE III quand il en donne un (chapitre des Entreprises), rapportés à la taille d'un bâtiment. Une sorte une fois par lieu, un chantier par lieu, payé à l'ordre, suspendu tant qu'un siège ferme ses routes (`estEnferme`).

- **L'entraînement** : la caserne donne des hommes ; l’exercice reste l’affaire de leur chef, sous `entrainement-pct` (MSRC 13 l.278).
- **L'IA** choisit, à la clôture du tour, la construction qui s'accorde le mieux à ses penchants et à son besoin (défense quand le lieu est menacé, humbles et foi quand l'humeur a baissé), la moins chère à égalité, et garde deux semaines de charges.
- **Un conseil** la vote.
- **Un joueur** qui tient le lieu l'ordonne au service « Constructions » de « Tenir un lieu », bâti des pièces des quatre autres.

## L'enceinte

`enceinteDuLieu(s, place)` : le plateau de la carte, sinon celui des enceintes bâties quand une construction `clos` se dresse. Une palissade se bâtit donc à tout lieu ouvert ; siège, assaut, reddition et travaux de défense s'y jouent sans autre code. Une carte sans `enceinteBatie` n'en propose aucune. Celles de Chroniques et de Skeggi l'écrivent : la seconde prouve Lustria 86 l.48. Les deux plateaux de palissade ont un chemin de ronde de planches, à deux mètres, où l'on monte par des rampes de terre et que borde un garde-corps : le couvert et la hauteur que demande le livre.

Derrière des murs, un défenseur compte pour deux (`ASSAILLANTS_PAR_DEFENSEUR`). Ce poids devient 1 + la part des assaillants que les murs arrêtent : ne le sont pas ceux qui volent, fouissent, grimpent ou traversent, ni une créature de la Taille de la porte ou plus (AA 10 l.98) : un minotaure passe une palissade, pas les murs d'Altdorf. Cette part vaut dans tout projet où l'assaut existe : c'est le livre, pas la règle maison.

## Inventaire des constructions

| Construction (sorte) | Livres | Effet retenu |
|---|---|---|
| Palissade (`fortification`) | Lustria 86 l.42-48 ; EERC 102 | clôt |
| Mur d'enceinte (`mur-d-enceinte`) | EDO 10 l.562-570 ; ACE 04 l.249-295 ; BI Ubersreik 05 l.241 | Puissance 10, sur un lieu clos |
| Tour de guet (`tour-de-guet`) | ACE 04 l.256 ; MSRC 11 | Puissance 3 |
| Batterie (`batterie`) | MSR 04 l.117 ; ADE II 08 l.233-304 | Puissance 5, au prix d'un canon |
| Caserne (`caserne`) | EDO 10 l.446 ; BI Ubersreik 05 l.180 ; Salzenmund 32 l.19 | 25 hommes de garnison |
| Poste du Guet (`poste-du-guet`) | EDO 10 l.498 ; BI Ubersreik 05 l.191 | 5 hommes du Guet |
| Ferme (`ferme`) | Lustria 86 l.24-30 | rapporte, vivres |
| Moulin (`moulin`) | MSR 08 l.354 ; EERC 128 l.37 | rapporte |
| Grenier (`grenier`) | EERC 103, 128 l.37 ; BI Ubersreik 04 l.342-345 ; Salzenmund 20 l.99 | quatre semaines de vivres |
| Entrepôt (`entrepot`) | BDR 05 l.28 | rapporte, vivres |
| Scierie (`scierie`) | LRC 080 l.21 | Bois |
| Brasserie (`brasserie`) | ACE 06 l.588 ; BI Ubersreik 03 l.212 | rapporte |
| Distillerie (`distillerie`) | MSRC 13 l.55-63 | Vin et eau-de-vie |
| Fonderie (`fonderie`) | ACE 07 l.109 | Métal, près d'un gisement |
| Mine du seigneur (`mine-seigneuriale`) | Salzenmund 65 ; MSRC 13 l.183-270 | Métal, sur un gisement. La `mine` de Salzenmund est le bien d'un héros, à niveaux et à personnel : un seigneur ne la tient pas |
| Forge (`forgeron`) | EDO 10 l.243 ; BI Ubersreik 03 l.93 | rapporte |
| Marché couvert (`marche-couvert`) | ACE 07 l.947 ; MCLB 02 l.116 | rapporte |
| Guilde (`guilde`) | BI Ubersreik 03 l.62 ; EDO 10 l.243 | rapporte |
| Taverne (`taverne`), auberge (`auberge`) | BI Ubersreik 03 l.208 ; l.49 | rapportent |
| Quai (`quai`) | MSR 04 l.317, l.362 ; ACE 05 l.913 ; EDO 10 l.284 | rapporte, au fleuve |
| Chantier naval (`chantier`) | ACE 05 l.880 | rapporte, au fleuve |
| Pont (`pont`) | ACE 04 l.301-342 ; BI Ubersreik 04 l.172 | rapporte, au fleuve |
| Relais de diligences (`relais-de-diligences`) | EDOC 06 l.21 | rapporte |
| Hôtel des Monnaies (`hotel-des-monnaies`) | MCLB 02 l.1806 | rapporte |
| Temple (`temple`) | EDO 10 l.373-431 ; BI Ubersreik 04 l.214-256 | humeur |
| Hospice (`hospice`) | EDO 10 l.458 ; MCLB 02 l.1683 | humeur, coûte |
| Orphelinat (`orphelinat`) | MCLB 02 l.1457 ; ACE 05 l.1888 | humeur, coûte |
| Bains publics (`bains-publics`) | ACE 05 l.1836 | humeur, rapporte |
| Égouts (`egouts`), fontaine (`fontaine`) | MCLB 02 l.2445 ; l.1937 | humeur |
| Salle de spectacle (`spectacle`) | EERC 102 ; ACE 07 l.893 | humeur, rapporte |
| Jardin public (`jardin-public`) | ACE 05 l.713 ; MCLB 02 l.835 | humeur |
| Université (`universite`) | ACE 07 l.200 | humeur, coûte |

Relevés et non retenus : le péage, que les routes portent déjà (`MapRoute.peage`) ; et, faute d'un effet que le tour sache lire sans l'inventer, tour à signaux (MSRC 11), marché aux bestiaux (BI Ubersreik 05 l.244 ; le marché couvert et la ferme le couvrent), prison, asile (ACE 07 l.360), administration, phare (Salzenmund 55 l.17), écluse (ACE 04 l.214 ; œuvre impériale, hors d'une ville).

## Preuves

Suites hors-store et tour (`src/tourAuSiege.testkit.ts`) : solde et désertion ; chantier du premier jour à l'établissement ; enceinte bâtie, assaillie, avec et sans machine, avec et sans ailes ; colonie de Lustria 86 l.48. Sonde de Chroniques sur une année de jeu : hommes payés, constructions finies, dont une au moins qui produit une marchandise, trésors sans dérive ; durée du tour avant et après, à cinq secondes au plus. Règle éteinte : empreintes de sauvegarde égales à main, hors des deux corrections générales (solde des morts-vivants, assaillants que les murs n'arrêtent pas) et de la Palissade de Skeggi, que sa Fortification clôt désormais (Lustria 86 l.48).
