# La contrebande (MyEdO/game#7473)

Ticket: #7473

Source : *Salzenmund - City of Salt & Silver*, `Source/Salzenmund - City Of Salt & Silver/`, fichiers 69 (contrôle, peine)
et 71 (cargaison, vente, événements, rumeurs) ; MSRC 13 (règles du commerce que Salzenmund 71 adapte) ; DSLF 082 à 096 (Guet, #7420) ; LDB 23 (Revenus).

## Cadrage

- **But réel** : le crime de marchandise devient jouable avec le commerce déjà en jeu : trouver sous le manteau, passer un
  contrôle, vendre à qui on sait ou à l'aventure, être pris.
- **Livrable** : une PR `chantier/7473`, posée dans Ubersreik et Chroniques. Lustrie est tenue par un autre fil : le branchement lui est proposé par courrier.
- **Critère de fini** : les quatre points du DoD, joués par les gestes réels (`ouvrirLeMarche`, `fenetreChoisir`).
- **Tranché** : aucun écran neuf ; aucun système parallèle (utilisateur, 2026-12-09) ; rien en dur, tout en flux, ops et
  catalogue (utilisateur, 2026-12-22, au ticket) ; les noms de lieux du livre restent hors du noyau.
- **Irréversible** : rien.

## Existant étendu

| Besoin | Système |
|---|---|
| Trouver, acheter, marchander, vendre | la halle `src/noyau/landMarketFlow.ts`, `negoceDeCargaison.ts`, `engine/landCargo.ts`, `engine/bargain.ts` |
| Dés d'étal posables | `ouvrirEtal` (`etalLotFlow.ts`), cible d'étal de plus |
| Lot en soute, transfert, save | `CargoLot` (`engine/cargo.ts`), `bulkCarriers`, `persistCarriersCargo`, `faitsDeCargaison` (`carriers.ts`) |
| Rumeur qui désigne un acheteur | `TradeRumour`, `generateTradeRumour` |
| Un contrôle a-t-il lieu | table tirée à `modDuLieu: presenceDuGuet` (`auTraitDuLieu`, `opsDuMonde.ts`), comme `presence-du-guet` |
| Soudoyer | tables `integrite-du-guet` et `pot-de-vin` (#7420) |
| Être arrêté, jugé, détenu, récidiviste | ops `delit`, `delitSolde`, table `sanction-du-guet`, Condition `casier` (#7420) |
| Difficulté selon ce qu'on transporte | `difficultyBy` du Test |
| Événements des Revenus | ops `revenusDIntermede`, `revenusInterdits`, `money` ; tables tirées, `tirageCommun` |

Écarté : une troisième formule de `FORMULES_DES_MARCHES` (suggestion du ticket). Elle recopierait l'achat, le dé
d'acheteur, la moitié du lot, le Marchandage et la conclusion de la halle, qui ne changent que de nombres. Écartée aussi,
une collection de contrôles : le lieu nomme une table, et la table porte tout.

## Modèle

**Le document `contrebande.json`** (blocs sourcés, forme de `land-cargo.json`) :

- `natures`, dans l'ordre croissant (69 l.35-42) : `taxee-courante` (+0), `taxee-de-luxe` (−10), `interdite` (−20),
  `subversive` (−30) ; chacune `id`, `label`, `difficulty`. La gravité du délit est dite par la table du contrôle ;
- `recherche` : `multiplicateur` 10, `bonusDeCommerce` 20, `ragot` (Difficulté) ; vaut à l'achat et pour l'acheteur (71 l.43, l.57) ;
- `generateur` : `die` d100, `entries` ; chaque rangée est un **statut** : `id`, `min`, `max`, `label`, `coutPct` (50, 60,
  70, 80, 90), `sansMarchandage?` (Trahison), `cargaisons: [{ cargaison, nature }]` (71 l.71-81) ;
- `marchandage` : achat gagné −10, perdu 0 ; vente gagnée +10, Négociateur +20, perdue −20, Négociateur −10 (71 l.59, l.81) ;
- `charme` : Difficulté +0, DR ±1 (71 l.59) ;
- `rumeurs` : `die` d10, `entries` : `id`, `min`, `max`, `demande?: cargaisons`, `offre?: { statut, cargaisons }` (71 l.98-113), Ragot −10.

**Deux marchandises neuves** dans `cargoes.json` (voie `terre`), prix maison : `ecrits-defendus`, `ingredients-impies`.

**Le lieu dit ce qui est taxé ou interdit chez lui** : `market.trafic?: [{ statut, cargaisons: [{ cargaison, nature }] }]`, la
forme du générateur, dont il remplace la liste pour ce statut.

**Le lot** (`CargoLot`) porte, tous facultatifs : `nature` (acheté sous le manteau), `papiers` (la nature régularisée), `achat: { lieu,
jour, prixGold }` (par point d'Enc, comme `basePriceGold`), `refus: { lieu, jour }`, `passe: lieu`. Sa **nature au lieu** (`natureDuLot`, pure) est la pire entre la
sienne et celle que `trafic` du lieu donne à son bien : une cargaison légale ailleurs devient illicite là où elle est interdite.
Des papiers couvrent leur nature et les moindres : ceux d'une taxe ne valent rien là où le bien est interdit.

**L'offre** de la halle a un `id` propre (sa cargaison, ou statut et cargaison), et, sous le manteau, `statut` et `nature`.

**La Condition** `lotsIllicites { nature? }` : le groupe transporte un lot illicite au lieu où il est, que ses papiers ne couvrent pas, de cette
nature ou pire. **L'op du monde** `lotsIllicites { sort: 'saisis' | 'enRegle' }` : retire ces lots de tous les porteurs du groupe,
ou leur donne des papiers ; bâtie sur le cœur de `applyLandCargoRaid`, extrait avec un filtre de lots. **La formule**
`valeurCargaison: 'illicite'` : leur valeur au prix de base, lue sur `bulkCarriers`, avec ou sans navire, pour tout payeur.

**Le casier** retient que le délit dont on répond est la seule contrebande : op `delit { contrebande }`, Condition
`casier { contrebande }`. Il ne se pose que sur un casier sans délit en attente, et tout autre délit l'efface.

**Le contrôle** : `MapPlace.controle?: ref('table')`, une table tirée. Il se joue à l'arrivée du groupe au lieu et à l'ouverture
du marché, quand un lot illicite non couvert n'y est pas passé (`passe` ≠ ce lieu). À toute arrivée, dans un lieu à contrôle ou non, les lots du groupe
sont ensuite marqués passés à ce lieu : qui sort par un autre lieu et revient est contrôlé de nouveau ; un lot acheté ici l'est d'emblée. Un lot remisé dehors ou confié à une autre compagnie garde donc son contrôle dû, et
nul séjour n'est à retenir. Le **propriétaire** du porteur du pire lot (le meneur, pour le navire ou un propriétaire absent) répond de la cargaison : `tirageCommun` à cible `heros`,
et tous les Tests, le délit et la récidive sont les siens, comme dans les autres tables du Guet. Le contrôle se confie à la clôture (`Cloture`,
`confierLaSuite`), jamais ouvert dans l'arrivée même.

**La table `controle-des-cargaisons`** (d10, `modDuLieu: presenceDuGuet`) : 5 et moins, on passe ; 6 et plus, une fouille,
soit 50 % et 10 de plus par point de présence, comme DSLF 084 l.27-33. La fouille est un Test opposé de Discrétion contre la Perception du Guet
(modificateurs des rangées de `presence-du-guet`) : réussi, on passe ; raté, la cargaison est trouvée. Alors `delit { contrebande }`, modéré, grave
dès `interdite`, odieux dès `subversive` (DSLF 091 l.25, l.63-67, l.75), puis, si le casier est de
`contrebande`, le choix ; sinon, un autre délit attend, et c'est `sanction-du-guet` 1 :

- **soudoyer** : Subornation à la Difficulté de la nature ; réussie, `integrite-du-guet` dit si l'homme s'achète et
  `pot-de-vin` à quel prix ; ratée, on plaide. Son refus, ou celui de payer, mène à `sanction-du-guet` 1 : la protection d'un gang y joue
  d'abord, puis, si le casier est de `contrebande`, on plaide au lieu d'être arrêté (branche de la rangée 1 seule : à la 2, elle bouclerait) ;
- **plaider**, table `plaidoyer-de-contrebande` : Charme ou Savoir (Loi), au choix, à la Difficulté de la nature.
  - Réussi : 10 % de la valeur en amende achètent les papiers, et le délit s'éteint ; qui ne paie pas est saisi et
    condamné. Récidiviste ou subversif : saisi et condamné, sans amende offerte.
  - Raté : amende, saisie, condamnation. Maladresse, récidive ou subversif : saisie et arrestation (`sanction-du-guet` 2).

L'automate et le siège absent plaident, paient l'amende et ne soudoient pas.

## Le parcours

1. À la halle, « Chercher sous le manteau » (`chercherLaContrebande`, geste `monde`) : Test de Ragot (+0) du groupe ; réussi, l'étal de
   contrebande tire : présence d'une cargaison, statut, marchandise de ce statut, quantité (`rollCargoQuantity`), prix de base ;
   puis le Ragot (−10) des rumeurs du milieu. Une recherche par lieu et par jour (`recherchesDuMilieu`, un état par lieu). Une
   rumeur d'`offre` qui vise ce lieu tient lieu de dé de présence et de statut, puis s'éteint.
2. Achat : prix de base × `coutPct`, Marchandage aux termes du document ; en Trahison, aucun Marchandage. « An additional 10% off » se
   lit 10 % du prix demandé.
3. Vente d'un lot illicite ici : acheteur au d100 de `recherche`, moitié du lot en seconde tentative (halle). Une rumeur de
   `demande` du lieu et du bien tient lieu de d100, paie le prix de liste, et s'éteint à la vente ; un acheteur de rencontre part du prix PAYÉ.
   Marchandage aux termes du document, précédé, au choix du joueur, d'un Test de Charme (+0) qui vaut ±1 DR.
4. **Toute cargaison**, légale ou non, ne se vend pas à la halle où elle fut achetée avant une semaine (MSRC 13 l.143) ; dès que
   la recherche se clôt sans vente (acheteur introuvable, moitié déclinée, offre refusée, marchandée ou non, l.146), elle ne s'y repropose pas
   avant une semaine non plus.
5. Au port, un lot illicite ne se vend ni ne se brade ; à la halle, il ne se brade pas. Des papiers dispensent du contrôle,
   ils ne rendent pas le lot vendable au grand jour.

## Lots

- **1A, le socle** : document, marchandises, `trafic`, champs du lot, `natureDuLot`, Condition, op, formule, casier, save.
- **1B, la halle** : `id` d'offre, étal du milieu, achat, vente, rumeurs, l.143 et l.146 ; vue (`marcheEnVue`, `ecran.ts`, hôtes 2D et Godot).
- **1C, le contrôle** : `MapPlace.controle`, déclencheur, tables `controle-des-cargaisons` et `plaidoyer-de-contrebande`, branche de `sanction-du-guet`.
- **2, les événements** : `evenements-de-contrebande` (d10, 71 l.83-96) dans `tables.json`, tirés quand un contrebandier (4e et 5e) prend
  l'Activité Revenus, avant son Test et sans geste séparé (71 l.69), hors des Activités qui ne font que compter comme Revenus : `avantLesRevenus`, Flow de la carrière, pendant du
  `suiteDesRevenus` de #7530. `revenusDIntermede` gagne `meilleurDeDeux` (rangée 9 : le gain tiré deux fois, le meilleur
  gardé, dit au journal) ; `revenusInterdits` gagne `auLieu` (rangée 10 : l'interdit tient au héros et à sa ville jusqu'à ce qu'il
  prenne ses Revenus dans une autre).
- **3, la pose** : `controle` et `trafic` dans Ubersreik (`teubrucke` et un marché créé) et Chroniques (deux marchés créés dans des villes de
  l'Index géographique, MSRC 13 l.183-278) ; un parcours par projet ; Atlas `docs/raw/4e/contrebande.md`.

## Arbitrages (valeurs maison, à consigner au ticket)

- C1. Prix de vente : « sell for their list price » (71 l.81) vaut pour l'acheteur connu d'avance (71 l.55), « 10% over what the
  Character paid » (71 l.59) pour celui trouvé au hasard. Le joueur ne fixe pas son prix (71 l.57) : l'offre de l.59 le plafonne déjà.
- C2. Le contrôle suit la table de présence du Guet, sa réussite en moins de 6 (DSLF 084 l.27-33). Le garde reconnaît toujours la contrebande
  trouvée, sans le Savoir (Loi) de DSLF 084 l.37-41 : il connaît les tours du métier (69 l.31).
- C3. Le contrôle se joue à l'arrivée au lieu qui en a un, une fois par lot et par entrée ; ce qu'on achète sur place ne s'y contrôle pas.
  La taxe de sortie (69 l.17, l.62) et la ronde de nuit (69 l.31) ne se jouent pas.
- C4. L'amende vaut 10 % de la valeur, le droit de douane de MDG 15 l.247. Le livre ne la chiffre pas ; tout saisir (DSLF 085 l.9) et
  jusqu'à 50 CO (DSLF 090 l.9) valent pour le délinquant pris, pas pour qui achète ses papiers.
- C5. « Banned normal items » se plaide comme le taxé, à −20 ; « swords for revolting peasants » (69 l.48) dépend de l'acheteur, que le jeu ne
  connaît pas : seule la nature subversive l'est.
- C6. Le prix des marchandises interdites spéciales et de Trahison, laissé au MJ (71 l.81), est écrit dans `cargoes.json`.
- C7. La Discrétion cache la cargaison (69 l.31, 71 l.49, DSLF 084 l.31-33) ; le contrôle à quai de #2144, chez MDG, ne change pas.
- C8. Le Ragot de recherche est Intermédiaire (+0) : 71 l.13 nomme le Test sans sa Difficulté.
- C9. Le prix du garde se dit dès la Subornation réussie, sans deviner d'abord son intégrité (DSLF 096 l.25-26, qui ne donne le prix qu'à +1 DR ; 69 l.33).
