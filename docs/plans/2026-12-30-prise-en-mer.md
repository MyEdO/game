# La prise en mer : mener son navire, rattraper un marchand, garder sa cargaison (MyEdO/game#8024)

Ticket: #8024

Sources : MDG 13 l.354-402 (course-poursuite), MDG 14 l.289-300 (parts de prise), Lustria 23 l.7-15 (Port Reaver et Swamp Town), Lustria 86 l.60-61 (les ports, imprimés), MSRC 13 l.24-180 (le négoce), DSLF 099 l.9-21 (la bourse ou la vie).
Socle : l'embuscade du tour (`src/noyau/embuscade.ts`, plan `2026-12-22-embuscades-de-hors-la-loi.md`), le bateau à soi au tour (`src/noyau/bateauDuVoyage.ts`, #6516), le négoce des compagnies (#7625).

Jugé deux fois le 30 décembre, réfuté deux fois. Le lot est donc recoupé en deux livrables : la partie 1, ici, et la course des pirates, dans son propre document.

## Cadrage

- **But réel** : jouer un pirate de Port Reaver au tour de campagne (jalon 1 de Lustrie). laurent, 2026-12-29 : « Quand tu auras fini ton jalon, passe au suivant et ainsi de suite ».
- **Ne change pas** : l'embuscade à terre, la traversée jour par jour de Chroniques, les marchés imprimés des ports, les histoires (en attente de Malepierre).
- **Irréversible** : rien.

## Partie 1. Un navire à soi en mer

**Critère de fini** : au tour de campagne, une compagnie achète un knarr à la Playa, le charge au port, gagne Port Reaver sur lui sans payer de passage et y vend. Une compagnie de l'IA qui a son navire et une cargaison part dessus.

| Besoin | Existant étendu | Changement |
|---|---|---|
| Quels bateaux prennent la route | `bateauxAQuai`, `seNavigue`, `bateauxDeLaRoute` | la procédure de la voie d'eau de la route (fleuve ou mer) contre les `voies` de la fiche ; tout navire à quai compte |
| Le devis | `devisDeTrajet`, `refusDuTrajet` | sur son navire en mer : le Mouvement que donnent ses bras (`mouvementDuBateau`), jour et nuit, sans tarif de passager |
| Il porte du vrac | `landCarriers` (jamais `partyLandPossessions`, que lisent aussi l'attelage et les casses) | le navire de la compagnie, là où elle se tient, est un porteur, sa cale pour Contenance |
| L'IA prend le sien | `faconDeLIA`, `marcher` | ses bateaux se comparent à ses modes ; l'ordre porte `bateau` |
| Un profil lève un navire | `ProfilDeCompagnie.vehicules` | la nature de la Possession se dérive de la fiche (`ship`) |
| L'acheter | `refusDArmer`, le choix `r-knarr` du Naufragé | sous un tour de campagne, rien ne s'arme en navire de campagne : il reste une Possession amarrée au lieu ; Torgeir, patron de knarr à la Playa, en vend un au prix de la fiche |
| Le charger | le marché du port (`portFlow.ts`, MDG 15 l.318-399), que la Playa, Port Reaver et Swamp Town portent déjà | il s'ouvre à tout navire du groupe à quai (`naviresAuPort`), celui de campagne ou un navire possédé ; l'achat dit son porteur ; la traversée finie laisse ses milles au navire (`lastVoyageMilles`, MDG 15 l.365) |
| Il se perd en mer | `perdreLeBateau` | sans son navire en mer, la compagnie rebrousse chemin, recueillie à bord d'un autre (`rebrousse`) ; à pied le long de la rive reste la loi du fleuve |

Preuve : `bateau-du-voyage.hors-store.test.ts` (mer et fleuve par la même loi, devis, perte en mer, rien ne s'arme sous un tour), `convoi.hors-store.test.ts` (la cale porte ; l'IA charge et part sur le sien), une partie de Lustrie qui achète, charge, passe et vend.

## Partie 2. La poursuite, la prise et le marchand

Écrite à neuf : `2026-12-30-course-des-pirates.md`.
