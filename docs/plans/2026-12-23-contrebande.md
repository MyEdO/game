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
| Trouver, acheter, marchander, vendre | la halle `src/noyau/landMarketFlow.ts`, `negoceDeCargaison.ts`, `engine/landCargo.ts` |
| Dés d'étal posables | `ouvrirEtal` (`etalLotFlow.ts`), cible d'étal de plus |
| Lot en soute, transfert, save | `CargoLot` (`engine/cargo.ts`) |
| Rumeur qui désigne un acheteur | `TradeRumour`, `generateTradeRumour` |
| Soudoyer, plaider, payer | Flow de scène (`sceneFlowSchema`), voies au choix (`ou`), nœud `choix` à `prix` ; patron `controle-a-quai` (`sea-events.json`) |
| Être arrêté, jugé, détenu, récidiviste | ops `delit`, `delitSolde`, table `sanction-du-guet`, Condition `casier` (#7420) |
| Qui garde ce lieu | `MapPlace.presenceDuGuet` et `patrouilleAuLieu` |
| Événements des Revenus | ops `revenusDIntermede`, `revenusInterdits`, `money` ; `tables.json`, `tirageCommun` |

Écarté : une troisième formule de `FORMULES_DES_MARCHES` (suggestion du ticket). Elle recopierait l'achat, le dé
d'acheteur, la moitié du lot, le Marchandage et la conclusion de la halle, qui ne changent que de nombres. La contrebande
est une OFFRE et un LOT de plus dans la halle, à termes propres.

## Modèle

**Le document `contrebande.json`** (forme de `land-cargo.json`, blocs sourcés) :

- `recherche` : `multiplicateur` 10, `bonusDeCommerce` 20, `ragot` (Difficulté) ; vaut à l'achat et pour l'acheteur (71 l.43, l.57) ;
- `generateur` : `die` d100, `entries` ; chaque rangée est un **statut** : `id`, `min`, `max`, `label`, `coutPct` (50, 60,
  70, 80, 90), `sansMarchandage?` (Trahison), `cargaisons: [{ cargaison: ref cargoes, gravite }]` (71 l.71-81) ;
- `marchandage` : achat gagné −10, perdu 0 ; vente gagnée +10, Négociateur +20, perdue −20, Négociateur −10 (71 l.59, l.81) ;
- `charme` : Difficulté +0, DR ±1 (71 l.59) ;
- `rumeurs` : `die` d10, `entries` : `id`, `min`, `max`, `cargaisons` (71 l.98-113), Ragot −10.

La **gravité** (`graviteSchema` de la justice : mineur, modéré, grave, odieux) tient les quatre lignes du tableau de
Subornation (69 l.35-42 : taxé courant +0, luxe −10, interdit −20, trahison ou hérésie −30). Elle se lit par cargaison du statut,
car la rangée « Banned, Special » mêle les armes (−20) et les tracts hérétiques (−30).

**Deux marchandises neuves** dans `cargoes.json` (voie `terre`), prix maison : `ecrits-defendus`, `ingredients-impies`.

**Le lieu dit ce qui est taxé ou interdit chez lui** : `market.trafic?: [{ statut, cargaisons: [{ cargaison, gravite }] }]`
remplace, pour ce statut, la liste du générateur.

**L'offre** de la halle a un `id` propre (sa cargaison, ou statut et cargaison), car un même bien se vend au grand jour et
sous le manteau. L'offre et le **lot** portent `contrebande?: { statut, gravite }`, le lot en plus `payeGold`, le prix payé par Enc.

**La Condition** `contrebande` (`gravite?` au moins) : le groupe transporte un lot illicite de cette gravité ou pire.
**L'op du monde** `saisirLaContrebande` : retire les lots illicites de tous les porteurs du groupe. **La formule**
`valeurCargaison` admet `'contrebande'` : la valeur de ces lots au prix de base.

**Le contrôle**, collection `controles.json` : `{ id, label, source, maison, quand: Condition, chance: { base, parPresence }, flow }`,
désigné par `MapPlace.controle?: ref('controle')`. À la première ouverture du marché d'un séjour, si `quand` est vrai, un dé
du monde (`openWorldTest`) dit s'il tombe : `base + parPresence × presenceDuGuet` %, 100 sous les yeux d'une patrouille ;
le `flow` se joue au groupe (`runFlow`, comme `resolvePortArrival`), puis la halle s'ouvre. Le séjour contrôlé est retenu à l'état et
s'efface quand le groupe quitte le lieu (`apresLeDeplacement`). Un autre `quand` et un autre `flow` font une quarantaine ou un péage.

## Le parcours

1. À la halle, « Chercher sous le manteau » (`chercherLaContrebande`) : Test de Ragot (+0) du groupe ; réussi, l'étal de
   contrebande tire : présence d'une cargaison, statut, marchandise de ce statut, quantité (`rollCargoQuantity`), prix de base ;
   puis le Ragot (−10) des rumeurs du milieu. Une recherche par ouverture de la halle.
2. Achat : prix de base × `coutPct`, Marchandage aux termes du document ; en Trahison, aucun Marchandage.
3. Vente : acheteur au d100 de `recherche`, moitié du lot en seconde tentative (halle). Un acheteur connu par une rumeur du
   lieu et du bien paie le prix de liste ; un acheteur de rencontre part du prix PAYÉ. Marchandage aux termes du document,
   précédé, au choix du joueur, d'un Test de Charme (+0) qui vaut ±1 DR.
4. Au port, un lot illicite ne se vend ni ne se brade ; à la halle, il ne se brade pas.
5. Contrôle (`fouille-du-guet`) : le joueur choisit de soudoyer ou de plaider.
   - Subornation à la Difficulté de la pire gravité portée ; réussie, le garde dit son prix (1d10 pistoles × 1, 3, 5 ou 10
     selon la gravité, DSLF 096 l.16-18) ; payé, on passe ; ratée ou refusé, on plaide.
   - Plaider : Charme ou Savoir (Loi), au choix, à la même Difficulté. Réussi : l'amende, 10 % de la valeur des lots
     illicites (MDG 15 l.247), et l'on passe papiers en règle ; qui ne la paie pas est saisi. Raté : amende et saisie, et
     délit au casier ; Maladresse ou récidive : l'arrestation (`sanction-du-guet`). Un récidiviste est toujours saisi.
   - Gravité odieuse : ni amende ni papiers. Plaidé avec succès, la cargaison est saisie ; sinon saisie et arrestation.

## Lots

- **Lot 1, le noyau** : document, collection, marchandises, Condition, op, formule, halle, contrôle, save, tests.
- **Lot 2, la vue** : `marcheEnVue`, projection, hôtes 2D et Godot (statut de l'offre et du lot, geste de recherche), Codex, libellés.
- **Lot 3, les événements** : `evenements-de-contrebande` (d10, 71 l.83-96) dans `tables.json`, tirés par une Activité sans coût
  « Monter un coup de contrebande », ouverte à la carrière `contrebandier` avant ses Revenus, une fois par intermède ; ses
  rangées sont des ops `revenusDIntermede`, `revenusInterdits` et `money`. La rangée 9 (« Roll Earnings twice and take the
  highest ») demande que le jet de Revenus se tire deux fois, le meilleur gardé.
- **Lot 4, la pose** : `controle` et `trafic` dans Ubersreik (deux marchés), Chroniques (marchés de villes de l'Index
  géographique, MSRC 13 l.183-278) ; un parcours par projet ; Atlas `docs/raw/4e/contrebande.md`.

## Arbitrages (valeurs maison, à consigner au ticket)

- C1. Prix de vente : « sell for their list price » (71 l.81) vaut pour l'acheteur connu d'avance (71 l.55), « 10% over what the
  Character paid » (71 l.59) pour celui trouvé au hasard. Les deux phrases tiennent ainsi ensemble.
- C2. Le contrôle a 50 % de chance, 10 de plus par point de présence du Guet : les rangées 6 à 10 du d10 de DSLF 084 l.27-33.
- C3. Le contrôle se joue à l'entrée du marché, une fois par séjour ; ce qu'on achète sur place ne s'y contrôle pas.
- C4. L'amende vaut 10 % de la valeur, le droit de douane de MDG 15 l.247 ; le livre ne la chiffre pas.
- C5. « Banned normal items » se plaide comme le taxé, à −20 ; seule la gravité odieuse est « subversive » (69 l.48).
- C6. Le prix des marchandises interdites spéciales et de Trahison, laissé au MJ (71 l.81), est écrit dans `cargoes.json`.
- C7. Rien ne se cache : comme au port (utilisateur, 2026-09-29, #2144).
