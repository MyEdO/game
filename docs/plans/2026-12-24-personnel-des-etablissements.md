# Le personnel d'un établissement : la mine et les dix Entreprises sur les mêmes lignes

Ticket: #5481

Lot 5 du plan `docs/plans/2026-12-23-effectifs.md` (#7672), première PR. Base : `chantier/5041-lot-28` à `2756abd797`.
Sources : ADE3 06 l.24, l.40, l.42 ; ADE3 09 ; ADE3 10 à 19 (*Expansion*) ; AA 09 l.450-471 ; Salzenmund 65 l.57-151.

## Cadrage

- **Demande** (laurent, 2026-12-23) : « Par contre étrange que seul la mine gère son personnel » ; « rends génériques les
  effets qui peuvent l'etre, de toute facon on parle de data driven, flow, ops et catalogue, rien hardcodé » (2026-12-22).
- **But réel** : les gens d'une Entreprise existent, s'engagent, aident, s'absentent, partent et se remplacent.
- **Ne change pas** : les prix, gages et Événements de la mine, `garde.ts`, le tour de campagne, les écrans validés.
- **Hors de cette PR** : les concurrents (PR suivante), les hommes du gang de DSLF, de la bande et du fief (ticket à part),
  les Possessions et les autres règles spéciales du lot F, le lot E ; ils restent au ticket.

## Inventaire

| Constat | Où |
|---|---|
| La mine range ses mineurs en cinq marques, une par Conscience, et répète leurs lignes, leurs `par` et leurs `tantQue` | `lieux-services.json`, `mine.marques` ; `MarqueDeSorte.consciences` |
| La paie d'une Conscience y est recopiée en montants, gardée par un test d'égalité | `mine.test.ts` « les gages des marques suivent… » |
| Un mineur rancunier ou attaché à sa région se perd : la marque ne porte sa Conscience que s'il est seul | `MarquePosee.conscience` |
| Les dix Entreprises n'ont personne ; neuf livrent des gens à l'Expansion (le Domaine à la deuxième) | ADE3 10-19 |
| Trois rangées d'Événement visent un employé et ne font rien | ADE3 09 l.25-27, l.57-59, l.73-75 |
| L'Assistance promise par six gabarits n'existe pas | ADE3 11 l.21-23, 12 l.21, 14 l.27, 17 l.23, 18 l.21, 19 l.21 |

## Modèle

**Un poste** se déclare dans la sorte (`personnel`, `grammaire/etablissement.ts`) : `id`, `label`, `conscience` (son
employé tire la sienne), `occupe` (une place), `exploitation` (ses lignes), `tient` (les postes qu'il tient au travail),
`auTravail` `{ ordre, presence }` (les marques qui font travailler un employé que sa Conscience rend oisif, selon qu'il lui
faut un ordre ou l'œil du patron), `promu` (le poste dont viennent ses gens). Postes et marques d'une sorte partagent un seul
espace d'ids : une Condition, un `par` ou un `tantQue` nomme l'un ou l'autre.

**Une ligne** se pose sur l'établissement (`EtatDeLEtablissement.personnel`) : `{ poste, nombre, conscience?, absence? }`,
`absence` étant la borne jusqu'où ces gens manquent. Deux lignes de mêmes clés se réunissent.

**Une seule lecture** (`engine/croissances.ts`, `effectifsEnPlace`) rend, par id, les gens en place et ceux à l'œuvre
(présents, que leur Conscience, un ordre, l'œil du patron ou un poste qui les `tient` fait travailler). Un gain se compte sur
ceux à l'œuvre, une charge sur tous ; un gage (`depart`) suit la paie de la Conscience de chacun. Les cinq marques de mineurs
deviennent le poste `mineur`, les quatre spécialistes chacun le leur ; `consciences`, `tient` et `conscience` quittent les marques.

**Deux ops**, à la place de `tirerLaConscience` et des champs `n` et `chance` de `demarquer` :
- `embaucher { sorte?, poste?, n? }` : engage et tire les Consciences ; l'escroc part, sauf tenu.
- `perdreDuPersonnel { sorte?, postes?, n?, chance?, auHasard?, oisifs?, renvoi?, absence? }` : retire des gens, ou les absente.
  Un `renvoi` joue ce que leur Conscience y attache (`conge`, AA 09 l.462).
Sans `sorte`, l'Entreprise du héros ; sans `poste`, le premier de sa sorte.

**Un niveau** déclare les gens qu'il emploie en tout (`niveaux[k].personnel` : `{ id, nombre, parInvestisseur? }`).
L'Expansion engage la différence, la promotion d'un poste passant devant ; la perte d'un niveau la retire.

## Règles et valeurs maison

1. **Aucun gage dans une Entreprise** : son coût couvre l'engagement (ADE3 06 l.24) et ses revenus sont nets. La paie d'une
   Conscience n'y change donc rien ; l'escroc, l'oisif et le rancunier y valent.
2. **Qui tire une Conscience** : qui est engagé à gages. Ni chevalier, ni prêtre, ni serf, ni homme d'un gang.
3. **Tirages d'une Expansion** : en silence, dits au seul MJ, un dé par personne étant hors de proportion pour douze écrivains.
4. **Remplacement** : à la clôture de l'interlude, une Entreprise engage ce qui lui manque (ADE3 09 l.59).
5. **Niveau dépeuplé** : une Source ne sert que si l'Entreprise en a les gens (ADE3 06 l.40, l.42). Un niveau qui n'a pas la
   moitié de ses gens perd ses avantages, et ceux d'au-dessus, jusqu'à leur retour (maison).
6. **Assistance** (`apporte.assistance` : `{ poste?, tests, bonus? }`, `tests` et `bonus` ceux de l'op `assistance`) : +10 aux
   Tests nommés dans la ville de l'Entreprise, +20 d'un artisan (ADE3 11 l.21-23), tant qu'un des gens du poste y est à
   l'œuvre ; la meilleure seule vaut. Elle entre où entre l'atelier (`modDeLAtelier`) et au Test de gain d'une Source. Les
   Compétences sont celles du livre (Métier, Recherche, l'art de la Troupe), sinon celles des Sources, hors Corps à corps
   (maison).
7. **Événements** : 11-13, un employé absent jusqu'à la fin de l'aventure ; 37-39, un employé part ; 49-51, une recrue de plus au
   premier poste, qui garde la Conscience tirée. Sans employé, 11-13 et 37-39 ne font rien (ADE3 09 l.59 « if one exists »).
8. **Nombres que le livre laisse vagues** : *handful* 5, *team* 5, chefs subalternes d'un gang 3, *many Apprentices* 6 de plus,
   coursiers du quatrième niveau 6 de plus, réseau d'informateurs 5.

| Entreprise | Expansion 1 | Expansion 2 | Expansion 3 |
|---|---|---|---|
| Coursiers | 2 coursiers | + 2 employés du dépôt | 8 coursiers |
| Atelier | 1 apprenti par investisseur | les mêmes, artisans | + 6 apprentis |
| Bande | 12 recrues | 12 membres, 12 recrues | + 3 chefs |
| Temple | | 5 prêtres | |
| Ordre | 3 chevaliers | 9 | 21 |
| Taverne | 2 serveurs, 1 videur, 1 palefrenier | | + 1 cocher |
| Étal | 2 commis | 7 | + 5 gardes |
| Domaine | | 200 serfs | |
| Troupe | 5 artistes | + 5 doublures | |
| Édition | 3 commis | + 5 informateurs | + 12 écrivains |

Un gabarit dont le premier poste n'est pas une embauche (Ordre, Domaine, Temple) déclare d'abord un serviteur, celui de 49-51.

## Preuves

- `mine.test.ts` : mêmes bourses qu'avant ; l'équipe mêlée ; le rancunier renvoyé ; règle éteinte.
- Une suite d'Entreprise à graine : chaque niveau de chaque gabarit emploie ses gens, l'apprenti promu garde sa Conscience,
  l'Événement les touche, la clôture les remplace, un niveau dépeuplé perd ses Sources puis les retrouve, l'Assistance vaut
  dans la ville et pas ailleurs, la sauvegarde se rouvre à l'identique et refuse un poste inconnu.
- Le secret : hors du siège MJ, ni la fiche ni le journal ne disent une Conscience.
