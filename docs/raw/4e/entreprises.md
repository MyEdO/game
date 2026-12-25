# Atlas RAW — Entreprises (Archives of the Empire III)

> Référentiel **autosuffisant** des règles du cœur **4e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> ⚠️ Agent-généré + vérifié (passe adversariale). Chaque champ **Implémente** référence
> le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Entreprises : cadre général](#entreprises--cadre-général)
- [Fonder une Entreprise](#fonder-une-entreprise)
- [Format d'une fiche d'Entreprise](#format-dune-fiche-dentreprise)
- [Créanciers](#créanciers)
- [Rembourser la Dette](#rembourser-la-dette)
- [Paiements d'intérêts](#paiements-dintérêts)
- [Paiements d'intérêts manqués](#paiements-dintérêts-manqués)
- [Expansion d'une Entreprise](#expansion-dune-entreprise)
- [Événements d'Entreprise (table d100)](#événements-dentreprise-table-d100)
- [Type : Service de messagerie (Courier Service)](#type--service-de-messagerie-courier-service)
- [Type : Atelier d'artisan (Crafting Workshop)](#type--atelier-dartisan-crafting-workshop)
- [Type : Gang criminel (Criminal Gang)](#type--gang-criminel-criminal-gang)
- [Gang criminel : guerres de territoire](#gang-criminel--guerres-de-territoire)
- [Type : Temple (Holy Temple)](#type--temple-holy-temple)
- [Temple : Talents par dieu (Religious Alternatives)](#temple--talents-par-dieu-religious-alternatives)
- [Type : Ordre de chevalerie (Knightly Order)](#type--ordre-de-chevalerie-knightly-order)
- [Ordre de chevalerie : chapitres d'ordres existants](#ordre-de-chevalerie--chapitres-dordres-existants)
- [Type : Taverne (Tavern)](#type--taverne-tavern)
- [Type : Échoppe de marché (Market Parlour)](#type--échoppe-de-marché-market-parlour)
- [Type : Domaine noble (Noble Estate)](#type--domaine-noble-noble-estate)
- [Domaine noble : conditions d'accès (The Reality of Noble Estates)](#domaine-noble--conditions-daccès-the-reality-of-noble-estates)
- [Type : Troupe de spectacle (Performance Troupe)](#type--troupe-de-spectacle-performance-troupe)
- [Type : Maison d'édition (Publishing House)](#type--maison-dédition-publishing-house)
- [Créancier d'exemple : Grafina Griselda](#créancier-dexemple--grafina-griselda)

---

## Entreprises : cadre général

**Source :** ADE3 05 l.5-11

Les Entreprises sont des affaires que les Personnages font fructifier sur des semaines, des mois ou des années, en y investissant leur propre argent ou celui d'autrui (ADE3 05 l.9). ADE3 les situe par rapport à la Compétence de gain et au Revenu de la Carrière, et aux *Banking*, par des renvois au livre de base VO cités tels quels (ADE3 05 l.7) :

> « Every Career has an Earning Skill (**WFRP** pages 51–52) and a Status that determines their *Income* (**WFRP** page 198), both comparatively risk-free ways for Characters to earn money after a week's work. » — ADE3 05 l.7

> « Even *Banking* (**WFRP** page 196) may not return sufficient interest to satisfy covetous adventurers. » — ADE3 05 l.7

Entrées de l'Atlas 4e qui correspondent (VO *Income* / *Banking* → VF) : [Revenus](activites.md#revenus), dont le revenu est le « revenu standard déterminé par votre Statut » (LDB 23 l.191) ; [Opérations Bancaires](activites.md#opérations-bancaires), où « Votre argent sera relativement en sécurité et devrait générer des intérêts » (LDB 23 l.168).

L'échec d'une Entreprise tient d'ordinaire à la seule négligence du Personnage (ADE3 05 l.9) :

> « Usually, only a Character's negligence will cause their Enterprise to fail, which GMs can exploit to create new adventures that imperil the Enterprise unless attended to. » — ADE3 05 l.9

Ce que l'Entreprise apporte en plus des gains : ses propres Compétences de gain, ses règles spéciales, un accès à des situations sociales, et le travail à plusieurs Personnages, chacun profitant des bons résultats (ADE3 05 l.11) :

> « Enterprises have their own Earning Skills, which the Players may be more interested in developing for their Characters than the Earning Skill dictated by their Career. » — ADE3 05 l.11

> « Finally, Enterprises can be worked on by multiple Characters at once, improving the links of teamwork within a party. All contributing Characters profit when an Enterprise performs well. » — ADE3 05 l.11

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisesentreprises-cadre-general)

---

## Fonder une Entreprise

**Source :** ADE3 06 l.5-24

### Règle

#### Monter l'affaire › Fonder

Une entreprise se fonde à la création du personnage, avec son argent de départ ; entre deux aventures, pour une Activité ; ou pendant une aventure, si l'occasion se présente. (ADE3 06 l.20)

Il faut payer le coût de départ. S'il manque de l'argent, un **créancier** prête le reste, à condition que les personnages paient eux-mêmes au moins 10 %. Ce qu'il prête est la **dette** de l'entreprise. (ADE3 06 l.24, ADE3 07 l.13)

N'importe quelle Carrière convient. Plusieurs personnages peuvent partager une entreprise, ou en fonder chacun une. Un personnage n'en dirige jamais deux. (ADE3 06 l.22)

### Preuves

**Gabarit.** Le Personnage choisit l'un des dix gabarits d'Entreprise du supplément (ADE3 06 l.5) : Courier Service, Crafting Workshop, Criminal Gang, Holy Temple, Knightly Order, Tavern, Market Parlour, Noble Estate, Performance Troupe, Publishing House (ADE3 06 l.9-18). Les joueurs sont encouragés à inventer leur propre affaire et à l'adapter au gabarit le plus proche (ADE3 06 l.7).

**Trois voies d'acquisition** (ADE3 06 l.20) :

> « Characters may choose to start with an Enterprise in the Step 5: Trappings stage of character creation after calculating starting wealth (**WFRP** page 37), spend an Endeavour to acquire one during a period of downtime (**WFRP** page 195), or even have an opportunity to create or take over an Enterprise during an adventure, if the circumstances are appropriate. » — ADE3 06 l.20

Cadre des Activités du livre de base : [Cadre général des Activités](activites.md#cadre-général--entre-deux-aventures-) ; l'*Endeavour* (**WFRP** page 195) y répond à l'Activité, au folio 195 : « votre Personnage peut choisir de passer son temps à des occupations productives appelées Activités » (LDB 23 l.5).

**Carrières, associés, plafond.** Les Carrières suggérées ne limitent rien ; plusieurs Personnages peuvent fonder des Entreprises séparées ou s'associer dans une même Entreprise ; aucun Personnage ne gère plus d'une Entreprise à la fois (ADE3 06 l.22) :

> « Though each Enterprise template includes a list of Suggested Careers, there is no limitation on which Careers can select specific templates. » — ADE3 06 l.22

> « No Character can manage more than one Enterprise at once — such a demand on their time would necessitate abandoning their adventuring life entirely! » — ADE3 06 l.22

**Coûts de fondation et Créancier.** Acquérir l'Entreprise exige de payer ses Coûts de fondation (*Start-Up Costs*), indiqués au gabarit (ADE3 06 l.24) ; un Personnage, ou un groupe qui paie collectivement, peut faire couvrir le reste par un Créancier, à condition de payer au moins 10 % :

> « If a Character, or group of Characters paying collectively, cannot afford the full Start-Up Costs for an Enterprise — which is not unlikely, especially for starting Characters — they may approach a Creditor to loan them the rest of the capital they need. » — ADE3 06 l.24

> « At a minimum, Character must pay 10% of an Enterprise's Start-Up Costs when they first acquire it, or they are unable to attract Creditors and cannot afford to set up the business. » — ADE3 06 l.24

Exception au minimum de 10 % : le Gang criminel (ADE3 12 l.9 ; ADE3 12 l.19 — voir le topic de ce type).

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisesfonder-une-entreprise)

---

## Format d'une fiche d'Entreprise

**Source :** ADE3 06 l.26-52

### Règle

#### La faire tourner › Revenus

Avec l'Activité *Revenus*, ou en gagnant sa vie pendant une aventure, un personnage peut se servir d'une source de revenu de l'entreprise : il lance sa Compétence et compte son Statut au lieu du sien. L'entreprise doit encore avoir les biens que cette source demande. Le MJ peut accepter une autre Compétence. (ADE3 06 l.40)

Le Test est Accessible (+20). Raté, le gain est divisé par deux ; avec −6 DR ou pire, il est nul. (LDB 08 l.110)

| Statut | Gain, par point de Statut |
|---|---|
| Bronze | 2d10 sous |
| Argent | 1d10 pistoles |
| Or | 1 CO |

(LDB 08 l.114-118)

#### La faire tourner › Avantages

Les personnages se servent des locaux, des outils, des bêtes et des employés tant que l'entreprise fonctionne. S'ils en perdent souvent en aventure, le MJ peut baisser le Statut des revenus. (ADE3 06 l.42)

### Preuves

Chaque gabarit suit la même disposition (ADE3 06 l.28). Rubriques indicatives, sans portée mécanique : *Examples* (ADE3 06 l.30), *Suggested Careers* (ADE3 06 l.32), *Creditors* (ADE3 06 l.38), *Adventure Hooks* (ADE3 06 l.50).

Rubriques qui portent une règle :

- **Start-Up Costs** — le coût de fondation, avec le minimum de 10 % exigé pour attirer un Créancier (ADE3 06 l.34).
- **Interest Payments** — dus entre chaque aventure, et plus dus hors Dette (ADE3 06 l.36) :

> « **Interest Payments:** How much money the Characters invested in an Enterprise must pay between each adventure, in order to satisfy their Creditors. If the Enterprise is no longer in Debt, these payments are not required. » — ADE3 06 l.36

- **Sources of Income** — chaque Source donne une Compétence de gain suggérée et un Statut que le Personnage peut substituer temporairement au sien ; une Source n'est utilisable que si l'Entreprise possède les Possessions correspondantes (ADE3 06 l.40) :

> « For each Source of Income, a suggested Earning Skill is provided for Characters using the Enterprise during an adventure (WFRP pages 51–52), but other Skills may be accepted at the GM's discretion. Each of these income sources also lists a Status, which Characters may temporarily substitute for their own when working out how much money they make whilst Earning or using the Income Endeavour. Note that a Source of Income can only be used if the Enterprise has the corresponding Trappings. » — ADE3 06 l.40

Activité de l'Atlas 4e qui correspond à l'*Income Endeavour* : [Revenus](activites.md#revenus), dont le revenu est le « revenu standard déterminé par votre Statut » (LDB 23 l.191).

- **Trappings** — accessibles tant que l'Entreprise fonctionne ; leur perte répétée peut réduire le Statut des Sources (ADE3 06 l.42) :

> « Characters may find these Trappings useful whilst adventuring, but Enterprises that regularly lose Trappings to their owners' shenanigans may reduce the Status of their income sources, at the GM's discretion. » — ADE3 06 l.42

- **Special Rules** — avantages ou restrictions qui s'appliquent à tous les Personnages investis, ou dérogations aux règles générales des Entreprises (ADE3 06 l.44).
- **Expansion** — trois niveaux de développement, un à la fois (ADE3 06 l.46) :

> « **Expansion:** Three additional levels of development the Enterprise can progress through, one step at a time. Each level lists the cost to expand (including the minimum 10% cost if depending on Creditors), the new cost of Interest Payments, adjustments to the Enterprise's Status for purposes of Earning or gaining Income, and any additional Trappings or Special Rules acquired. » — ADE3 06 l.46

- **Alternate Events** — événements propres au type, substitués aux résultats 55–57 et 58–60 de la table des Événements d'Entreprise (ADE3 06 l.48) :

> « **Alternate Events:** Events that are specific to this kind of Enterprise, which should normally be substituted for results 55–57 and 58–60 on the Enterprise Events Table. » — ADE3 06 l.48

- **For Sale** — exemple complet, achetable au Coût de fondation habituel (ADE3 06 l.52).

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisesformat-d-une-fiche-d-entreprise)

---

## Créanciers

**Source :** ADE3 07 l.5-9

### Règle

#### Monter l'affaire › Fonder

Le créancier est un personnage du MJ, avec un nom, un métier et un caractère. Il a ses gardes, et des confrères qui récupéreront la dette s'il meurt. (ADE3 07 l.7, ADE3 07 l.9)

### Preuves

Les Créanciers sont des PNJ qui aident à payer les Coûts de fondation ; tant que l'Entreprise est en Dette, ils perçoivent les Paiements d'intérêts (ADE3 07 l.5) :

> « They do so not out of kindness, but out of greed, for as long as the Characters remain in Debt, their Creditors continue to collect income in the form of Interest Payments. » — ADE3 07 l.5

Le type de Créancier qu'on peut convaincre dépend du type d'Entreprise financée (ADE3 07 l.5). Le MJ lui donne un nom, une profession et une attitude ; chaque gabarit suggère des Créanciers, et les joueurs peuvent en proposer (ADE3 07 l.7). Le livre les décrit avides et impitoyables, protégés par leur propre sécurité, et liés à d'autres Créanciers habilités à recouvrer leurs Dettes s'ils meurent (ADE3 07 l.9) :

> « Because they inevitably make enemies, they invariably employ their own personal security, and set up arrangements with other Creditors who are empowered to collect outstanding Debts in the event of their demise. » — ADE3 07 l.9

Un Créancier détaillé sert d'exemple au topic Créancier d’exemple, Grafina Griselda (ADE3 20 l.3-33).

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisescreanciers)

---

## Rembourser la Dette

**Source :** ADE3 07 l.11-15

### Règle

#### La faire grandir › Rembourser

Une Activité, pour tout ou partie de la dette, sans date limite. Tant qu'il reste une dette, l'entreprise ne peut pas s'agrandir et doit payer ses intérêts. (ADE3 07 l.15)

### Preuves

La Dette de l'Entreprise est le reste des Coûts que les Personnages n'ont pas payé eux-mêmes (ADE3 07 l.13) :

> « When Characters ask Creditors to cover Start-Up Costs, they should make a note of all remaining costs not paid by the Characters themselves. This is how much money the Enterprise now owes the Creditor as Debt. » — ADE3 07 l.13

Rembourser coûte une Activité ; aucun délai n'est imposé ; tant que la Dette court, l'Entreprise ne peut pas s'agrandir et les Paiements d'intérêts restent dus (ADE3 07 l.15) :

> « As an Endeavour (**WFRP** page 195), Characters may seek out their Creditor to pay off some, or all, of their Enterprise's outstanding Debt. There is no time limit for repaying Debt, but whilst an Enterprise remains in Debt, it cannot Expand, though Characters must continue to make Interest Payments. » — ADE3 07 l.15

Exceptions de la table des Événements d'Entreprise : 45–48, rembourser sans Activité (ADE3 09 l.71) ; 70–72, s'agrandir malgré la Dette (ADE3 09 l.103).

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisesrembourser-la-dette)

---

## Paiements d'intérêts

**Source :** ADE3 07 l.17-19 ; ADE3 06 l.36

### Règle

#### La faire tourner › À chaque intermède

1. **Événement.** Un des associés peut lancer sur les Événements d'Entreprise au lieu de son événement personnel. Une seule fois pour toute l'entreprise. (ADE3 09 l.5)
2. **Activités.** Chacun fait les siennes, dont *Revenus* avec l'entreprise s'il le souhaite. (ADE3 07 l.19, ADE3 06 l.40)
3. **Intérêts.** Tant qu'il reste une dette, les associés paient les intérêts. Cela ne coûte pas d'Activité et ne fait pas baisser la dette. (ADE3 07 l.19, ADE3 06 l.36)
4. **Argent restant.** Celui qui n'est ni placé ni dépensé est perdu. (ADE3 07 l.19)

### Preuves

À chaque période entre deux aventures, les Personnages paient au Créancier le montant du gabarit ; ce paiement se règle après les Événements et les Activités, avant la perte de l'argent restant ; il ne réduit pas la Dette et ne coûte pas d'Activité (ADE3 07 l.19) :

> « Whenever Characters have a period of downtime between adventures, they must pay their Creditor the amount listed in the Enterprise template's Interest Payments section. This occurs after Events and Endeavours, but before the Characters lose any outstanding cash. Interest Payments do not reduce the Debt owed to a Creditor. Unlike repaying Debt, Interest Payments do not cost an Endeavour (many Creditors deliberately make themselves less available to those trying to break free of the debt cycle). » — ADE3 07 l.19

Hors Dette, les paiements ne sont plus dus (ADE3 06 l.36). ADE3 ne nomme pas l'étape du livre de base où l'argent restant se perd ; l'entrée de l'Atlas 4e qui traite de cet argent est [Argent à gaspiller](activites.md#argent-à-gaspiller) (rapprochement par l'objet, non par un renvoi d'ADE3) : « tout l'argent restant à votre Personnage est considéré dépensé » (LDB 23 l.15). Sans la règle optionnelle `argent-a-gaspiller` (désactivée par défaut, MyEdO/game#7129), l'intérêt se paie à la clôture de l'interlude du groupe, et le repos de clôture paie le couvert de chaque jour (champ `maison` de la règle).

Modificateurs de la table des Événements d'Entreprise : doublement jusqu'à extinction de la Dette (09–10, ADE3 09 l.23) ; dispense pour la période (95–97, ADE3 09 l.135).

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisespaiements-d-interets)

---

## Paiements d'intérêts manqués

**Source :** ADE3 07 l.21-29

### Règle

#### La faire grandir › Ne pas payer les intérêts

Ne payer qu'une partie des intérêts compte comme ne pas payer. (ADE3 07 l.23)

| Fois | Ce que fait le créancier | Ou ce qu'il exige |
|---|---|---|
| 1 | Il demande des comptes, et peut passer l'éponge si le prochain paiement est triplé. | une Faveur Mineure |
| 2 | Il fait saisir les biens les plus précieux, bloque les aventures des personnages par ses relations, ou leur fait casser les jambes, tout de suite ou pendant la prochaine aventure. | une Faveur Majeure |
| 3 | Prison pour dettes, vie de fugitif ou tueurs. L'entreprise est saisie ou brûlée. | une Faveur Importante |

(ADE3 07 l.27, ADE3 07 l.28, ADE3 07 l.29)

Refuser pour de bon de payer compte comme la troisième fois. (ADE3 07 l.29)

### Preuves

Ne pas payer, faute de moyens ou par choix, attire le mécontentement immédiat du Créancier, d'une gravité croissante avec le nombre de paiements manqués (ADE3 07 l.23). Les Faveurs renvoient au livre de base : « Rules for Favours can be found on **WFRP** page 198. » (ADE3 07 l.25) — entrée de l'Atlas 4e : [Faites-moi une Faveur !](activites.md#faites-moi-une-faveur-), où « Les Faveurs se répartissent en trois niveaux : Mineure, Majeure et Importante » (LDB 23 l.145).

> « The first time a Character misses an Interest Payment, it warrants **A Conversation**. The Creditor themself, or one of their representatives, visits the Character to demand an explanation for their failure. If the Character is sufficiently penitent, the Creditor may agree to let them off this once — but the next Interest Payment must be triple its normal value, in apology. Alternatively, the Creditor may decide that the Character owes them a Minor Favour. » — ADE3 07 l.27

> « The second time a Character misses an Interest Payment, the Creditor sends **A Warning**. Depending on the Creditor's sphere of influence, they may send debt collectors to take the Character or Enterprise's most valuable Trappings, lean on local politicians to obstruct adventuring activities, or hire a squad of brutes to break the Character's legs. This could occur immediately, or during the next adventure. Alternatively, the Creditor may decide that the Character owes them a Major Favour. » — ADE3 07 l.28

> « The third time a Character misses an Interest Payment, or if a Character indicates they have no intention of repaying a Creditor ever again, the Creditor makes **An Example** of them, to deter other debtors from doing likewise. They may have the Character arrested and taken to a debtor's prison (such as Mundsen Keep in Altdorf), force them into a living as a fugitive, or send a hit-squad to kill them publicly. In any event, the Enterprise is invariably seized by the Creditor, or simply burned to the ground. Alternatively, the Creditor may decide that the Character owes them a Significant Favour. » — ADE3 07 l.29

Synthèse : 1er manquement, *A Conversation* — paiement suivant triplé, ou Faveur mineure (ADE3 07 l.27) ; 2e, *A Warning* — saisie, obstruction ou violence, ou Faveur majeure (ADE3 07 l.28) ; 3e ou refus déclaré de payer, *An Example* — prison, fuite ou mort, Entreprise saisie ou brûlée, ou Faveur importante (ADE3 07 l.29). Le livre ne précise pas si le compte des manquements se remet à zéro (ADE3 07 l.21-29).

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisespaiements-d-interets-manques)

---

## Expansion d'une Entreprise

**Source :** ADE3 08 l.3-9 ; ADE3 06 l.46

### Règle

#### La faire grandir › Agrandir

Une Activité, pour le personnage qui mène l'affaire. Un niveau à la fois, trois en tout, et jamais avec une dette. Un créancier peut prêter, si les personnages paient au moins la part indiquée, 10 % du coût. (ADE3 08 l.5, ADE3 08 l.7, ADE3 08 l.9)

### Preuves

Une fois les Créanciers remboursés, l'Entreprise peut s'agrandir : capacités spéciales, meilleur Statut pour gagner ou percevoir un Revenu, Possessions supplémentaires ; le coût se paie comme des Coûts de fondation et remet le plus souvent en Dette ; l'Expansion coûte une Activité au Personnage qui la mène (ADE3 08 l.5) :

> « However, the increasing costs of operating at a larger scale also require an infusion of cash, exactly like the Start-Up Costs of first acquiring the Enterprise, and usually put the Character straight back into Debt again. Expansion also costs an Endeavour for the Character taking the lead in Expanding the Enterprise. » — ADE3 08 l.5

Chaque gabarit compte quatre niveaux, soit le niveau de fondation et trois Expansions (ADE3 08 l.7 ; ADE3 06 l.46) ; un Créancier peut aider, avec un apport minimal de 10 % :

> « Each Enterprise template has four levels. The Expansion section lists the Cost of Expanding to the next level, and the advantages it provides. As with Start-Up Costs, Characters may approach a Creditor to help them pay for Expansion, but must provide at least 10% of the cost themselves. » — ADE3 08 l.7

> « The Interest Payments for this new Debt will invariably increase, as detailed in the template, but otherwise the rules for Repaying Debt and managing Interest Payments remain the same. Characters may not Expand an Enterprise until they have paid off all their outstanding Debt. » — ADE3 08 l.9

Divergence interne, citée sans arbitrage : trois gabarits gardent les intérêts inchangés à l'Expansion.

> « Interest Payments remain at 5 gold crowns. » — ADE3 10 l.25

> « Interest Payments remain at 15 silver shillings. » — ADE3 11 l.21

> « The new Interest Payments remain at 5 gold crowns. » — ADE3 19 l.25

La Troupe les fait baisser à la 3e Expansion :

> « and the new Interest Payments are 3 gold crowns. » — ADE3 18 l.27

Effets de la table des Événements d'Entreprise sur l'Expansion : perte du dernier niveau (01–02, ADE3 09 l.11) ; abandon, au choix du Personnage, du dernier niveau contre l'extinction de toute la Dette (52–54, ADE3 09 l.79) ; Créancier refusé pour s'agrandir (31–33, ADE3 09 l.51) ; Expansion immédiate sans Activité et malgré la Dette (70–72, ADE3 09 l.103) ; Expansion temporaire (79–81, ADE3 09 l.115).

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisesexpansion-d-une-entreprise)

---

## Événements d'Entreprise (table d100)

**Source :** ADE3 09 l.5-139 ; ADE3 06 l.48

### Règle

#### La faire tourner › Événements d'entreprise

Table : effectTables/evenements-d-entreprise

### Preuves

Entre deux aventures, avant le choix des Activités, un Personnage investi dans une Entreprise peut tirer sur la table des Événements d'Entreprise au lieu de la table des Événements du livre de base ; une même Entreprise ne subit qu'un Événement par phase d'interlude (ADE3 09 l.5) :

> « Characters roll on the Events Table (**WFRP** page 193) between adventures, before they select their Endeavours. If a Character has invested in an Enterprise, they may choose to instead roll on the Enterprise Events Table, which is tailored to how recent happenings have impacted on the Character's Enterprise, rather than on their personal or adventuring life. If more than one Character is invested in the same Enterprise, only one Character can make this substitute — a single Enterprise cannot be affected by more than one Event in the same downtime phase. » — ADE3 09 l.5

Table du livre de base remplacée : [Tableau des Événements (d100)](activites.md#tableau-des-événements-d100), au folio 193 (LDB 22 l.10) comme l'*Events Table* (**WFRP** page 193) : « lancez d'abord 1d100 sur le tableau des Événements ci-après » (LDB 22 l.5). Les résultats 55–57 et 58–60 renvoient aux Événements alternatifs du type d'Entreprise (ADE3 09 l.81-87 ; ADE3 06 l.48). Pour un Gang criminel, quatre Événements cèdent la place à une guerre de territoire (ADE3 12 l.53-55, topic dédié). Le renvoi « the Character may repay Debt (see page 8) » du résultat 45–48 (ADE3 09 l.71) vise la page 8 d'ADE3, celle des Créanciers (folio 8 : ADE3 07 l.3).

Table recopiée verbatim (VO) :

| d100 | Événement | Effet | Réf |
|---|---|---|---|
| 01–02 | Looming Bankruptcy | Poor investments, the ravages of war, or simple ill-fortune bring the Character's Enterprise to the brink of failure. If the Enterprise has Expanded, it loses all advantages from its most recent Expansion, but retains the increased Debt and Interest Payments. Only repaying all Debt can restore the lost Expansion benefits. If the Enterprise has not Expanded, the business must close, lay off all staff, and sell its Trappings to cover costs. All outstanding Debts remain. At the GM's discretion, the Characters may attempt one last desperate scheme to save their Enterprise, as the subject of the next adventure. | ADE3 09 l.9-11 |
| 03–05 | Recession | Financial disaster strikes the local economy, and the best the Character can do is keep their Enterprise's doors open. No Character can use the Enterprise for Earning or Income Endeavours until the end of the next adventure. | ADE3 09 l.13-15 |
| 06–08 | Shoplifter Strikes | One of the Enterprise's Trappings, whatever is most valuable and portable, is stolen. The Character may attempt to reclaim it in the next adventure, or accept its loss as the cost of doing business. | ADE3 09 l.17-19 |
| 09–10 | Interest Inflation | The Enterprise's Creditor grows jealous of their success, and invokes an obscure clause in their contract to demand additional payment. The Enterprise's Interest Payments are now doubled, until all outstanding Debt is paid off. | ADE3 09 l.21-23 |
| 11–13 | Trapping Degrades | One of the Enterprise's Trappings deteriorates in quality. It may acquire a Flaw (if it is an item), lose a Trained Skill (if it is a Trained animal), or gain a Condition (if it is an employee). Severe afflictions are usually temporary, whilst milder problems usually persist, and already degraded items may be lost or destroyed entirely. The GM should determine the exact mechanical effects. | ADE3 09 l.25-27 |
| 14–16 | New Competition | A rival business, providing a similar service to the Character's Enterprise, starts muscling in on their territory. To keep up, the Character must undertake at least one Income Endeavour with the Enterprise during this batch of Endeavours, but receives only 50% of the usual income. The rival business remains an ongoing threat, and may even interfere with the Character's adventures. | ADE3 09 l.29-31 |
| 17–20 | Forced to Diversify | The GM chooses ones of the Enterprise's Sources of Income (whichever is most commonly used). The Source of Income is not available for Income Endeavours during this coming set of Endeavours, due to a drop in supply or demand. Other Sources of Income can be used as normal. | ADE3 09 l.33-35 |
| 21–23 | The Dreaded Auditors | Auditors from the treasury demand to see the Enterprise's books. The Character must spend an Endeavour assisting the investigation, or pay 10% of the Enterprise's most recent Start-Up Costs or Expansion Costs (whichever is higher) in non-compliance fees. | ADE3 09 l.37-39 |
| 24–26 | Gimme a Discount | A customer demands a substantial discount on the Enterprise's services. If the Character refuses, the customer begins to slander the business publicly, threatening its reputation. If the Character acquiesces, other customers follow suit, and the Enterprise's Income Statuses may reduce. The Character should decide now how to respond, and deal with the consequences next adventure. | ADE3 09 l.41-43 |
| 27–30 | I Need a Holiday | The Character experiences severe burnout, and discovers the necessity of taking time off. They cannot choose the Income Endeavour in the next round of Endeavours. Other Characters invested in the Enterprise can use it for Income Endeavours as normal. | ADE3 09 l.45-47 |
| 31–33 | Conservative Investments | Hand-wringing bean counters regard the current economic climate with dismay, betting only on sure prospects. No Characters may acquire a Creditor to help Expand an Enterprise during the next round of Endeavours. | ADE3 09 l.49-51 |
| 34–36 | The Grind | The Character spends their next week trapped in a non-stop cycle of work and sleep, as exhausting as it is profitable. They must choose an Income Endeavour before the next adventure, if possible, but otherwise no special effects apply. | ADE3 09 l.53-55 |
| 37–39 | I Quit! | An NPC member of staff (if one exists) leaves the Enterprise's employ, due to dissatisfaction, ambition, or untimely death. The employee is replaced by the start of the next adventure — this could be an opportunity for the Character to work more closely with an established NPC contact. | ADE3 09 l.57-59 |
| 40–41 | New Creditor | The Enterprise's Creditor sells the Character's Debt onto someone else. Depending on how well the Character got on with the old Creditor, this could be considered a cause for celebration, at least until the new Creditor is revealed to be just as much of a bastard as the old one. | ADE3 09 l.61-63 |
| 42–44 | Closed for Refurbishment | The Enterprise updates its storefront, offices, or other Trappings that correspond to business accommodation. It cannot be used to collect Income in the next batch of Endeavours, but afterwards the accommodation enjoys a practical and cosmetic uplift, which may provide Skill Test bonuses at the GM's discretion. | ADE3 09 l.65-67 |
| 45–48 | Creditor Visits | The Creditor starts poking around the Enterprise and demanding updates. Whilst annoying, it does provide an opportunity to repay Debts without jumping through the usual hoops. Before the next adventure starts, the Character may repay Debt (see page 8) without using an Endeavour. | ADE3 09 l.69-71 |
| 49–51 | New Hire | The Enterprise is profitable enough to recruit an NPC to help with its day-to-day business. Unfortunately, the Enterprise is not profitable enough to hire a particularly qualified, competent, or scrupulous employee, and they will need plenty of training and supervision over the coming adventures and periods of downtime. | ADE3 09 l.73-75 |
| 52–54 | Breakup Opportunity | An investor, or even one of the Enterprise's employees, offers to purchase a less-profitable fraction of the business, in hopes of turning it around. If the Enterprise has Expanded, the Character may accept the offer to lose all Trappings and other benefits from their most recent Expansion, but also pay off all outstanding Debt. Characters invested in the Enterprise may choose to Expand the Enterprise again at a later date, if their fortunes improve. | ADE3 09 l.77-79 |
| 55–57 | Alternate Event 1 | Refer to the corresponding Enterprise template for the specific enterprise type to determine this Event's effects. | ADE3 09 l.81-83 |
| 58–60 | Alternate Event 2 | Refer to the corresponding Enterprise template for the specific enterprise type to determine this Event's effects. | ADE3 09 l.85-87 |
| 61–63 | Business as Usual | The Character stays busy with taking stock, networking events, and keeping their customers happy — all the routine activities you would expect whilst running an Enterprise, with no special effects. | ADE3 09 l.89-91 |
| 64–66 | Co-Ownership | An investor, or even one of the Enterprise's employees, offers to buy in to the Enterprise as a co-owner. If the Character accepts, the co-owner pays off half of the Enterprise's outstanding Debt, but insists on some 'interesting' ideas for developing the Enterprise which the Character is now obliged to accommodate. | ADE3 09 l.93-95 |
| 67–69 | Upgraded Trapping | The Enterprise is profitable enough to improve one of its Trappings. It may acquire a Quality (if it is an item), gain a Trained Skill (if it is a Trained animal), or gain a new Skill (if it is an employee). Alternatively, a Trapping may lose a Flaw or Condition it is currently afflicted by, if appropriate. The GM should determine the exact mechanical effects. | ADE3 09 l.97-99 |
| 70–72 | Merger Opportunity | Another business owner in an adjacent industry offers to join forces with the Character. The Character and their co-investors may choose to immediately Expand their Enterprise. Expansion Costs must be paid as normal, but Expansion does not cost an Endeavour, and may be undertaken even if the Enterprise is still in Debt. Expansion Costs paid by a Creditor are added to the Enterprise's current Debt. Until all Debt is repaid, Interest Payments are made at the new Expanded rate. | ADE3 09 l.101-103 |
| 73-75 | Desperate Customer | A customer has urgent need of the Enterprise's services, and is willing to pay a premium for it. The Character chooses one of the Enterprise's Sources of Income. Until the start of the next adventure, the numerical value of the Income Source's effective Status is increased by 1. | ADE3 09 l.105-107 |
| 76–78 | In the Black | The Enterprise is making a tidy profit — nothing spectacular, but good enough to put everyone at ease. No additional effects apply. | ADE3 09 l.109-111 |
| 79–81 | Temporary Expansion | The Character loans larger accommodations, extra equipment, and temporary staff to take advantage of a brief, but valuable, surge in demand. Until the end of the next adventure, the Enterprise enjoys all the benefits of having Expanded to the next level. The Character pays no Expansion Costs for this temporary boon, and Interest Payments remain unchanged. | ADE3 09 l.113-115 |
| 82–85 | Taking Care of Itself | The Character's Enterprise is sufficiently established to keep ticking along with minimal supervision. The Character may immediately use the Enterprise to undertake an Income Endeavour. This does not count towards the Character's maximum number of Endeavours before the next adventure. | ADE3 09 l.117-119 |
| 86–88 | Innovation | Thanks to the Character's ingenuity, the Enterprise gains a new Source of Income. Players and GMs should work out together what the new Source of Income is, what Trappings are required to gain Income from it, and what the exact mechanical effects are. Generally, the effective Status should be equal to the second-highest existing Source of Income, whilst the Earning Skill should be different from any other Earning Skill currently used. | ADE3 09 l.121-123 |
| 89–91 | Rolling Profits | Business is booming! The Character reinvests those profits into improving the Enterprise's capacity to make money in the future. They choose one of the Enterprise's Sources of Income, and increase the numeric value of its effective Status by 1, on an ongoing basis. | ADE3 09 l.125-127 |
| 92–94 | New Trapping | The Character spends the Enterprise's profits on acquiring a new Trapping. This may be a duplicate of a Trapping the Enterprise already owns. Alternatively, it may be a new Trapping, with a value equal to or less than the Enterprise's Start-Up Costs or most recent Expansion Costs (whichever is higher). | ADE3 09 l.129-131 |
| 95–97 | Unexpected Generosity | Thanks to holiday cheer, their daughter's wedding, or the death of a wealthy relative, the Character's Creditor is in an uncharacteristically good mood. The Enterprise does not have to make an Interest Payment during this period of downtime. | ADE3 09 l.133-135 |
| 98–100 | Offer to Buy-Out | A wealthy entrepreneur is impressed with what the Character has built, and offers to purchase it wholesale. If the Character and their co-investors accept, they lose any benefits provided by the Enterprise, pay off all outstanding Debt, and gain wealth between them equal to double the Enterprise's Start-Up Costs or double the most recent Expansion Costs (whichever is greater). The Character may start a new Enterprise, stay on as a consultant, dedicate themself to adventuring full-time, or enjoy an early retirement! | ADE3 09 l.137-139 |

Les titres d'Événement sont recopiés sans leur graisse. Le livre porte « The GM chooses ones of the Enterprise's Sources of Income » [sic] (ADE3 09 l.35).

Il porte aussi le tiret simple de « 73-75: Desperate Customer » (ADE3 09 l.105).

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisesevenements-d-entreprise-table-d100)

---

## Type : Service de messagerie (Courier Service)

**Source :** ADE3 10 l.5-43

### Règle

#### Monter l'affaire › Fonder

Départ : **10 CO**, dont au moins 1 CO à soi. Intérêts : 10 pistoles par intermède. (ADE3 10 l.9, ADE3 10 l.11)

Le service a un dépôt, des cartes, des colis, et un moyen de transport au choix : un cheval de selle ; une barque ; un cheval de trait et un vieux chariot *Peu fiable* ; ou un bateau fluvial qui prend l'eau, *Peu fiable* aussi. (ADE3 10 l.19)

#### La faire tourner › Revenus

| Livraisons | Compétence | Statut |
|---|---|---|
| À pied | Résistance | Bronze 4 |
| À cheval | Chevaucher (Cheval) | Argent 1 |
| En chariot | Conduite d'attelage | Argent 2 |
| En barque | Ramer | Argent 2 |
| En bateau fluvial | Voile | Argent 3 |

(ADE3 10 l.15)

Un seul personnage par semaine pour chaque cheval, chariot, barque ou bateau. (ADE3 10 l.17)

#### La faire tourner › Avantages

Un personnage qui a pris *Revenus* avec la messagerie a +20 aux Tests pour voyager et s'orienter sur son territoire, en général une province, pendant l'aventure suivante, ou +40 si ce territoire est petit, une ville ou quelques villages. (ADE3 10 l.21)

#### La faire grandir › Agrandir

| Niveau | Coût | Part à soi | Intérêts |
|---|---|---|---|
| 1 | 100 CO | 10 CO | 5 CO |
| 2 | 100 CO | 10 CO | 5 CO |
| 3 | 300 CO | 30 CO | 15 CO |

(ADE3 10 l.23, ADE3 10 l.25, ADE3 10 l.27)

**Niveau 1.** Quelques coursiers, et au choix : un cheval de selle par associé, une barque par associé, un cheval de trait et un chariot, ou un bateau fluvial. (ADE3 10 l.23)

**Niveau 2.** Un revenu au choix passe à Argent 5. Des écuries, un entrepôt ou un quai, des employés, et des colis délicats à porter. (ADE3 10 l.25)

**Niveau 3.** Le territoire peut couvrir une grande province : +20 pour y voyager après *Revenus*, +40 si la messagerie se limite à une province, +60 à une ville ou quelques villages. Une boutique, nouvelle source de revenu (Marchandage, Argent 1). Un chariot ou un bateau de plus. (ADE3 10 l.27)

#### La faire tourner › Ses événements

À ces jets, ceci prend la place de ce que dit la table des *Événements d'entreprise*. (ADE3 06 l.48, ADE3 09 l.83, ADE3 09 l.87)

**Colis volé.** Des bandits volent un colis important. Le client veut le triple des intérêts actuels, en plus de ceux du créancier, à moins qu'on ne lui rapporte son colis pendant la prochaine aventure. (ADE3 10 l.31) <!-- jet: 55-57 -->

**La guerre.** L'armée est en campagne : *Revenus* rapporte 50 % de plus jusqu'à la prochaine aventure. Pendant celle-ci, des agents ennemis prennent le personnage pour cible. (ADE3 10 l.35) <!-- jet: 58-60 -->

### Preuves

Exemples, Carrières suggérées et Créanciers : ADE3 10 l.5-13 (indicatifs, ADE3 06 l.30-32).

> « **Start-Up Costs:** 10 gold crowns (minimum 1 gold crown) » — ADE3 10 l.9

> « **Interest Payments:** 10 silver shillings per downtime period. » — ADE3 10 l.11

> « **Sources of Income:** Deliveries on foot (*Endurance*, Brass 4); deliveries on horseback (*Ride (Horse)*, Silver 1); deliveries by wagon (*Drive*, Silver 2); deliveries by rowboat (*Row*, Silver 2); deliveries by riverboat (*Sail*, Silver 3). » — ADE3 10 l.15

Un seul Personnage par semaine par moyen de transport, sauf montures ou véhicules multiples (ADE3 10 l.17) :

> « Unless the Enterprise has multiple Horses, Wagons, Rowboats, or Riverboats, only one Character may Earn or collect *Income* using that method of transport during a week. » — ADE3 10 l.17

Possessions : dépôt, cartes, colis, et UN moyen de transport au choix parmi quatre (ADE3 10 l.19) :

> « Any one of the following: a Riding Horse; a Rowboat; a Draught Horse and an old Wagon with the *Unreliable* Flaw; a leaky Riverboat with the *Unreliable* Flaw. » — ADE3 10 l.19

**Règle spéciale** — bonus de voyage après une Activité de Revenus (ADE3 10 l.21) :

> « When a Character uses a Courier Service for the *Income* Endeavour between adventures, for the duration of the following adventure they gain +20 on any Tests to travel or navigate the territory their Enterprise operates in (which is typically the size of a province). If the Enterprise's patch is relatively small, like a single city or handful of villages, this bonus increases to +40. » — ADE3 10 l.21

**Expansions :**

- 1re (ADE3 10 l.23) : UN moyen de transport au choix (un Riding Horse par Personnage investi ; un Rowboat par Personnage investi ; un Draught Horse et un Wagon ; un Riverboat), plus quelques coursiers locaux. « The Expansion Cost is 100 gold crowns (minimum 10 gold crowns), and the new Interest Payments are 5 gold crowns. » (ADE3 10 l.23)
- 2e (ADE3 10 l.25) : une Source de revenus au choix passe à un Statut effectif Silver 5 ; installations pour chevaux, chariots ou bateaux ; employés ; livraisons sensibles possibles. « The Expansion Cost is 100 gold crowns (minimum 10 gold crowns). Interest Payments remain at 5 gold crowns. » (ADE3 10 l.25)
- 3e (ADE3 10 l.27) : territoire jusqu'à une grande province ; boutique comptant comme Source de revenus (*Haggle*, Silver 1) ; un Wagon ou Riverboat de plus. « The Expansion Cost is 300 gold crowns (minimum 30 gold crowns), and the new Interest Payments are 15 gold crowns. » (ADE3 10 l.27). Bonus de voyage révisé :

> « The maximum size is a grand province — Characters gain +20 on travel Tests within the area during adventures, so long as they used the Courier Service to gain *Income* during the previous batch of Endeavours. This bonus increases to +40 if the Enterprise remains focused on a single province, or +60 if it is only centred on a single city or handful of villages. » — ADE3 10 l.27

**Événements alternatifs** (verbatim) :

> « One of the Character's deliveries is intercepted by bandits, and an important package is lost. The cost to compensate the dissatisfied customer is triple the Enterprise's current Interest Payment (in addition to the Enterprise's usual Creditor payment). Alternatively, the Characters may attempt to recover the package in the next adventure, boosting the Enterprise's reputation if they succeed. » — ADE3 10 l.31 (55–57, titre ADE3 10 l.29)

> « The Imperial State Army enters the province on campaign, and rapid delivery of intelligence and materiel has never been more in demand. Until the start of the next adventure, any Character using the Courier Service for an *Income* Endeavour gains +50% to money earned. During the next adventure, the enemy's infiltrators target the Character, believing that they are harbouring military secrets. » — ADE3 10 l.35 (58–60, titre ADE3 10 l.33)

Accroches et exemple à vendre (Feiläufer Ferries, Créancier Captain Rudolph) : ADE3 10 l.37-43, narratifs.

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisestype-service-de-messagerie-courier-service)

---

## Type : Atelier d'artisan (Crafting Workshop)

**Source :** ADE3 11 l.5-44

### Règle

#### Monter l'affaire › Fonder

Départ : **15 CO**, dont au moins 1 CO et 10 pistoles à soi. Intérêts : 15 pistoles par intermède. (ADE3 11 l.9, ADE3 11 l.11)

L'atelier a les outils d'un métier, des matières premières, une licence de guilde vraie ou fausse, des livres techniques et une signature. (ADE3 11 l.17)

#### La faire tourner › Revenus

| Source | Compétence | Statut |
|---|---|---|
| Objets courants, vendus à un marchand | Métier | Bronze 5 |
| Pièce unique, sur commande | Art ou Métier | Argent 2 |

(ADE3 11 l.15)

#### La faire tourner › Avantages

Choisir une spécialité d'Art ou de Métier : +20 à ses Tests dans l'atelier. Pour un Métier, l'Activité *Artisanat* ne coûte pas de matières premières, sauf pour inventer. (ADE3 11 l.19)

#### La faire grandir › Agrandir

| Niveau | Coût | Part à soi | Intérêts |
|---|---|---|---|
| 1 | 5 CO | 10 pistoles | 15 pistoles |
| 2 | 100 CO | 10 CO | 5 CO |
| 3 | 200 CO | 20 CO | 10 CO |

(ADE3 11 l.21, ADE3 11 l.23, ADE3 11 l.25)

**Niveau 1.** Un apprenti par associé. Ils aident aux Tests de Métier (+10), livrent et gardent l'atelier, mais usent deux fois plus d'outils. (ADE3 11 l.21)

**Niveau 2.** Leur aide donne +20. Au choix : louer des places de travail (Marchandage, Argent 1) ; un second atelier, pour un nouveau Métier qui profite lui aussi des avantages de l'atelier ; une boutique, et les objets courants passent à Argent 2 ; ou des outils fins, et les pièces uniques passent à Argent 4. (ADE3 11 l.23)

**Niveau 3.** Un autre choix du niveau 2. L'atelier devient une maison de guilde et touche des cotisations (Commandement, Or 1). (ADE3 11 l.25)

#### La faire tourner › Ses événements

À ces jets, ceci prend la place de ce que dit la table des *Événements d'entreprise*. (ADE3 06 l.48, ADE3 09 l.83, ADE3 09 l.87)

**Pénurie.** Une matière indispensable manque. Pas de *Revenus* avec l'atelier pendant cet intermède. Si les personnages en trouvent une nouvelle source pendant la prochaine aventure, *Revenus* rapporte le double ensuite. (ADE3 11 l.27) <!-- jet: 55-57 -->

**Commande pressée.** Une grosse commande, très pressée. Si le personnage consacre toutes ses Activités à *Revenus*, il touche une fois *Revenus* de plus. Sinon, rien. (ADE3 11 l.29) <!-- jet: 58-60 -->

### Preuves

Exemples, Carrières suggérées et Créanciers : ADE3 11 l.5-13 (indicatifs, ADE3 06 l.30-32).

> « **Start-Up Costs:** 15 gold crowns (minimum 1 gold crown and 10 shillings) » — ADE3 11 l.9

> « **Interest Payments:** 15 silver shillings per downtime period. » — ADE3 11 l.11

> « **Sources of Income:** Mass production of common goods, sold to a retailer (*Trade (Any)*, Brass 5); commission of a unique item (*Art (Any)* or *Trade (Any)*, Silver 2). » — ADE3 11 l.15

> « **Trappings:** Tools and a small Workshop relevant to a specific Trade (**WFRP** page 305); a steady supply of raw materials; guild licence (real or forged); technical books and other training materials; a distinctive signature. » — ADE3 11 l.17

**Règle spéciale** — +20 aux Tests d'une Spécialisation d'Art ou de Métier dans l'atelier ; matières premières gratuites pour l'Activité *Crafting* avec ce Métier, sauf *Inventing* (ADE3 11 l.19) :

> « Choose an Art or Trade Skill Specialisation (**WFRP** page 118) — any Tests of that Skill within the Crafting Workshop gain an additional +20 modifier. In addition, if a Trade Skill is chosen, and a Character uses that Trade Skill as part of a *Crafting* Endeavour (**WFRP** page 197), the Character does not have to pay to acquire raw materials. This benefit does not apply when *Inventing*, which requires more specific materials. » — ADE3 11 l.19

Entrées de l'Atlas 4e qui correspondent : [Artisanat](activites.md#artisanat), où « les matières premières pour créer l'équipement de votre choix coûteront un quart du prix de l'équipement » (LDB 23 l.76) ; [Invention !](activites.md#invention-) : « Cette Activité vous permet d'inventer de nouveaux équipements » (LDB 23 l.157).

**Expansions :**

- 1re (ADE3 11 l.21) : un apprenti par Personnage investi ; ils apportent une Assistance (**WFRP** page 155) aux Tests de Métier, livrent et gardent l'atelier, mais usent deux fois plus d'outils. « The Expansion Cost is 5 gold crowns (minimum 10 silver shillings). Interest Payments remain at 15 silver shillings. » (ADE3 11 l.21)
- 2e (ADE3 11 l.23) : leur Assistance donne +20 au lieu de +10 ; une Source au choix parmi : location d'espace (*Haggle*, Silver 1) ; atelier d'un nouveau Métier (étend la règle spéciale à ce Métier) ; boutique (production courante à Silver 2) ; outils fins (commandes uniques à Silver 4). « The Expansion Cost is 100 gold crowns (minimum 10 gold crowns), and the new Interest Payments are 5 gold crowns. » (ADE3 11 l.23)
- 3e (ADE3 11 l.25) : une autre option de la 2e ; l'atelier devient une Guildhall, avec la Source « collecting guild dues (*Leadership*, Gold 1) ». « The Expansion Cost is 200 gold crowns (minimum 20 gold crowns), and the new Interest Payments are 10 gold crowns. » (ADE3 11 l.25)

**Événements alternatifs** (verbatim) :

> « **Alternate Event 1 (55–57 on the Enterprise Event Table):**  Supply of a precious resource essential to your craft (e.g. coal, diamond, iron, silk, or gromril) runs dry. Your Enterprise cannot gain Income in the upcoming round of Endeavours. If you discover a new source of supply in the next adventure, any Income Endeavours following that adventure provide double the usual wealth, as you'll be one step ahead of the competition. » — ADE3 11 l.27

> « **Alternate Event 2 (58–60 on the Enterprise Event Table):** A demanding customer asks for a complicated item to be produced in a short space of time. To complete the order, the Character must use all their Endeavours before the next adventure on Income Endeavours. If the order is complete, the Character receives a bonus, equivalent to an additional free Income Endeavour. If the Character is unwilling or unable to use all their Endeavours on Income (if they are an Elf, for example), the Event has no effect. » — ADE3 11 l.29

**Table d'exemple d'Expansion** (*EXAMPLE EXPANSION TABLE*, ADE3 11 l.39-44). Cellules recopiées verbatim ; la rangée de titre de la table (ADE3 11 l.39) est rendue en légende :

| Level | Cost | Interest | New Trappings | Effects |
|---|---|---|---|---|
| 2 | 10/- | 1/6 | Two Apprentices | Apprentices provide +10 to Trade Tests, run deliveries for you, and mind things while you are away. |
| 3 | 10 GC | 10/- | Former Apprentices become Artisans, plus either Rented Workspace or another Source of Income. | Artisans provide +20 on Trade Tests, and the Enterprise gains one of the following new Sources of Income: Rented Workspace (*Haggle*, Silver 1), a New Workshop (Any other Trade Skill of your choice), Dedicated Storefront (Status becomes Silver 2), etc |
| 4 | 20 GC | 1GC | Guildhall, many Apprentices, etc. | Choose another Source of Income, and your Workshop becomes a Guildhall |

Écart entre cette table et le texte (ADE3 11 l.21-25), que le livre ne résout pas : la colonne *Cost* porte les montants que le texte donne comme minimums de 10 % (10/- ; 10 GC ; 20 GC), et la colonne *Interest* porte des montants égaux au dixième de ceux du texte (1/6 contre 15 silver shillings ; 10/- contre 5 gold crowns ; 1GC contre 10 gold crowns) ; la table donne *Two Apprentices* (ADE3 11 l.42) là où le texte dit « one for every Character invested in the Enterprise » (ADE3 11 l.21).

Accroches et exemple à vendre (Giselmund's Arsenal) : ADE3 11 l.31-37, narratifs.

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisestype-atelier-d-artisan-crafting-workshop)

---

## Type : Gang criminel (Criminal Gang)

**Source :** ADE3 12 l.5-45

### Règle

#### Monter l'affaire › Fonder

Fonder un gang coûte **5 CO**. Par exception, un créancier peut avancer toute la somme. Intérêts : 10 pistoles par intermède. (ADE3 12 l.9, ADE3 12 l.11, ADE3 12 l.19)

Le gang a un repaire, un territoire de quelques rues, d'un village ou d'un bout de route ou de rivière, et un signe de reconnaissance. (ADE3 12 l.17)

#### La faire tourner › Revenus

| Métier | Compétence | Statut |
|---|---|---|
| Vol | Discrétion | Bronze 4 |
| Trafic de sorcières ou de hors-la-loi | Discrétion | Bronze 4 |
| Racket, recouvrement de dettes | Intimidation | Bronze 5 |
| Contrebande, faux | Charme | Bronze 5 |
| Meurtre sur commande | Corps à corps | Bronze 5 |

(ADE3 12 l.15)

#### La faire tourner › Avantages

Un personnage qui a mis au moins 1 CO dans le gang peut gagner le Talent *Criminel*, une seule fois. (ADE3 12 l.19)

#### La faire grandir › Agrandir

| Niveau | Coût | Part à soi | Intérêts |
|---|---|---|---|
| 1 | 10 CO | 1 CO | 2 CO |
| 2 | 100 CO | 10 CO | 20 CO |
| 3 | 400 CO | 40 CO | 80 CO |

(ADE3 12 l.23, ADE3 12 l.27, ADE3 12 l.31)

**Niveau 1.** Une douzaine de recrues peu sûres, qui parlent un langage codé et peuvent aider. Le territoire double. Un revenu au choix passe à Argent 2. (ADE3 12 l.21, ADE3 12 l.23)

**Niveau 2.** Les recrues deviennent des membres, d'autres arrivent sans cesse. Le territoire double encore. Un revenu au choix passe à Argent 4. Une amélioration du repaire. (ADE3 12 l.25, ADE3 12 l.27)

**Niveau 3.** Une province ou une grande ville, où personne ne commet un crime sans traiter avec le gang. Des lieutenants, et des informateurs pour les surveiller. Un personnage peut gagner le Talent *Caïd*. Une nouvelle source de revenu, le tribut des autres gangs (Intimidation, Or 1). Une deuxième amélioration du repaire. (ADE3 12 l.29, ADE3 12 l.31)

**Améliorations du repaire,** au choix : (ADE3 12 l.27)

- Il change sans cesse d'endroit, et ne peut être ni découvert ni infiltré. (ADE3 12 l.27)
- Un coffre : aux *Opérations bancaires*, le magot n'est découvert que sur un 1. (ADE3 12 l.27)
- Une façade légale, qui blanchit l'argent et devient une source de revenu (Marchandage, Argent 1). (ADE3 12 l.27)
- Une armurerie bien garnie et deux gardes, qui défendent le repaire en l'absence des personnages. (ADE3 12 l.27)

#### La faire tourner › Ses événements

À ces jets, ceci prend la place de ce que dit la table des *Événements d'entreprise*. (ADE3 06 l.48, ADE3 09 l.83, ADE3 09 l.87)

**Un gang rival.** Un autre gang empiète sur le territoire. **Céder :** pas de *Revenus* avec le gang pendant cet intermède. **Se battre :** le personnage commence la prochaine aventure *Exténué*, mais avec +20 pour traiter avec les criminels du coin. (ADE3 12 l.35) <!-- jet: 55-57 -->

**Le gros coup.** Un gros coup, et le Guet qui cherche. *Revenus* rapporte 50 % de plus, une seule fois pendant cet intermède, puis le gang ne peut pas servir à *Revenus* pendant l'intermède d'après. (ADE3 12 l.39) <!-- jet: 58-60 -->

### Preuves

Exemples, Carrières suggérées et Créanciers : ADE3 12 l.5-13 (indicatifs, ADE3 06 l.30-32).

> « **Start-Up Costs:** 5 gold crowns (minimum 0 — see Special Rules below) » — ADE3 12 l.9

> « **Interest Payments:** 10 silver shillings per downtime period. » — ADE3 12 l.11

> « **Sources of Income:** Theft (*Stealth (Any)*, Brass 4); trafficking of witches or other outlaws (*Stealth (Any)*, Brass 4); extortion or debt collection (*Intimidate,* Brass 5); sale of contraband or fraudulent items (*Charm*, Brass 5); murder-for-hire (*Melee (Any)*, Brass 5). » — ADE3 12 l.15

Possessions : un repaire, un territoire (quelques rues, un petit village, un tronçon de route ou de rivière), des signes d'initiés (ADE3 12 l.17).

**Règles spéciales** — fondation entièrement empruntable, et Talent *Criminal* gratuit pour tout investisseur d'au moins 1 couronne d'or, une seule fois (ADE3 12 l.19) :

> « Characters do not need to contribute any of their own money towards the Start-Up Costs of starting a Criminal Gang, and can borrow all of the Start-Up Costs from a Creditor (unfortunately, the Interest Payments are proportionately much higher). In addition, any Character who invests at least 1 gold crown in a Criminal Gang (as Start-Up Costs, Expansion Costs, Debt Repayments or Interest Payments) may choose to gain the *Criminal* Talent for free (**WFRP** page 135). A Character may only benefit from this free Talent once. » — ADE3 12 l.19

Le livre ne donne pas d'autre montant d'intérêts que celui de la fiche (ADE3 12 l.11) : la parenthèse de ADE3 12 l.19 ne chiffre aucune majoration.

**Expansions :**

- 1re (ADE3 12 l.21-23) : une douzaine de recrues peu fiables, un langage codé, une Assistance (**WFRP** page 155) possible ; territoire doublé ; une Source au choix à Silver 2. « The Expansion Cost is 10 gold crown (minimum 1 gold crown), and the new Interest Payments are 2 gold crowns. » (ADE3 12 l.23)
- 2e (ADE3 12 l.25-27) : les recrues deviennent membres, avec un afflux continu de nouvelles recrues ; territoire encore doublé ; une Source au choix à Silver 4 ; une amélioration du repaire au choix (citée ci-dessous). « The Expansion Cost is 100 gold crowns (minimum 10 gold crowns), and the new Interest Payments are 20 gold crowns. » (ADE3 12 l.27)

> « Lastly, choose one of the following upgrades for your lair: a constantly changing location, as proof against discovery or infiltration; a secure vault to store your ill-gotten gains, reducing the risk of others discovering your stash when *Banking* to 1 on the 1d100 (**WFRP** page 196); a legitimate storefront, useful for money laundering and providing its own Source of Income (*Haggle*, Silver 1); a well-stocked armoury and a pair of guards, who can defend the lair in your absence. » — ADE3 12 l.27

- 3e (ADE3 12 l.29-31) : un Personnage peut acheter immédiatement le Talent *Kingpin* gratuitement (**WFRP** page 140) ; une autre amélioration du repaire ; territoire étendu à une province rurale ou une grande ville ; sous-chefs et informateurs ; nouvelle Source « tribute from other gangs (*Intimidate*, Gold 1) ». « The Expansion Cost is 400 gold crowns (minimum 40 gold crowns), and the new Interest Payments are 80 gold crowns. » (ADE3 12 l.31)

Entrée de l'Atlas 4e pour *Banking* : [Opérations Bancaires](activites.md#opérations-bancaires), dont la planque se découvre sur 1d100 : « si le résultat est de 10 ou inférieur, votre planque a été découverte » (LDB 23 l.170).

**Événements alternatifs** (verbatim) :

> « Another gang encroaches onto your Gang's territory. If you back down, no Characters can use the Enterprise for *Income*  during this round of Endeavours, which is how long it takes for the local crime boss to put things right. If you fight back, it's gruelling — your Character begins the next adventure with the *Fatigued* Condition (**WFRP** page 169), but gains a +20 bonus to interact with local criminals, who respect the ferocity of your defence. » — ADE3 12 l.35 (55–57, titre ADE3 12 l.33)

> « Your latest score is such a major coup, it draws heat from law enforcement. It would be best to lay low for a while. If you use the *Income* Endeavour before the next adventure, you gain +50% on your earnings. However, you can only use the *Income*  Endeavour once in this round of Endeavours, and cannot use it at all in the round of Endeavours following the next adventure. » — ADE3 12 l.39 (58–60, titre ADE3 12 l.37)

Accroches et exemple à vendre (repaire des brigands de Kemperbad) : ADE3 12 l.41-45, narratifs.

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisestype-gang-criminel-criminal-gang)

---

## Gang criminel : guerres de territoire

**Source :** ADE3 12 l.47-65

### Règle

#### La faire tourner › Ses événements

**Guerre de territoire.** Un gang rival attaque. Elle se joue comme un 55 à 57, ou devient le sujet des prochaines aventures. (ADE3 12 l.53, ADE3 12 l.55, ADE3 12 l.57, ADE3 12 l.59) <!-- jet: 21-23 27-30 70-72 98-100 -->

#### La faire tourner › Les gangs en place

Altdorf a les Hooks et les Fish, Middenheim les Low Kings, Marienburg la Ligue des Gentlemen Entrepreneurs, Salzenmund les agents de la Reine des contrebandiers. S'installer chez eux demande d'être très discret, de leur laisser une grande part des gains, ou de leur faire la guerre. (ADE3 12 l.61, ADE3 12 l.63, ADE3 12 l.65)

### Preuves

Pour une Entreprise criminelle, quatre Événements n'ont pas lieu et déclenchent à la place un conflit avec une Entreprise criminelle rivale (ADE3 12 l.53-55) :

> « When determining Events for a criminal enterprise the following events do not take place: A Visit from the Auditors, I Need a Holiday, Merger Opportunity, and Offer to Buy Out. » — ADE3 12 l.53

> « Instead, such events trigger the onset of a conflict with a rival criminal enterprise. » — ADE3 12 l.55

Deux des noms ne reprennent pas exactement les titres de la table : *A Visit from the Auditors* et *Offer to Buy Out* (ADE3 12 l.53) répondent à « **21–23: The Dreaded Auditors** » (ADE3 09 l.37) et « **98–100: Offer to Buy-Out** » (ADE3 09 l.137) ; les deux autres sont « **27–30: I Need a Holiday** » (ADE3 09 l.45) et « **70–72: Merger Opportunity** » (ADE3 09 l.101).

Deux manières de résoudre le conflit (ADE3 12 l.57-59) :

> « There are two ways to approach this. The first is to use the details of Alternative Event 1 to resolve the issue without impacting too greatly on subsequent adventures. » — ADE3 12 l.57

> « However, if the GM has the time and is willing to do so, they could detail the disposition and character of the rival gang and introduce the turf war as a major theme of subsequent adventures. » — ADE3 12 l.59

« use the details of Alternative Event 1 » (ADE3 12 l.57) désigne l'Événement alternatif 1 du Gang criminel (ADE3 12 l.33-35, voir le topic du type).

Organisations criminelles établies : à Altdorf les Hooks et les Fish, à Middenheim les Low Kings, à Marienburg la League of Gentlemen Entrepreneurs, à Salzenmund les agents de la Smuggler Queen (ADE3 12 l.63). S'y implanter impose la discrétion, un arrangement (souvent une large part des profits) ou une guerre de territoire contre un ennemi puissant (ADE3 12 l.61, ADE3 12 l.65) :

> « Criminals setting up their own business in these areas must either take extreme care to do so surreptitiously, come to some arrangement with established gangs (which usually involves handing over large portions of their profits), or find themselves at the receiving end of a vicious turf war against an enemy with significant resources, and which is willing to sink to the most vicious of tactics in order to win victory. » — ADE3 12 l.65

Le livre ne chiffre ni la résolution d'une guerre de territoire menée en aventures, ni le coût d'un arrangement (ADE3 12 l.57-65).

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisesgang-criminel-guerres-de-territoire)

---

## Type : Temple (Holy Temple)

**Source :** ADE3 13 l.5-37

### Règle

#### Monter l'affaire › Fonder

Départ : **5 CO**, dont au moins 10 pistoles à soi. Intérêts : 6 sous par intermède. (ADE3 13 l.9, ADE3 13 l.11)

Un lieu de culte modeste, un grand symbole religieux, des vêtements sacerdotaux et des textes saints. Le temple est consacré à un dieu, choisi à la fondation. (ADE3 13 l.17, ADE3 13 l.19)

#### La faire tourner › Revenus

| Source | Compétence | Statut |
|---|---|---|
| Dons des fidèles | Charme | Bronze 3 |
| Cérémonies, mariages et funérailles | Savoir (Théologie) | Argent 1 |
| Traductions et travaux d'érudit | Langue ou Savoir | Argent 1 |

(ADE3 13 l.15)

#### La faire tourner › Avantages

Sur place, les Tests de Prière adressés à ce dieu ont +20, et la Prière compte comme une Compétence de base. Les associés y ont aussi le Talent *Visions sacrées*. (ADE3 13 l.19)

#### La faire grandir › Agrandir

| Niveau | Coût | Part à soi | Intérêts |
|---|---|---|---|
| 1 | 10 CO | 1 CO | 10 pistoles |
| 2 | 100 CO | 10 CO | 5 CO |
| 3 | 400 CO | 40 CO | 20 CO |

(ADE3 13 l.21, ADE3 13 l.25, ADE3 13 l.27)

**Niveau 1.** Les dons passent à Argent 1. Le culte confie au temple une relique à protéger. (ADE3 13 l.21)

**Niveau 2.** Le temple devient le centre du culte dans la province, avec des prêtres. Les dons passent à Argent 3. Au choix : une bibliothèque, un atelier ou des fortifications. Choisir une Bénédiction du culte : tout personnage peut l'accomplir dans le temple, sauf s'il a les Bénédictions ou les Miracles d'un autre dieu. (ADE3 13 l.23, ADE3 13 l.25)

**Niveau 3.** Une cathédrale et un lieu de pèlerinage, avec une voix dans la direction du culte. Les dons passent à Or 2. Des fidèles défendent le temple. Choisir un Miracle du dieu, aux mêmes conditions que la Bénédiction. (ADE3 13 l.27)

#### La faire tourner › Ses événements

À ces jets, ceci prend la place de ce que dit la table des *Événements d'entreprise*. (ADE3 06 l.48, ADE3 09 l.83, ADE3 09 l.87)

**Sacrilège.** Un fidèle viole un commandement dans le temple. Au choix : appeler sur lui la punition du dieu, dure ou même mortelle ; ou prendre la faute sur soi, gagner 1 Point de Péché, et avoir +20 aux Tests sociaux envers cette personne pendant la prochaine aventure. (ADE3 13 l.29) <!-- jet: 55-57 -->

**La faveur du dieu.** Le dieu récompense la piété du personnage. Pendant la prochaine aventure, la Prière est pour lui une Compétence de base, et il a le Talent *Béni* de ce dieu. S'il l'avait déjà, il a un Miracle du dieu. S'il est Béni d'un autre dieu, rien. (ADE3 13 l.31) <!-- jet: 58-60 -->

### Preuves

Exemples, Carrières suggérées et Créanciers : ADE3 13 l.5-13 (indicatifs, ADE3 06 l.30-32).

> « **Start-Up Costs**: 5 gold crowns (minimum 10 silver shillings) » — ADE3 13 l.9

> « **Interest Payments:** 6 brass pennies per downtime period. » — ADE3 13 l.11

> « **Sources of Income:** Donations of the faithful (*Charm*, Brass 3); ceremonial duties, such as officiating weddings or funerals (*Lore (Theology)*, Silver 1); academic services, such as translations of holy texts (*Language (Any)* or *Lore (Any)*, Silver 1). » — ADE3 13 l.15

Possessions : lieu de culte modeste, grand symbole religieux, vêtements sacerdotaux, textes saints (ADE3 13 l.17).

**Règle spéciale** — le Temple est consacré à un dieu choisi à l'acquisition (ADE3 13 l.19) :

> « Characters entreating that deity within the Temple's grounds gain a +20 bonus on any Pray Tests, and may treat Pray as a Basic Skill. In addition, all Characters who invest in the Holy Temple can use the *Holy Visions* Talent (**WFRP** page 138) whilst within the Temple's grounds. » — ADE3 13 l.19

**Expansions :**

- 1re (ADE3 13 l.21) : les dons passent à Silver 1 ; le culte confie au Temple une Relique à protéger. « The Expansion Cost is 10 gold crowns (minimum 1 gold crown), and the new Interest Payments are 10 silver shillings. » (ADE3 13 l.21)
- 2e (ADE3 13 l.23-25) : centre provincial du culte ; prêtres subordonnés en l'absence des Personnages ; dons à Silver 3 ; au choix une bibliothèque, un atelier (Métier choisi) ou des fortifications ; une Bénédiction choisie du Savoir divin du culte. « The Expansion Cost is 100 gold crowns (minimum 10 gold crowns), and the new Interest Payments are 5 gold crowns. » (ADE3 13 l.25)

> « Finally, choose a Blessing from your cult's Divine Lore — any Characters may enact that Blessing within the borders of the Temple, unless they have the Blessings or Miracles of a different god. » — ADE3 13 l.25

- 3e (ADE3 13 l.27) : lieu de pèlerinage, voix dans la direction du culte ; cathédrale ; dons à Gold 2 ; fidèles qui défendent le Temple ; un Miracle choisi. « The Expansion Cost is 400 gold crowns (minimum 40 gold crowns), and the new Interest Payments are 20 gold crowns. » (ADE3 13 l.27)

> « Finally, choose a Miracle of your god — any Characters may invoke that Miracle within the borders of the Temple, unless they have the Blessings or Miralces of a different god. » — ADE3 13 l.27 ([sic] : *Miralces*)

**Événements alternatifs** (verbatim) :

> « **Alternate Event 1 (55–57 on the Enterprise Event Table)**: One of your flock (an NPC chosen by the GM) violates a stricture of your god within the Temple grounds. You may choose: invite your god to smite the NPC, inflicting a harsh or possibly fatal punishment; or accept the trespass as your own failing, and gain 1 Sin point. If you choose the latter, you gain a +20 bonus on all social Tests targeting the grateful lay-person for the duration of the next adventure. » — ADE3 13 l.29

> « You devote yourself to supplication before your god, and are rewarded for your show of piety. For the duration of the next adventure, you count the Pray Skill as a Basic Skill (**WFRP**  page 117), and gain the *Bless* Talent (**WFRP** page 134), with a Divine Lore matching the god venerated by the Temple. If you already have the *Bless* Talent for the corresponding Divine Lore, you instead gain access to a Miracle of your god, for the duration of the next adventure. If you already have the Bless Talent for a different Divine Lore, you gain no benefit from this Event. » — ADE3 13 l.31 (58–60)

Accroches et exemple à vendre (Shrine of the Blue Stag, Créancier le hiérarque de Taal) : ADE3 13 l.33-37, narratifs.

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisestype-temple-holy-temple)

---

## Temple : Talents par dieu (Religious Alternatives)

**Source :** ADE3 13 l.39-54

### Règle

#### La faire tourner › Avantages

Selon le dieu du temple, les associés qui le vénèrent ont aussi un autre Talent sur place, ou un niveau de plus s'ils l'ont déjà : (ADE3 13 l.41, ADE3 13 l.54)

| Dieu | Talent |
|---|---|
| Manann | *Commandant émérite* |
| Morr | *Sans peur (Morts-vivants)* |
| Myrmidia | *Seigneur de guerre* |
| Ranald | *Tricheur* |
| Rhya | *Affinité avec les animaux*, domestiques seulement |
| Shallya | *Chirurgie* |
| Sigmar | *Volonté de fer* |
| Taal | *Affinité avec les animaux*, sauvages seulement |
| Ulric | *Assaut féroce* |
| Verena | *Tour des souvenirs* |

(ADE3 13 l.43-52)

### Preuves

En plus de *Holy Visions* (règle spéciale, ADE3 13 l.19), les fidèles des grands dieux du Vieux Monde peuvent bénéficier d'autres Talents sur le terrain du Temple où ils ont investi (ADE3 13 l.41) :

> « In addition, followers of the gods from the major Old World pantheon may benefit from other Talents whilst on the grounds of the temple they have invested in. » — ADE3 13 l.41

Liste recopiée verbatim (ADE3 13 l.43-52) :

| Dieu | Talent | Réf |
|---|---|---|
| Manann | Master and Commander (see Sea of Claws page 63) | ADE3 13 l.43 |
| Morr | Fearless (Undead) | ADE3 13 l.44 |
| Myrmidia | War Leader | ADE3 13 l.45 |
| Ranald | Cardsharp | ADE3 13 l.46 |
| Rhya | Animal Affinity (regarding domestic aminals only) | ADE3 13 l.47 |
| Shallya | Surgery | ADE3 13 l.48 |
| Sigmar | Iron Will | ADE3 13 l.49 |
| Taal | Animal Affinity (regarding wild animals only) | ADE3 13 l.50 |
| Ulric | Furious Assault | ADE3 13 l.51 |
| Verena | Tower of Memories | ADE3 13 l.52 |

> « If the character has the Talent already, they count as having an additional level of the Talent (if appropriate) when in the temple. » — ADE3 13 l.54

« Animal Affinity (regarding domestic aminals only) » [sic] (ADE3 13 l.47). *Sea of Claws* page 63 est un renvoi au supplément VO, cité tel quel.

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisestemple-talents-par-dieu-religious-alternatives)

---

## Type : Ordre de chevalerie (Knightly Order)

**Source :** ADE3 14 l.5-45

### Règle

#### Monter l'affaire › Fonder

Départ : **50 CO**, dont au moins 5 CO à soi. Intérêts : 2 CO et 10 pistoles par intermède. (ADE3 14 l.9, ADE3 14 l.11)

Une maison fortifiée avec salle d'assemblée, chapelle, armurerie et écurie, une charte, un étendard, et une salle du trésor presque vide. L'ordre est séculier, ou templier et consacré à un dieu. (ADE3 14 l.17, ADE3 14 l.21)

#### La faire tourner › Revenus

| Source | Compétence | Statut |
|---|---|---|
| Gérer les biens des chevaliers en campagne | Évaluation | Argent 5 |
| Dons de l'armée, des cultes ou des puissants | Charme | Argent 4 |
| Butin de campagne | Corps à corps | Argent 4 |

(ADE3 14 l.15)

#### La faire tourner › Avantages

Un personnage qui a mis au moins 1 CO dans l'ordre a +20 en Commandement envers les citoyens loyaux de l'Empire. Sa Carrière lui ouvre un Talent de plus : *Guerrier né* dans un ordre séculier, *Visions sacrées* dans un ordre templier. (ADE3 14 l.19, ADE3 14 l.21)

#### La faire grandir › Agrandir

| Niveau | Coût | Part à soi | Intérêts |
|---|---|---|---|
| 1 | 100 CO | 10 CO | 5 CO |
| 2 | 300 CO | 30 CO | 15 CO |
| 3 | 400 CO | 40 CO | 20 CO |

(ADE3 14 l.25, ADE3 14 l.27, ADE3 14 l.29)

**Niveau 1.** Trois chevaliers et leur suite, deux destriers harnachés et bardés. Les cotisations deviennent une source de revenu (Commandement, Argent 5). (ADE3 14 l.23, ADE3 14 l.25)

**Niveau 2.** Une demi-douzaine de chevaliers ; l'un d'eux garde toujours la maison et peut aider. Un revenu au choix passe à Or 2. Au choix : une bibliothèque, un atelier, des défenses ou une troupe d'hommes d'armes. (ADE3 14 l.27)

**Niveau 3.** Une douzaine de chevaliers de plus, et les premiers entrent au cercle intérieur. Un revenu au choix passe à Or 4. Un objet magique rejoint le trésor, et la maison gagne une enceinte. (ADE3 14 l.29)

#### La faire tourner › Ses événements

À ces jets, ceci prend la place de ce que dit la table des *Événements d'entreprise*. (ADE3 06 l.48, ADE3 09 l.83, ADE3 09 l.87)

**Appel à la croisade.** Un chevalier part en croisade loin de l'Empire et ne reviendra peut-être pas. Ses exploits peuvent servir la renommée de l'ordre. Sans chevalier du MJ dans l'ordre, rien. (ADE3 14 l.33) <!-- jet: 55-57 -->

**Le tournoi.** Un tournoi de joute. Jusqu'à la fin de la prochaine aventure, il compte comme une source de revenu (Corps à corps (Cavalerie), Or 2). (ADE3 14 l.37) <!-- jet: 58-60 -->

### Preuves

Exemples, Carrières suggérées et Créanciers : ADE3 14 l.5-13 (indicatifs, ADE3 06 l.30-32).

> « **Start-Up Costs:** 50 gold crowns (minimum 5 gold crowns) » — ADE3 14 l.9

> « **Interest Payments:** 2 gold crowns and 10 shillings. » — ADE3 14 l.11 (sans la mention *per downtime period* des autres gabarits, p. ex. ADE3 13 l.11)

> « **Sources of Income:** Financial services, including managing the estates of campaigning knights (*Evaluate*, Silver 5); charitable donations from the Imperial State Army, religious leaders, or political figures (*Charm*, Silver 4); plunder won on campaign (*Melee*, Silver 4). » — ADE3 14 l.15

Possessions : maison de chapitre (salle d'assemblée, chapelle, armurerie, entrée fortifiée, écurie), charte, étendard, salle du trésor presque vide (ADE3 14 l.17).

**Règles spéciales** (ADE3 14 l.19-21) :

> « Any Character who has invested at least 1 gold crown into a Knightly Order (as Start Up Costs, Expansion Costs, Debt Repayments, or Interest Payments) gains +20 to all Leadership Tests targeting loyal citizens of the Empire. » — ADE3 14 l.19

> « In addition, choose whether your Knightly Order is a secular order or a templar order (if the latter, choose a god they worship). Any character who has invested at least 1 gold crown into a secular order adds the *Warrior Born* Talent to their Career's list of available Talents. Any character who has invested at least 1 gold crown into a templar order adds the *Holy Visions* Talent to their Career's list of available Talents. » — ADE3 14 l.21

**Expansions :**

- 1re (ADE3 14 l.23-25) : trois chevaliers PNJ, avec suite et Possessions ; « You gain the collection of membership dues as an additional Source of Income (*Leadership*, Silver 5) » ; deux Destriers avec Saddle, Tack et Barding. « The Expansion Cost is 100 gold crowns (minimum 10 gold crowns), and the new Interest Payments are 5 gold crowns. » (ADE3 14 l.25)
- 2e (ADE3 14 l.27) : une demi-douzaine de chevaliers ; un chevalier garde toujours la maison de chapitre et peut fournir une Assistance (**WFRP** page 155) ; une Source au choix à Gold 2 ; une amélioration au choix (Library ; Workshop ; défenses ; peloton d'hommes d'armes). « The Expansion Cost is 300 gold crowns (minimum 30 gold crowns), and Interest Payments are increased to 15 gold crowns. » (ADE3 14 l.27)
- 3e (ADE3 14 l.29) : une douzaine de chevaliers de plus ; un objet magique versé au trésor ; les premiers chevaliers deviennent Knights of the Inner Circle ; une Source au choix à Gold 4 ; une défense périphérique. « The Expansion Cost is 400 gold crowns (minimum 40 gold crowns), and the new Interest Payments are 20 gold crowns. » (ADE3 14 l.29)

**Événements alternatifs** (verbatim) :

> « One of the Order's knights is called to crusade beyond the borders of the Empire, and vacates the chapterhouse. They may never return, but if the Character keeps track of their foreign exploits, they may be able to leverage the knight's adventures to promote the Order. If no NPCs have joined the Order, this Event has no effect. » — ADE3 14 l.33 (55–57, titre ADE3 14 l.31)

> « The Order is invited to partake in a jousting tournament, hosted by another Imperial Knightly Order, or their rivals in Bretonnia. The tournament is a splendid opportunity to earn valour and renown, not to mention prizes. Until the end of the next adventure, the tournament provides an additional Source of Income (*Melee (Cavalry)*, Gold 2). » — ADE3 14 l.37 (58–60, titre ADE3 14 l.35)

Accroches et exemple à vendre (tour d'Ironcast, Créancier Sir Baluin) : ADE3 14 l.39-45, narratifs.

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisestype-ordre-de-chevalerie-knightly-order)

---

## Ordre de chevalerie : chapitres d'ordres existants

**Source :** ADE3 14 l.47-75

### Règle

#### Monter l'affaire › Un chapitre d'un ordre existant

Un ordre connu amène des créanciers influents, ses propres chevaliers. En échange, les personnages se conduisent comme il l'exige et soutiennent sa prochaine campagne. (ADE3 14 l.49)

| Ordre | Lien | Ce qu'il exige | Talent |
|---|---|---|---|
| Soleil Flamboyant | Culte de Myrmidia | Être instruit, suivre les commandements de Myrmidia | *Seigneur de guerre* |
| Chevaliers Griffons | Culte de Sigmar | Être instruit, suivre les commandements de Myrmidia | *Affinité avec les animaux*, demigriffons et chevaux |
| Loups Blancs | Culte d'Ulric | Garder parfois le grand temple de Middenheim, suivre les commandements d'Ulric | *Assaut féroce* |

(ADE3 14 l.53-75)

### Preuves

Fonder un nouveau chapitre d'un ordre existant apporte l'appui de Créanciers influents (chevaliers de l'ordre), mais impose la conduite attendue d'un chevalier de l'ordre et le soutien à sa prochaine campagne (ADE3 14 l.49). Un ordre existant peut donner accès à un autre Talent que *Warrior Born* ou *Holy Visions* (ADE3 14 l.51) :

> « Existing orders may instead facilitate access to other Talents. Three examples are given here: » — ADE3 14 l.51

| Ordre | Benefits | Limitations | Talent | Réf |
|---|---|---|---|---|
| ORDER OF THE BLAZING SUN | Close ties to the Cult of Myrmidia | Knights are expected to be learned and follow the strictures of the cult of Myrmidia | *War Leader* | ADE3 14 l.53-59 |
| ORDER OF THE KNIGHTS GRIFFON | Close ties to the Cult of Sigmar | Knights are expected to be learned and follow the strictures of the cult of Myrmidia | *Animal Affinity* (Demigryphs and Horses only) | ADE3 14 l.61-67 |
| ORDER OF THE WHITE WOLVES | Close ties to the Cult of Ulric | Knights may be seconded to serve as guards to the High Temple in Middenheim, to follow the strictures of the cult of Ulric | *Furious Assault* | ADE3 14 l.69-75 |

Cellules recopiées verbatim. Pour les Knights Griffon, la limitation nomme le culte de Myrmidia (ADE3 14 l.65) alors que les liens déclarés sont avec le culte de Sigmar (ADE3 14 l.63) ; le livre ne le corrige pas. Le livre ne dit pas si le Talent d'un ordre existant s'ajoute aux Talents de Carrière comme ceux de la règle spéciale (ADE3 14 l.21) ou s'obtient autrement (ADE3 14 l.51).

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisesordre-de-chevalerie-chapitres-d-ordres-existants)

---

## Type : Taverne (Tavern)

**Source :** ADE3 15 l.5-35

### Règle

#### Monter l'affaire › Fonder

Départ : **5 CO**, dont au moins 10 pistoles à soi. Intérêts : 5 pistoles par intermède. (ADE3 15 l.9, ADE3 15 l.11)

Un bar, des tables, une cuisine, une cave, des chambres meublées, et de quoi les fournir en nourriture et en bière. (ADE3 15 l.17)

#### La faire tourner › Revenus

| Source | Compétence | Statut |
|---|---|---|
| Servir à manger et à boire | Métier (Cuisinier) | Bronze 4 |
| Tenir les chambres | Résistance | Bronze 4 |
| Acheter et vendre des rumeurs | Ragot | Bronze 4 |

(ADE3 15 l.15)

#### La faire tourner › Avantages

Un habitué peut ajouter Résistance à l'alcool aux Compétences de sa Carrière. (ADE3 15 l.19)

Un personnage qui commence une aventure à la taverne peut la commencer *ivre mort* : 1d10 sur la table de l'ivresse, et 1 Point de Chance gratuit, même au-delà de son maximum. Sa Chance revient à son maximum au début de la séance suivante. (ADE3 15 l.19)

#### La faire grandir › Agrandir

| Niveau | Coût | Part à soi | Intérêts |
|---|---|---|---|
| 1 | 50 CO | 5 CO | 2 CO et 10 pistoles |
| 2 | 100 CO | 10 CO | 5 CO |
| 3 | 200 CO | 20 CO | 10 CO |

(ADE3 15 l.21, ADE3 15 l.23, ADE3 15 l.25)

**Niveau 1.** Deux serveurs et un videur, une petite écurie avec son palefrenier, un cheval de selle et sa selle. Si les associés le veulent, un revenu au choix passe à Argent 1, mais la clientèle change. (ADE3 15 l.21)

**Niveau 2.** Un revenu au choix passe à Argent 3. De quoi se barricader, et un tromblon derrière le bar. (ADE3 15 l.23)

**Niveau 3.** Tout le monde y passe, et le personnel rapporte ce qu'il entend. Louer la salle pour une fête devient une source de revenu (Marchandage, Argent 4). Une diligence et son cocher. (ADE3 15 l.25)

#### La faire tourner › Ses événements

À ces jets, ceci prend la place de ce que dit la table des *Événements d'entreprise*. (ADE3 06 l.48, ADE3 09 l.83, ADE3 09 l.87)

**La bière augmente.** La bière augmente et il faut la couper. Sans fournisseur moins cher à la fin de la prochaine aventure, le Statut de « Servir à manger et à boire » baisse. (ADE3 15 l.27) <!-- jet: 55-57 -->

**Jour de fête.** Une fête locale : *Revenus* avec la taverne rapporte 50 % de plus jusqu'à la prochaine aventure. Si personne ne le prend, un concurrent en profite et devient un rival. (ADE3 15 l.29) <!-- jet: 58-60 -->

### Preuves

Exemples, Carrières suggérées et Créanciers : ADE3 15 l.5-13 (indicatifs, ADE3 06 l.30-32).

> « **Start-Up Costs:** 5 gold crowns (minimum 10 silver shilling) » — ADE3 15 l.9

> « **Interest Payments:** 5 silver shillings per downtime period. » — ADE3 15 l.11

> « **Sources of Income:** Serving food and drink (*Trade (Cook)*, Brass 4); servicing rental accommodation (*Endurance*, Brass 4); buying and selling local gossip and secrets (*Gossip*, Brass 4). » — ADE3 15 l.15

Possessions : approvisionnement en nourriture et bière, bar, tables, cuisine et cave, chambres meublées (ADE3 15 l.17).

**Règle spéciale** — Compétence *Consume Alcohol* ajoutée à la Carrière pour un habitué ; option de commencer l'aventure ivre mort (*Stinking Drunk*), qui rapporte un point de Fortune gratuit, même au-delà du maximum de départ, la Fortune revenant à son maximum habituel au début de la séance suivante (ADE3 15 l.19) :

> « Any Character who considers themself a regular at a local Tavern may add the Consume Alcohol Skill to those available for their Career. In addition, any Character who begins an adventure at a Tavern may choose to begin the adventure Stinking Drunk. Roll 1d10 and consult **WFRP** page 121 for the effects. Characters who begin the adventure Stinking Drunk gain a free point of Fortune, which can even take them above their starting maximum, though their Fortune resets to its usual maximum at the start of the next session. » — ADE3 15 l.19

**Expansions :**

- 1re (ADE3 15 l.21) : deux serveurs et un videur ; en option, une Source au choix à Silver 1 (au prix d'un changement de clientèle) ; petite écurie avec palefrenier ; un Riding Horse et une Saddle. « The Expansion Cost is 50 gold crowns (minimum 5 gold crowns), and the new Interest Payments are increased to 2 gold crowns and 10 silver shillings. » (ADE3 15 l.21)
- 2e (ADE3 15 l.23) : une Source au choix à Silver 3 ; barricades et défenses pour s'y retrancher ; un Blunderbuss derrière le bar. « The Expansion Cost is 100 gold crowns (minimum 10 gold crowns), and the new Interest Payments are 5 gold crowns. » (ADE3 15 l.23)
- 3e (ADE3 15 l.25) : centre social ; le personnel sert d'informateurs ; « Event accommodation becomes a new Source of Income (*Haggle*, Silver 4) » ; un Coach avec cocher. « The Expansion Cost is 200 gold crowns (minimum 20 gold crowns), and the new Interest Payments are 10 gold crowns. » (ADE3 15 l.25)

**Événements alternatifs** (verbatim) :

> « **Alternate Event 1 (55–57 on the Enterprise Event Table):** Your regular supplier of ale raises their prices, and you are forced to water down drinks to maintain your profit margin. Your grumbling patrons tolerate the change until the end of the next adventure. If you haven't found a more affordable supplier by the end of that adventure, the effective Status of serving food and drink at the Tavern decreases. » — ADE3 15 l.27

> « **Alternate Event 2 (58–60 on the Enterprise Event Table):** A local festival or other celebration sees an increase in demand for both out-of-town accommodation and alcohol. Characters using the Tavern for the Income Endeavour increase their earnings by +50% until the start of the next adventure. If no Characters use the Income Endeavour, another establishment picks up the custom instead. The GM should provide details of this competing establishment, and introduce them as a rival in future adventures. » — ADE3 15 l.29

Le livre ne précise pas de combien baisse le Statut de l'Événement 1 (ADE3 15 l.27).

Accroches et exemple à vendre (The Cups Inn, Créancier Brandt Kolter) : ADE3 15 l.31-35, narratifs.

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisestype-taverne-tavern)

---

## Type : Échoppe de marché (Market Parlour)

**Source :** ADE3 16 l.5-39

### Règle

#### Monter l'affaire › Fonder

Départ : **5 CO**, dont au moins 10 pistoles à soi. Intérêts : 5 pistoles par intermède. (ADE3 16 l.9, ADE3 16 l.11)

Un étal couvert qui se démonte, des marchandises, un boulier et une caisse, et une licence de guilde s'il en faut une. (ADE3 16 l.17)

#### La faire tourner › Revenus

| Source | Compétence | Statut |
|---|---|---|
| Marchandises courantes | Marchandage | Bronze 5 |
| Marchandises spéciales, sur commande | Marchandage | Bronze 5 |

(ADE3 16 l.15)

#### La faire tourner › Avantages

**Après *Revenus* avec les marchandises courantes :** +20 en Marchandage jusqu'à la fin de la prochaine aventure. Le MJ peut plutôt accorder la réussite automatique d'un Marchandage contre une Faveur, rendue d'ordinaire par des Activités à l'intermède suivant. (ADE3 16 l.19)

**Après *Revenus* avec les marchandises spéciales :** +20 aux Tests de Disponibilité jusqu'à la fin de la prochaine aventure. (ADE3 16 l.19)

#### La faire grandir › Agrandir

| Niveau | Coût | Part à soi | Intérêts |
|---|---|---|---|
| 1 | 50 CO | 5 CO | 2 CO et 10 pistoles |
| 2 | 100 CO | 10 CO | 5 CO |
| 3 | 200 CO | 20 CO | 10 CO |

(ADE3 16 l.23, ADE3 16 l.25, ADE3 16 l.27)

**Niveau 1.** Une vraie boutique, ouverte tous les jours, et deux vendeurs. Un revenu au choix passe à Argent 1. La pièce voisine sert de logis, ou se loue (Marchandage, Argent 1). (ADE3 16 l.21, ADE3 16 l.23)

**Niveau 2.** D'autres vendeurs, et du temps libre à volonté. Un revenu au choix passe à Argent 3. Au choix : un atelier ; un cheval de trait, un chariot et leur écurie ; ou un entrepôt et son garde. (ADE3 16 l.25)

**Niveau 3.** La boutique est au centre d'un marché, dont les emplacements se louent (Marchandage, Argent 5). Les vendeurs rapportent ce qu'ils entendent. Un autre choix du niveau 2, des gardes et des barricades. (ADE3 16 l.27)

#### La faire tourner › Ses événements

À ces jets, ceci prend la place de ce que dit la table des *Événements d'entreprise*. (ADE3 06 l.48, ADE3 09 l.83, ADE3 09 l.87)

**Marché fermé.** Le conseil ferme le marché pour un mois. Pas de *Revenus* avec la boutique jusqu'à la prochaine aventure ; à l'intermède d'après, ils rapportent 50 % de plus. (ADE3 16 l.29) <!-- jet: 55-57 -->

**Un surplus bienvenu.** Un surplus de marchandises règle une vieille obligation. Une Faveur due par le personnage ou l'entreprise baisse d'un niveau ; une Faveur Mineure est rendue. (ADE3 16 l.31) <!-- jet: 58-60 -->

### Preuves

Exemples, Carrières suggérées et Créanciers : ADE3 16 l.5-13 (indicatifs, ADE3 06 l.30-32).

> « **Start-Up Costs:** 5 gold crowns (minimum 10 silver shillings) » — ADE3 16 l.9

> « **Interest Payments:** 5 silver shillings per downtime period. » — ADE3 16 l.11

> « **Sources of Income:** Sale of general goods (*Haggle*, Brass 5); sale of specialist goods, ordered from a contact out of town or made-to-order (*Haggle*, Brass 5). » — ADE3 16 l.15

Possessions : étal couvert démontable, marchandises, abaque et cassette, licence de guilde le cas échéant (ADE3 16 l.17).

**Règle spéciale** — bonus de Marchandage ou de Disponibilité selon la Source exploitée en Activité de Revenus (ADE3 16 l.19) :

> « Characters who spend an Endeavour gaining *Income* from sale of general goods gain +20 to Haggle Tests until the end of the next adventure. GMs may alternately allow Characters to automatically succeed on Haggle Tests in the next adventure by offering a Favour instead (**WFRP** page 198), usually repaid by spending Endeavours in the next period of downtime. In addition, Characters who spend an Endeavour gaining *Income* from sale of specialist goods can often arrange for their own special deliveries at the same time, gaining +20 to Availability Tests (**WFRP** page 290) until the end of the next adventure. » — ADE3 16 l.19

Entrée de l'Atlas 4e pour les Faveurs : [Faites-moi une Faveur !](activites.md#faites-moi-une-faveur-), où « Les Faveurs se répartissent en trois niveaux : Mineure, Majeure et Importante » (LDB 23 l.145).

**Expansions :**

- 1re (ADE3 16 l.21-23) : « you employ a couple of shopkeepers » ; boutique permanente ouverte tous les jours ; une Source au choix à Silver 1 ; la pièce attenante sert de logis, ou se loue comme Source (*Haggle*, Silver 1). « The Expansion Cost is 50 gold crowns (minimum 5 gold crowns), and the new Interest Payments are 2 gold crowns and 10 silver shillings. » (ADE3 16 l.23)
- 2e (ADE3 16 l.25) : une amélioration au choix (Workshop avec Métier ; Draught Horse et Wagon avec écurie ; Warehouse et un garde) ; davantage de commis, temps libre à volonté ; une Source au choix à Silver 3. « The Expansion Cost is 100 gold crowns (minimum 10 gold crowns), and the new Interest Payments are 5 gold crowns. » (ADE3 16 l.25)
- 3e (ADE3 16 l.27) : centre d'un marché, Source de location d'emplacements (*Haggle*, Silver 5) ; commis informateurs ; une autre amélioration de la 2e ; gardes et barricades. « The Expansion Cost is 200 gold crowns (minimum 20 gold crowns), and the new Interest Payments are 10 gold crowns. » (ADE3 16 l.27)

**Événements alternatifs** (verbatim) :

> « **Alternate Event 1 (55–57 on the Enterprise Event Table):**  The local council closes market day for the month, to mark a tragedy, religious holiday, or other special event. No Character may use a Market Parlour to earn Income until the start of the next adventure. In the period of downtime following the next adventure, all Income from Market Parlour is increased by 50% to represent the built-up demand from your customers. » — ADE3 16 l.29

> « **Alternate Event 2 (58–60 on the Enterprise Event Table):**  Your business interests and the needs of your stakeholders conveniently align, allowing you to pay off an outstanding debt with spare goods and no additional inconvenience. Choose a Favour owed by you or the Enterprise (**WFRP** page 198), and downgrade it one level — a Significant Favour becomes a Major Favour, a Major Favour becomes a Minor Favour, or a Minor Favour is repaid entirely. » — ADE3 16 l.31

Accroches et exemple à vendre (House of Clockwork Delights, Harald Tinkerfinger) : ADE3 16 l.33-39, narratifs.

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisestype-echoppe-de-marche-market-parlour)

---

## Type : Domaine noble (Noble Estate)

**Source :** ADE3 17 l.5-43

### Règle

#### Monter l'affaire › Fonder

Départ : **5 CO**, dont au moins 10 pistoles à soi. Intérêts : 5 pistoles par intermède. (ADE3 17 l.9, ADE3 17 l.11)

Les personnages ne tiennent d'abord qu'une petite partie du domaine, une ferme, un jardin, un pavillon ou une aile du manoir, avec les outils de leur poste. (ADE3 17 l.5, ADE3 17 l.17)

#### La faire tourner › Revenus

| Source | Compétence | Statut |
|---|---|---|
| Travail de maison | Résistance | Bronze 4 |
| Travail des champs | Résistance | Bronze 3 |

(ADE3 17 l.15)

#### La faire tourner › Avantages

Pour un personnage qui a mis au moins 6 sous dans le domaine, les bonus et les malus dus au Statut sont doublés. (ADE3 17 l.19)

#### La faire grandir › Agrandir

| Niveau | Coût | Part à soi | Intérêts |
|---|---|---|---|
| 1 | 50 CO | 5 CO | 2 CO et 10 pistoles |
| 2 | 300 CO | 30 CO | 3 CO |
| 3 | 500 CO | 50 CO | 25 CO |

(ADE3 17 l.23, ADE3 17 l.27, ADE3 17 l.29)

**Niveau 1.** Les personnages surveillent les terres voisines, nouvelle source de revenu (Perception, Argent 2). Les voisins doivent les aider, parfois à contrecœur. Un cheval de selle harnaché. (ADE3 17 l.21, ADE3 17 l.23)

**Niveau 2.** Tout le domaine, comme seigneur ou régent, avec deux cents paysans. L'impôt devient une source de revenu (Commandement, Or 3). Le comte électeur peut exiger des soldats. Trois biens de la liste. (ADE3 17 l.25, ADE3 17 l.27)

**Niveau 3.** Une des grandes figures politiques de la province. L'impôt passe à Or 5. Deux autres biens de la liste, ou un bien extravagant à proposer au MJ. (ADE3 17 l.29)

**La liste des biens :** une bibliothèque ; un atelier ; une garde-robe luxueuse et son tailleur ; une écurie de six chevaux de selle harnachés ; deux carrosses, leurs chevaux et leurs cochers ; un hangar à bateaux et un yacht ; une caserne, ses hommes d'armes et leur capitaine. (ADE3 17 l.27)

#### La faire tourner › Ses événements

À ces jets, ceci prend la place de ce que dit la table des *Événements d'entreprise*. (ADE3 06 l.48, ADE3 09 l.83, ADE3 09 l.87)

**La charité.** Les plus pauvres du domaine demandent la charité. Donner autant que les intérêts actuels permet d'ignorer les malus dus au Statut jusqu'à la fin de la prochaine aventure. (ADE3 17 l.33) <!-- jet: 55-57 -->

**Le maître est en voyage.** Le maître est en voyage. Jusqu'à la prochaine aventure, les personnages peuvent se servir d'un revenu du niveau suivant. Au niveau 3, rien. (ADE3 17 l.37) <!-- jet: 58-60 -->

### Preuves

Exemples, Carrières suggérées et Créanciers : ADE3 17 l.5-13 (indicatifs, ADE3 06 l.30-32). Avant toute Expansion, les Personnages ne gèrent qu'une petite partie du Domaine : « Characters only run a small part of the Estate, until the Enterprise Expands. » (ADE3 17 l.5)

> « **Start-Up Costs:** 5 gold crowns (minimum 10 silver shillings) » — ADE3 17 l.9

> « **Interest Payments:** 5 silver shillings per downtime period. » — ADE3 17 l.11

> « **Sources of Income:** Domestic labour (*Endurance*, Brass 4); field labour (*Endurance*, Brass 3). » — ADE3 17 l.15

Possessions : une ferme, un jardin, un pavillon, une aile de manoir ou autre petite partie du Domaine, avec les outils de Métier du poste (ADE3 17 l.17).

**Règle spéciale** — doublement des bonus et malus de Statut (ADE3 17 l.19) :

> « Any Character who has invested at least 6 brass pennies into a Noble Estate (as Start-Up Costs, Expansion Costs, Debt Repayments or Interest Payments) doubles the bonuses and penalties of Status on any Skill Tests they undertake (**WFRP** pages 50–51). » — ADE3 17 l.19

**Expansions :**

- 1re (ADE3 17 l.21-23) : supervision des sections voisines, Source (*Perception*, Silver 2) ; les voisins doivent une Assistance (**WFRP** page 155), parfois de mauvaise grâce ; un Riding Horse avec Saddle et Harness. « The Expansion Cost is 50 gold crowns (minimum 5 gold crowns), and the new Interest Payments are 2 gold crowns and 10 silver shillings. » (ADE3 17 l.23)
- 2e (ADE3 17 l.25-27) : tout le Domaine, comme seigneur ou régent ; deux cents paysans ; trois Possessions au choix dans une liste de sept ; Source de l'impôt (*Leadership*, Gold 3) ; obligation de fournir des soldats au comte électeur. « The Expansion Cost is 300 gold crowns (minimum 30 gold crowns), and the new Interest Payments are 3 gold crowns. » (ADE3 17 l.27)

> « The Estate incorporates the labour of two hundred peasants, and any three of the following Trappings: a Library; a Workshop (choose a relevant Trade); an extravagant wardrobe, with a personal tailor at your beck and call; a stable of half a dozen Riding Horses, with Saddles and Harnesses; a garage with a pair of Coaches, Horses to pull them, and valets to drive them; a boathouse with pleasure yacht; a barracks and regiment of men-at-arms, with a captain to lead them. » — ADE3 17 l.27

- 3e (ADE3 17 l.29) : deux Possessions de plus de la liste, ou une Possession extravagante proposée au MJ ; l'impôt passe à Gold 5 ; figure politique majeure de la grande province. « The Expansion Cost is 500 gold crowns (minimum 50 gold crowns), and the new Interest Payments are 25 gold crowns. » (ADE3 17 l.29)

**Événements alternatifs** (verbatim) :

> « The Estate's poorest workers fall upon hard times, and beg for charity that will help them to survive the upcoming season. You may choose to rescue them by paying an amount equal to your current Interest Payments. If you donate, your show of mercy defies the expectations of your social class. You may choose to ignore any penalties on Skill Tests due to your Status until the end of the next adventure. » — ADE3 17 l.33 (55–57, titre ADE3 17 l.31)

> « Your master is travelling abroad, and places additional responsibility on your shoulders. Excel, and you shall be richly rewarded. Until the start of the next adventure, you may use a Source of Income from the next higher level of Expansion. If you have already Expanded the Estate three times, this Event has no additional effect. » — ADE3 17 l.37 (58–60, titre ADE3 17 l.35)

Accroches et exemple à vendre (Mankroft House, Créancier Gisbert Franc) : ADE3 17 l.39-43, narratifs.

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisestype-domaine-noble-noble-estate)

---

## Domaine noble : conditions d'accès (The Reality of Noble Estates)

**Source :** ADE3 17 l.45-53

### Règle

#### Monter l'affaire › Qui peut avoir un domaine

Là où la noblesse tient ses terres, comme au Reikland, il faut le Talent *Sang noble*, ou recevoir le domaine d'un puissant en remerciement de services rendus. (ADE3 17 l.49, ADE3 17 l.51)

Dans les marches du nord et de l'est, c'est plus facile. En Bretonnie, aucun roturier ne possède de terres. Dans les Principautés frontalières, chacun peut se tailler un fief. (ADE3 17 l.53)

### Preuves

L'encadré reconnaît que les règles du type laissent n'importe qui fonder un Domaine noble pour une petite mise (ADE3 17 l.47), puis restreint l'accès selon la région :

> « In provinces of the Old World where land is held securely, and a respect for aristocratic tradition is strong, there is no chance for an adventurer to be granted the opportunity to set up an estate of their own. A Character either must have the Noble Blood Talent, or to have won the appreciation of very important people and have been granted tenure of an estate in recognition of such services. » — ADE3 17 l.49

Exemple : la Baronnie de Böhrn (**WFRP** page 278) montre comment, « in places like the Reikland », chaque village et chaque étendue de forêt relèvent de plusieurs familles nobles, vassales d’un suzerain (ADE3 17 l.51). La baronne Agetta y a confié une tenure non héréditaire à trois titulaires ; à leur mort ou leur disgrâce, elle peut la transmettre à un autre candidat ou en confier la gestion à sa propre maison (ADE3 17 l.51). Dans les marches du nord et de l'est, moins d'obstacles, avec des règles de reconnaissance variables selon les lieux ; en Bretonnie, aucun roturier propriétaire n'est toléré ; dans les Principautés frontalières, chacun peut se tailler un fief (ADE3 17 l.53).

Hors l'exemple du Reikland, le livre ne dresse pas la liste des provinces qui relèvent du régime strict, ni comment se mesure l'« appreciation of very important people » (ADE3 17 l.49-53).

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisesdomaine-noble-conditions-d-acces-the-reality-of-noble-estates)

---

## Type : Troupe de spectacle (Performance Troupe)

**Source :** ADE3 18 l.5-37

### Règle

#### Monter l'affaire › Fonder

Départ : **5 CO**, dont au moins 10 pistoles à soi. Intérêts : 5 pistoles par intermède. (ADE3 18 l.9, ADE3 18 l.11)

Un cheval de trait et un chariot, des costumes, des accessoires, des instruments et des textes, souvent en mauvais état. (ADE3 18 l.17)

#### La faire tourner › Revenus

| Source | Compétence | Statut |
|---|---|---|
| Dons après un spectacle public | Divertissement, Représentation ou Musicien | Bronze 4 |
| Spectacle privé | Divertissement, Représentation ou Musicien | Argent 1 |
| Vente de souvenirs | Marchandage | Bronze 5 |

(ADE3 18 l.15)

#### La faire tourner › Avantages

Un personnage qui a mis au moins 6 sous dans la troupe choisit : toutes les Compétences de Représentation et de Musicien deviennent pour lui des Compétences de base ; ou une spécialité de Divertissement, de Représentation ou de Musicien entre dans sa Carrière. (ADE3 18 l.19)

**Nouveau spectacle.** Une Activité pour l'écrire. Les trois prochains *Revenus* de la troupe avec ce spectacle rapportent 50 % de plus. (ADE3 18 l.19)

#### La faire grandir › Agrandir

| Niveau | Coût | Part à soi | Intérêts |
|---|---|---|---|
| 1 | 50 CO | 5 CO | 2 CO et 10 pistoles |
| 2 | 200 CO | 20 CO | 10 CO |
| 3 | 300 CO | 30 CO | 3 CO |

(ADE3 18 l.23, ADE3 18 l.25, ADE3 18 l.27)

**Niveau 1.** Cinq artistes de plus, qui peuvent aider, pour de plus grands spectacles, ou deux à la fois. Un revenu au choix passe à Argent 3. Le chariot se déplie en scène. (ADE3 18 l.21, ADE3 18 l.23)

**Niveau 2.** Une salle à soi, qui se loue aussi (Marchandage, Argent 3), des coulisses mieux garnies, et une doublure pour chaque artiste. (ADE3 18 l.25)

**Niveau 3.** La troupe attire des célébrités, nouvelle source de revenu un intermède sur deux (Divertissement, Représentation ou Musicien, Or 2). Au choix : une scène spectaculaire, de plus grandes coulisses, un atelier, ou trois animaux dressés. (ADE3 18 l.27)

#### La faire tourner › Ses événements

À ces jets, ceci prend la place de ce que dit la table des *Événements d'entreprise*. (ADE3 06 l.48, ADE3 09 l.83, ADE3 09 l.87)

**Spectacles interdits.** Un seigneur en deuil interdit les spectacles. Gagner de l'argent avec la troupe, c'est braver l'interdit, avec des suites possibles pendant la prochaine aventure. (ADE3 18 l.29) <!-- jet: 55-57 -->

**Un riche admirateur.** Un riche admirateur. À partir de là, chaque jet d'Événement d'Entreprise s'accompagne d'un 1d10. **8 à 10 :** la troupe gagne le double jusqu'à la fin de la prochaine aventure, mais il demande un service. **1 ou 2 :** il se lasse et disparaît. (ADE3 18 l.31) <!-- jet: 58-60 -->

### Preuves

Exemples, Carrières suggérées et Créanciers : ADE3 18 l.5-13 (indicatifs, ADE3 06 l.30-32).

> « **Start-Up Costs:** 5 gold crowns (minimum 10 silver shillings) » — ADE3 18 l.9

> « **Interest Payments:** 5 silver shillings per downtime period. » — ADE3 18 l.11

> « **Sources of Income:** Donations following public performances (*Entertain (Any)* or *Perform (Any)* or *Play (Any)*, Brass 4); bookings for private events (*Entertain (Any)* or *Perform (Any)*  or *Play (Any)*, Silver 1); sale of merchandise (*Haggle*, Brass 5). » — ADE3 18 l.15

Possessions : un Draught Horse et un Wagon ; costumes, accessoires, instruments et textes, surtout en mauvais état (ADE3 18 l.17).

**Règles spéciales** (ADE3 18 l.19) :

> « Any Character who has invested at least 6 brass pennies into a Performance Troupe (as Start-Up Costs, Expansion Costs, Debt Repayments, or Interest Payments) can choose to either treat all Perform and Play Skills as Basic Skills (**WFRP** page 117), or select a single Entertain, Perform, or Play Skill Specialisation and add it to the Skills available for their Career. In addition, any Character working for a Performance Troupe may spend an Endeavour to produce new material for their Troupe. The next three Income Endeavours undertaken using the Performance Troupe and the new routine increase earnings by +50%. » — ADE3 18 l.19

**Expansions :**

- 1re (ADE3 18 l.21-23) : cinq artistes de plus, qui fournissent d'ordinaire une Assistance (**WFRP** page 155) ; une Source au choix à Silver 3 ; le Wagon se déplie en scène. « The Expansion Cost is 50 gold crowns (minimum 5 gold crowns), and the new Interest Payments are 2 gold crowns and 10 silver shillings. » (ADE3 18 l.23)
- 2e (ADE3 18 l.25) : salle permanente, louable comme Source (*Haggle*, Silver 3) ; coulisses mieux fournies ; une doublure par artiste. « The Expansion Cost is 200 gold crowns (minimum 20 gold crowns), and the new Interest Payments are 10 gold crowns. » (ADE3 18 l.25)
- 3e (ADE3 18 l.27) : une amélioration au choix parmi quatre (scène spectaculaire ; coulisses étendues ; Workshop avec Métier ; trois animaux Trained) ; Source des célébrités, utilisable une phase sur deux. « The Expansion Cost is 300 gold crowns (minimum 30 gold crowns), and the new Interest Payments are 3 gold crowns. » (ADE3 18 l.27) — le livre écrit 3 gold crowns, moins que les 10 gold crowns du niveau précédent (ADE3 18 l.25), sans commentaire.

> « This provides its own Source of Income (*Entertain (Any)* or *Perform (Any)* or *Play (Any)*, Gold 2), but can only be chosen in alternating phases of Endeavours — if you derive Income from this Source after an adventure, you cannot use it in the round of Endeavours following the next adventure. » — ADE3 18 l.27

**Événements alternatifs** (verbatim) :

> « **Alternate Event 1 (55–57 on the Enterprise Event Table):** In response to a personal tragedy, a local lord outlaws dance and other frivolities, until their mood improves. If any Characters choose to Earn or gain Income with the Performance Troupe, they are flouting the ban or performing in secret venues. This may result in unpleasant ramifications during the next adventure. » — ADE3 18 l.29

> « **Alternate Event 2 (58–60 on the Enterprise Event Table):** A wealthy individual reveals themself a fan of the Troupe's work, though their patronage is not without complications. Roll 1d10 after all future rolls on the Enterprise Event Table. On an 8–10, the Troupe gains double the wealth from Sources of Income until the end of the next adventure, but the patron demands the Troupe make adjustments to their material, undertake a private performance, or provide some other favour. On a 1–2, the Troupe loses the fleeting attention of their benefactor, and this Event has no further effect. » — ADE3 18 l.31

Le livre ne précise pas l'effet d'un 3–7 sur le 1d10 de l'Événement 2 (ADE3 18 l.31).

Accroches et exemple à vendre (Wenger's Warrior Entertainment) : ADE3 18 l.33-37, narratifs.

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisestype-troupe-de-spectacle-performance-troupe)

---

## Type : Maison d'édition (Publishing House)

**Source :** ADE3 19 l.5-39

### Règle

#### Monter l'affaire › Fonder

Départ : **10 CO**, dont au moins 1 CO à soi. Intérêts : 10 pistoles par intermède. (ADE3 19 l.9, ADE3 19 l.11)

Une presse et ses fournitures, un bureau, une petite bibliothèque. (ADE3 19 l.17)

#### La faire tourner › Revenus

| Source | Compétence | Statut |
|---|---|---|
| Grands tirages | Métier (Imprimeur) | Bronze 4 |
| Éditions limitées, à la main ou sur commande | Métier (Imprimeur) | Bronze 5 |
| Publicités | Marchandage | Bronze 4 |

(ADE3 19 l.15)

#### La faire tourner › Avantages

La première fois qu'un personnage y prend *Revenus*, il gagne le Talent *Lire/Écrire*, ou *Lecture rapide* s'il l'avait déjà. (ADE3 19 l.19)

Un personnage qui a mis au moins 1 pistole dans la maison a +20 aux Tests de l'Activité *Recherche de Savoir*. (ADE3 19 l.19)

#### La faire grandir › Agrandir

| Niveau | Coût | Part à soi | Intérêts |
|---|---|---|---|
| 1 | 50 CO | 5 CO | 2 CO et 10 pistoles |
| 2 | 100 CO | 10 CO | 5 CO |
| 3 | 100 CO | 10 CO | 5 CO |

(ADE3 19 l.21, ADE3 19 l.23, ADE3 19 l.25)

**Niveau 1.** Trois clercs, qui font des recherches ou aident. Un revenu au choix passe à Argent 2, les autres à Argent 1. Un cheval de selle harnaché. (ADE3 19 l.21)

**Niveau 2.** Un réseau d'informateurs, et des enquêtes sur commande (Perception ou Recherche, Argent 4). Un cheval de trait et un chariot. (ADE3 19 l.23)

**Niveau 3.** Une douzaine d'écrivains. Les auteurs célèbres deviennent une source de revenu un intermède sur deux (Art (Écriture), Or 2). Un autre revenu passe à Argent 5. (ADE3 19 l.25)

#### La faire tourner › Ses événements

À ces jets, ceci prend la place de ce que dit la table des *Événements d'entreprise*. (ADE3 06 l.48, ADE3 09 l.83, ADE3 09 l.87)

**Publicité scandaleuse.** Une publicité scandalise les lecteurs. **La retirer :** les publicités rapportent la moitié jusqu'à la prochaine aventure. **La garder :** c'est tout le reste qui rapporte la moitié. Les deux choix peuvent avoir des suites pendant la prochaine aventure. (ADE3 19 l.29) <!-- jet: 55-57 -->

**Un livre à succès.** Un livre s'arrache. Dépenser une Activité avant la prochaine aventure pour le réimprimer double les *Revenus* de l'intermède d'après. (ADE3 19 l.33) <!-- jet: 58-60 -->

### Preuves

Exemples, Carrières suggérées et Créanciers : ADE3 19 l.5-13 (indicatifs, ADE3 06 l.30-32).

> « **Start-Up Costs**: 10 gold crowns (minimum 1 gold crown) » — ADE3 19 l.9

> « **Interest Payments:** 10 silver shillings per downtime period. » — ADE3 19 l.11

> « **Sources of Income:** Mass-printing of popular items (*Trade (Printer)*, Brass 4); limited editions, hand produced or printed-to-order (*Trade (Printer)*, Brass 5); paid advertisements or advertorials (*Haggle*, Brass 4). » — ADE3 19 l.15

Possessions : presse et fournitures, bureau, petite bibliothèque de référence (ADE3 19 l.17).

**Règles spéciales** (ADE3 19 l.19) :

> « The first time a Character undertakes the *Income* Endeavour at a Publishing House, they gain the *Read/Write* Talent (**WFRP** page 142) for free. If a Character already has the *Read/Write* Talent, they gain the *Speedreader* Talent instead (**WFRP** page 145). In addition, Characters who have invested at least 1 silver shilling into a Publishing House (as Start-Up Costs, Expansion Costs, Debt Repayments or Interest Payments) gain +20 to all Tests made as part of the *Research Lore* Endeavour (**WFRP** page 201). » — ADE3 19 l.19

Entrée de l'Atlas 4e qui correspond à *Research Lore* (**WFRP** page 201) : [Recherche de Savoir (Lettrés)](activites.md#recherche-de-savoir-lettrés), au folio 201 : « Cette Activité vous permet d'étendre vos connaissances sur un sujet spécifique » (LDB 23 l.224).

**Expansions :**

- 1re (ADE3 19 l.21) : trois clercs, qui font des recherches ou fournissent une Assistance (**WFRP** page 155) ; une Source au choix à Silver 2, toutes les autres à Silver 1 ; un Riding Horse avec Saddle et Tack. « The Expansion Cost is 50 gold crowns (minimum 5 gold crowns), and the new Interest Payments are 2 gold crowns and 10 silver shillings. » (ADE3 19 l.21)
- 2e (ADE3 19 l.23) : réseau d'informateurs ; Source des enquêtes commandées (*Perception* ou *Research*, Silver 4) ; un Draught Horse et un Wagon. « The Expansion Cost is 100 gold crowns (minimum 10 gold crowns), and Interest Payments are 5 gold crowns. » (ADE3 19 l.23)
- 3e (ADE3 19 l.25) : une douzaine d'écrivains ; Source des auteurs célèbres (*Art (Writing)*, Gold 2), utilisable une phase sur deux ; une Source au choix à Silver 5. « The Expansion Cost is 100 gold crowns (minimum 10 gold crowns). The new Interest Payments remain at 5 gold crowns. » (ADE3 19 l.25)

> « This provides its own Source of Income (*Art (Writing)*, Gold 2), but can only be chosen in alternating phases of Endeavours — if you derive *Income* from this Source after an adventure, you cannot use it in the round of Endeavours following the next adventure. » — ADE3 19 l.25

**Événements alternatifs** (verbatim) :

> « An advertisement you print from a controversial figure, or one selling a dubious product or service, draws the ire of your regular readers. You can choose to pull the ad, halving any Income you gain from paid advertisements until the start of the next adventure, or let it run, and halve any *Income* gained from all Sources of *Income* besides advertisements. Whichever you choose, this may have consequences in the next adventure. » — ADE3 19 l.29 (55–57, titre ADE3 19 l.27)

> « One of your releases is unexpectedly popular, quickly selling out. Before the next adventure, you may spend an Endeavour fast-tracking the second printing of the text. If you do, you double the earnings from *Income* Endeavours in the round of Endeavours following the next adventure. » — ADE3 19 l.33 (58–60, titre ADE3 19 l.31)

Accroches et exemple à vendre (presse de Sindri Frynd) : ADE3 19 l.35-39, narratifs.

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisestype-maison-d-edition-publishing-house)

---

## Créancier d'exemple : Grafina Griselda

**Source :** ADE3 20 l.3-33

Créancier détaillé (ADE3 20 l.5-7), avec sa propre lecture des trois paliers de paiements manqués (règle générale : ADE3 07 l.27-29) :

> « Grafina Griselda will not make much of a fuss at all the first time a payment is missed, so long as the Characters present a reasonable-sounding explanation. » — ADE3 20 l.11 (*A Conversation*, titre ADE3 20 l.9)

> « Grafina Griselda will insist that the missed payment is no problem, but privately she will blacklist the Characters to all of her high-society friends. » — ADE3 20 l.15 (*A Warning*, titre ADE3 20 l.13)

> « Frustrated by his sister's spendthrift ways, Grafina Griselda's brother bribes a state troop regiment to press-gang the Characters into an expedition to intercept a growing Waaagh! in the World's Edge Mountains. » — ADE3 20 l.19 (*An Example*, titre ADE3 20 l.17)

Les Créanciers suggérés du Service de messagerie portent un nom et une épithète voisins, « Lady Griselda, society gossip addict » (ADE3 10 l.13) ; le livre ne dit pas qu'il s'agit de la même personne.

**Profil** — « GRAFINA GRISELDA — HUMAN MAGNATE GOLD 5 » (ADE3 20 l.21). Table recopiée verbatim (ADE3 20 l.23-25) :

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 4 | 41 | 28 | 28 | 26 | 53 | 30 | 51 | 60 | 55 | 57 | 11 |

> « **Traits:** Weapon (Dagger) +4 » — ADE3 20 l.27

> « **Skills:** Animal Care 63, Bribery 77, Charm 82, Consume Alcohol 41, Cool 60, Evaluate 65, Gamble 80, Gossip 82, Haggle 62, Intimidate 43, Intuition 73, Language (Bretonnian 63, Classical 70), Leadership 77, Lore (Heraldry 80, Politics 80, Reikland 63), Melee (Fencing) 46, Play (Lute) 56, Ride (Horse) 45 » — ADE3 20 l.29

> « **Talents:** Attractive, Carouser, Coolheaded, Doomed, Etiquette (Nobles), Luck, Noble Blood, Read/Write, Savvy, Suave » — ADE3 20 l.31

> « **Trappings:** Courtly Garb, Dagger, Hand Mirror, Jewellery worth 200 GC, Pouch containing Writing Kit and 10 sheets of Parchment and 200 GC, Townhouses in Altdorf and Auerswald, Riding Horse with Saddle and Harness » — ADE3 20 l.33

Le livre ne précise pas les conditions de prêt propres à ce Créancier (montant, type d'Entreprise financée) au-delà de son intérêt pour « financing worthy enterprises » (ADE3 20 l.7).

**Implémente :** [État calculé](../implemente.generated.md#4eentreprisescreancier-d-exemple-grafina-griselda)
