# Inventaire #5481 — les Entreprises d'ADE3 (lot L6 du lieu unique)

Ticket: #5481
Spec qui en découle : `docs/plans/2026-12-09-entreprises-ade3.md`.

Carte factuelle, lecture seule. Aucune décision d'archi : les rubriques « proposition » (§ 3.3) sont des pièces
pour l'orchestrateur, pas des arbitrages.

## 0. Cadrage et état mesuré

- Base lue : `origin/main` = `62da87744c` (PR #6493). Les chemins `fichier:ligne` du § 2 sont ceux de `origin/main`
  sauf mention « 5480 » (= `chantier/5480` local `ee2092af99`, **5 commits en avance sur `origin/chantier/5480`**,
  non fusionné ; #5480 ouvert). Diff 5480 : `git diff origin/main...chantier/5480 --stat` = 111 fichiers, +3385 −528.
- Bloqueurs du corps de #5481 : #5479, #5477, #5473, #5490 sont tous `closed` (sonde `gh api repos/MyEdO/game/issues/N --jq .state`).
- Comment #5481 du 2026-12-06 : naissent avec #5481 « `batir` et l'offre qui bâtit, les Conditions `etablissements`
  et `niveau`, `apporte.offres`, `developper.sens: -1` et la cible faction (ADE3 09 l.11, l.79) ». Mesure : sur
  `origin/main`, `batir` (effets.ts:293), `developper` (effets.ts:287) et la Condition `etablissements`
  (mecanique.ts:2025) existent déjà (portés par #5480 / #5479) ; **absents** : Condition `niveau`, `apporte.offres`,
  `developper.sens`, cible faction (preuves § 2.2).
- Comment #5481 du 2026-12-06 (courrier #5490) : `terreTenue` et `etendue` n'existent pas ; confirmé (§ 2.9).
- Docs moteur consultés avant toute conclusion d'absence (générés localement à l'état de `chantier/5480`, donc
  ils listent `dirigeant` et `faveurDue`, qui ne sont pas sur `origin/main`) :
  `docs/vocabulaire-mecanique.md` l.83 (Compétences/Talents/Carrières : `revenusDIntermede`, `skillMod`…), l.89
  (« Factions : tenue d'un lieu » = `changerDeTenant`, `presenceDeFaction`, `poserAttitude`, `changerDeFaction`),
  l.92 (Intermède : `revenusInterdits`, `depotsDIntermede`, `activitesDIntermede`, `failliteBancaire`,
  `faveurAcquise`, `faveurAcquittee`, `coutDActivite`, `activiteOfferte`…), l.397-408 (Conditions : `tenant`,
  `dirigeant`*, `presente`, `attitude`, `position`, `etablissements`, `croissance`, `faveurDue`*, `interlude`… —
  aucune Condition `niveau`) ;
  `docs/index-moteur.md` l.86 et l.1303-1310 (`etablissementsBatis`, `apportAtteint`, `structuresVacantes`,
  `enFonction`), l.120-122 (factions, Faveurs) ; `docs/primitives.md` l.100 (faction d'un combattant). Aucun de ces
  trois docs ne mentionne Entreprise, dette, créancier, `fonder`, `suspendu`, `etendue`, `terreTenue`.
  (* = 5480 seulement.)
- Dette RAW déclarée : `src/data/raw.manifest.json:197-201` `4e/entreprises` ticket #5064, sans `bloque` ;
  `docs/raw/implemente.generated.md:1310-1440` : « sans code : `ADE3 5` (l.5-11), `ADE3 6` (l.5-24) »…
  `git grep -n -E "ADE3" origin/main -- src ':!src/data/raw.manifest.json'` ne trouve que des `note` de source de
  `careerLevels.json` (ADE3 33, 46, 63…) et `src/engine/traits/parity.test.ts:134` : aucun code d'Entreprise.
- Livre : `src/data/books.json:81-84` (`id: archives-de-l-empire-3`, `abbr: ADE3`).

---

## 1. Le RAW, mécanique par mécanique

Source relue : `Source/Archives of the Empire - Volume III/05` à `20` (lignes = lignes du fichier, `cat -n`).
Atlas : `docs/raw/4e/entreprises.md` (relu, cohérent avec la Source sur les mécaniques ci-dessous ; non audité en
entier, voir § 4). Convention : **[chiffré]** = valeur ou règle explicite ; **[MJ]** = le livre renvoie au MJ,
laisse « may », ou se tait sur un point nécessaire (règle 7 d'AGENTS.md : à arbitrer, donnée taguée `maison`) ;
**[scénario]** = valeur d'adaptation de campagne (credo : couche scénario).

### 1.1 Fonder une Entreprise (ADE3 05, 06)

| Mécanique | Verbatim VO | Réf | Statut |
|---|---|---|---|
| Choisir un des dix gabarits | « Characters interested in owning an Enterprise begin by choosing one of the ten Enterprise templates listed in this supplement as the basis of their company. » | ADE3 06 l.5 | [chiffré] liste fermée l.9-18 |
| Gabarit adaptable | « Players are encouraged to invent their own money-making schemes, and adapt them to the template that suits best! » | ADE3 06 l.7 | [MJ] (adaptation libre) |
| Trois voies d'acquisition | « Characters may choose to start with an Enterprise in the Step 5: Trappings stage of character creation after calculating starting wealth (**WFRP** page 37), spend an Endeavour to acquire one during a period of downtime (**WFRP** page 195), or even have an opportunity to create or take over an Enterprise during an adventure, if the circumstances are appropriate. » | ADE3 06 l.20 | création et Activité : [chiffré] (1 Activité) ; « during an adventure, if the circumstances are appropriate » : [MJ] |
| Pas de restriction de Carrière | « there is no limitation on which Careers can select specific templates » | ADE3 06 l.22 | [chiffré] |
| Associés | « If multiple Characters choose Enterprises, they may either set up their own separate Enterprises, or partner up with another Character to share an Enterprise. » | ADE3 06 l.22 | [chiffré] ; la **part de chacun** (répartition de l'apport, des intérêts, du produit) n'est dite nulle part : silence [MJ] |
| Une Entreprise par personnage | « No Character can manage more than one Enterprise at once — such a demand on their time would necessitate abandoning their adventuring life entirely! » | ADE3 06 l.22 | [chiffré] ; « manage » : le livre ne dit pas si un simple investisseur compte (voir 1.10) |
| Coût de fondation | « In order to acquire an Enterprise, Characters must pay its Start-Up Costs, which are listed in the Enterprise template. » | ADE3 06 l.24 | [chiffré] par gabarit (§ 1.6) |
| Paiement collectif et créancier | « If a Character, or group of Characters paying collectively, cannot afford the full Start-Up Costs for an Enterprise […] they may approach a Creditor to loan them the rest of the capital they need. » | ADE3 06 l.24 | [chiffré] |
| Apport minimal 10 % | « At a minimum, Character must pay 10% of an Enterprise's Start-Up Costs when they first acquire it, or they are unable to attract Creditors and cannot afford to set up the business. » | ADE3 06 l.24 | [chiffré] ; chaque gabarit donne aussi le minimum en valeur (« minimum 1 gold crown »…) ; exception Gang : minimum 0 (12 l.9, l.19) |
| Format d'une fiche | « Start-Up Costs: How much money Characters must pay to set up the Enterprise. In the event Characters cannot afford this cost themselves, and must depend on Creditors for funding, the minimum 10% Characters must pay to attract Creditors is also included. » | ADE3 06 l.34 | [chiffré] |
| Douze champs d'une fiche | Examples, Suggested Careers, Start-Up Costs, Interest Payments, Creditors, Sources of Income, Trappings, Special Rules, Expansion, Alternate Events, Adventure Hooks, For Sale | ADE3 06 l.30-52 | structure du gabarit |
| « For Sale » | « A fully worked example of an Enterprise fitting the template, available for Characters to buy if they pay the usual Start-Up Costs. » | ADE3 06 l.52 | [chiffré] : un exemple à vendre par gabarit (10 l.41, 11 l.37, 12 l.45, 13 l.37, 14 l.45, 15 l.35, 16 l.39, 17 l.43, 18 l.37, 19 l.39) ; leur coût = celui du gabarit |

### 1.2 Sources de revenu (ADE3 06 l.40 et chaque gabarit)

> « **Sources of Income:** Possible ways for the business to make its money. For each Source of Income, a suggested Earning Skill is provided for Characters using the Enterprise during an adventure (WFRP pages 51–52), but other Skills may be accepted at the GM's discretion. Each of these income sources also lists a Status, which Characters may temporarily substitute for their own when working out how much money they make whilst Earning or using the Income Endeavour. Note that a Source of Income can only be used if the Enterprise has the corresponding Trappings. » — ADE3 06 l.40

- Une Source = (Compétence de gain suggérée, Statut `Brass n | Silver n | Gold n`) : [chiffré]. « other Skills may be
  accepted at the GM's discretion » : [MJ].
- Le Statut de la Source remplace temporairement celui du personnage pour **Earning** et pour l'Endeavour *Income* :
  [chiffré].
- Une Source n'est utilisable que si l'Entreprise a les Trappings correspondants : [chiffré] (condition sur les
  biens de l'Entreprise).
- Trappings perdus : « Enterprises that regularly lose Trappings to their owners' shenanigans may reduce the Status of
  their income sources, at the GM's discretion. » (06 l.42) : [MJ].
- Statut « effectif » relevé par les Expansions (« increase its effective Status to Silver 2 »…) et par l'événement
  *Rolling Profits* (+1 numérique, permanent) : [chiffré].
- Plusieurs personnages : « Enterprises can be worked on by multiple Characters at once » (05 l.11) ; limites
  d'usage simultané : Courier « only one Character may Earn or collect *Income* using that method of transport during a
  week » sauf véhicules multiples (10 l.17) ; Performance Troupe/Publishing House : Source de célébrité « only be
  chosen in alternating phases of Endeavours » (18 l.27, 19 l.25) : [chiffré].
- Sources par gabarit (l. = ligne de la liste) : voir § 1.6.

### 1.3 Dette, créancier, intérêts, impayés (ADE3 07)

| Mécanique | Verbatim VO | Réf | Statut |
|---|---|---|---|
| Rôle du créancier | « Creditors are NPCs who help Characters to pay Enterprise Start-Up Costs they might otherwise not afford. […] for as long as the Characters remain in Debt, their Creditors continue to collect income in the form of Interest Payments. » | ADE3 07 l.5 | [chiffré] |
| Le MJ fournit le créancier | « GMs should provide a name, profession, and general demeanour for that NPC […] Suggested Creditors are included with each Enterprise template, and Players may also have their own ideas. » | ADE3 07 l.7 | [MJ] (nom, métier, caractère) ; suggestions : 4 par gabarit, `Creditors:` |
| Mœurs du créancier | « As a rule, Creditors are avaricious, unsympathetic, and remorseless […] set up arrangements with other Creditors who are empowered to collect outstanding Debts in the event of their demise. » | ADE3 07 l.9 | [MJ] (couleur) ; implique que la dette survit au créancier |
| Définition de la Dette | « When Characters ask Creditors to cover Start-Up Costs, they should make a note of all remaining costs not paid by the Characters themselves. This is how much money the Enterprise now owes the Creditor as Debt. » | ADE3 07 l.13 | [chiffré] : Dette = Coût − apport |
| Rembourser | « As an Endeavour (**WFRP** page 195), Characters may seek out their Creditor to pay off some, or all, of their Enterprise's outstanding Debt. There is no time limit for repaying Debt, but whilst an Enterprise remains in Debt, it cannot Expand, though Characters must continue to make Interest Payments. » | ADE3 07 l.15 | [chiffré] : 1 Endeavour, partiel ou total, aucune échéance, Expansion bloquée tant que Dette > 0 |
| Quand payer l'intérêt | « Whenever Characters have a period of downtime between adventures, they must pay their Creditor the amount listed in the Enterprise template's Interest Payments section. This occurs after Events and Endeavours, but before the Characters lose any outstanding cash. » | ADE3 07 l.19 | [chiffré] : après Événements et Endeavours, **avant** la perte du liquide restant |
| L'intérêt n'amortit pas | « Interest Payments do not reduce the Debt owed to a Creditor. Unlike repaying Debt, Interest Payments do not cost an Endeavour » | ADE3 07 l.19 | [chiffré] |
| Pas de dette, pas d'intérêt | « If the Enterprise is no longer in Debt, these payments are not required. » | ADE3 06 l.36 | [chiffré] |
| Qui paie | « How much money the Characters invested in an Enterprise must pay between each adventure, in order to satisfy their Creditors. » | ADE3 06 l.36 | [chiffré] : « the Characters invested » (le partage entre associés est silencieux) |
| Intérêt manqué | « If Characters are unable to afford an Interest Payment in full, or choose not to pay it, they draw the immediate displeasure of their Creditor. This escalates in severity, depending on how many Interest Payments have been missed. » | ADE3 07 l.23 | [chiffré] : manqué = non payé en entier ou refusé ; paiement partiel non traité (silence) |
| 1er impayé : *A Conversation* | « The first time a Character misses an Interest Payment, it warrants **A Conversation**. […] If the Character is sufficiently penitent, the Creditor may agree to let them off this once — but the next Interest Payment must be triple its normal value, in apology. Alternatively, the Creditor may decide that the Character owes them a Minor Favour. » | ADE3 07 l.27 | « sufficiently penitent » et le choix « alternatively » : [MJ] ; ×3 : [chiffré] ; Faveur Mineure : [chiffré] |
| 2e impayé : *A Warning* | « The second time a Character misses an Interest Payment, the Creditor sends **A Warning**. Depending on the Creditor's sphere of influence, they may send debt collectors to take the Character or Enterprise's most valuable Trappings, lean on local politicians to obstruct adventuring activities, or hire a squad of brutes to break the Character's legs. This could occur immediately, or during the next adventure. Alternatively, the Creditor may decide that the Character owes them a Major Favour. » | ADE3 07 l.28 | choix de la mesure : [MJ] ; saisie des Trappings les plus précieux (valeur) et Faveur Majeure : [chiffré] |
| 3e impayé : *An Example* | « The third time a Character misses an Interest Payment, or if a Character indicates they have no intention of repaying a Creditor ever again, the Creditor makes **An Example** of them […] In any event, the Enterprise is invariably seized by the Creditor, or simply burned to the ground. Alternatively, the Creditor may decide that the Character owes them a Significant Favour. » | ADE3 07 l.29 | perte de l'Entreprise : [chiffré] ; sort du personnage (prison, fugitif, exécution) : [MJ] ; Faveur Importante : [chiffré] |
| Renvoi aux Faveurs | « Rules for Favours can be found on **WFRP** page 198. » | ADE3 07 l.25 | niveaux Minor / Major / Significant = Mineure / Majeure / Importante (LDB 23 l.145-151) |
| Compteur d'impayés | « The first time… the second time… the third time » (compte cumulé, jamais remis à zéro par le texte) | ADE3 07 l.27-29 | silence : le compteur n'est jamais dit remis à 0 par un paiement ou un remboursement |

### 1.4 L'Expansion et ses quatre niveaux (ADE3 08, et « Expansion » de chaque gabarit)

| Mécanique | Verbatim VO | Réf | Statut |
|---|---|---|---|
| Condition d'accès | « If a Character is fortunate enough to pay off their Creditors, they may start to consider expanding their Enterprise. » ; « Characters may not Expand an Enterprise until they have paid off all their outstanding Debt. » | ADE3 08 l.5 ; l.9 | [chiffré] : Dette = 0 (exception : *Merger Opportunity*, 09 l.103) |
| Coût en Activités | « Expansion also costs an Endeavour for the Character taking the lead in Expanding the Enterprise. » | ADE3 08 l.5 | [chiffré] : 1 Activité du meneur (l'issue demande de trancher si Expand est une Activité à Test ou sans Test : silence) |
| Quatre niveaux | « Each Enterprise template has four levels. The Expansion section lists the Cost of Expanding to the next level, and the advantages it provides. » ; fiche : « **Expansion:** Three additional levels of development the Enterprise can progress through, one step at a time. » | ADE3 08 l.7 ; 06 l.46 | [chiffré] : niveau 1 = fondation, niveaux 2-4 = les trois Expansions, un à la fois |
| Financer l'Expansion | « As with Start-Up Costs, Characters may approach a Creditor to help pay for Expansion, but must provide at least 10% of the cost themselves. » | ADE3 08 l.7 | [chiffré] |
| Intérêt de la nouvelle dette | « The Interest Payments for this new Debt will invariably increase, as detailed in the template, but otherwise the rules for Repaying Debt and managing Interest Payments remain the same. » | ADE3 08 l.9 | [chiffré] : l'intérêt **remplace** l'ancien taux (« the new Interest Payments are… ») |
| Ce que la fiche donne par niveau | « Each level lists the cost to expand (including the minimum 10% cost if depending on Creditors), the new cost of Interest Payments, adjustments to the Enterprise's Status for purposes of Earning or gaining Income, and any additional Trappings or Special Rules acquired. » | ADE3 06 l.46 | [chiffré] : (coût, minimum, intérêt, Statut des Sources, Trappings, règles spéciales) |
| Expansion ajoutée à la dette | « Expansion Costs paid by a Creditor are added to the Enterprise's current Debt. Until all Debt is repaid, Interest Payments are made at the new Expanded rate. » | ADE3 09 l.103 | [chiffré] |

Niveaux, coûts, intérêts et apports par gabarit : § 1.6. Silence : à quel créancier on emprunte pour une Expansion
(le même qu'à la fondation ? un autre ?) ; seul 09 l.63 (*New Creditor*) parle du changement de créancier.

### 1.5 La table d'événements et *Looming Bankruptcy* (ADE3 09)

Tirage : « Characters roll on the Events Table (**WFRP** page 193) between adventures, before they select their
Endeavours. If a Character has invested in an Enterprise, they may choose to instead roll on the Enterprise Events
Table […] If more than one Character is invested in the same Enterprise, only one Character can make this
substitute — a single Enterprise cannot be affected by more than one Event in the same downtime phase. » — ADE3 09 l.5
[chiffré] : le **choix** de substituer est celui du joueur ; une substitution par Entreprise et par intermède.
Les rangées 55-57 et 58-60 sont à remplacer par les « Alternate Event 1 / 2 » du gabarit (06 l.48 : « normally be
substituted for results 55–57 and 58–60 », 09 l.83, l.87). d100 : 33 rangées contiguës 01-100.

Statut de chaque rangée (ligne de la rangée = ligne du texte ; verbatim complet dans la Source, résumé ici sauf les
rangées structurantes) :

| d100 | Événement | Réf | Effet | Statut |
|---|---|---|---|---|
| 01–02 | Looming Bankruptcy | 09 l.11 | « If the Enterprise has Expanded, it loses all advantages from its most recent Expansion, but retains the increased Debt and Interest Payments. Only repaying all Debt can restore the lost Expansion benefits. If the Enterprise has not Expanded, the business must close, lay off all staff, and sell its Trappings to cover costs. All outstanding Debts remain. At the GM's discretion, the Characters may attempt one last desperate scheme to save their Enterprise, as the subject of the next adventure. » | niveau suspendu (apport retiré, niveau, dette et intérêt conservés) ; levée = Dette 0 ; sans Expansion : fermeture, Trappings vendus, **Dette qui survit à l'Entreprise** : [chiffré] ; « one last desperate scheme » : [MJ] ; produit de la vente des Trappings : silence |
| 03–05 | Recession | 09 l.15 | « No Character can use the Enterprise for Earning or Income Endeavours until the end of the next adventure. » | [chiffré] (Entreprise inutilisable jusqu'à la fin de la prochaine aventure) |
| 06–08 | Shoplifter Strikes | 09 l.19 | « whatever is most valuable and portable, is stolen. The Character may attempt to reclaim it in the next adventure » | choix du Trapping : [chiffré] par valeur/portabilité (« portable » non chiffré : [MJ]) |
| 09–10 | Interest Inflation | 09 l.23 | « The Enterprise's Interest Payments are now doubled, until all outstanding Debt is paid off. » | [chiffré] |
| 11–13 | Trapping Degrades | 09 l.27 | Flaw / Trained Skill perdue / Condition ; « The GM should determine the exact mechanical effects. » | [MJ] |
| 14–16 | New Competition | 09 l.31 | « the Character must undertake at least one Income Endeavour with the Enterprise during this batch of Endeavours, but receives only 50% of the usual income. The rival business remains an ongoing threat » | [chiffré] ; rival durable : [MJ] |
| 17–20 | Forced to Diversify | 09 l.35 | « The GM chooses ones of the Enterprise's Sources of Income (whichever is most commonly used). The Source of Income is not available […] during this coming set of Endeavours » | choix de la Source : [MJ] (« most commonly used » dérivable d'un compteur d'usage, non fourni) |
| 21–23 | The Dreaded Auditors | 09 l.39 | « The Character must spend an Endeavour assisting the investigation, or pay 10% of the Enterprise's most recent Start-Up Costs or Expansion Costs (whichever is higher) in non-compliance fees. » | [chiffré] ; non applicable au Gang (12 l.53) |
| 24–26 | Gimme a Discount | 09 l.43 | refus : médisance ; acquiescement : « the Enterprise's Income Statuses may reduce » | [MJ] |
| 27–30 | I Need a Holiday | 09 l.47 | « They cannot choose the Income Endeavour in the next round of Endeavours. Other Characters invested […] can use it as normal. » | [chiffré] ; non applicable au Gang (12 l.53) |
| 31–33 | Conservative Investments | 09 l.51 | « No Characters may acquire a Creditor to help Expand an Enterprise during the next round of Endeavours. » | [chiffré] |
| 34–36 | The Grind | 09 l.55 | « They must choose an Income Endeavour before the next adventure, if possible, but otherwise no special effects apply. » | [chiffré] |
| 37–39 | I Quit! | 09 l.59 | PNJ de personnel part, remplacé avant la prochaine aventure | narratif [MJ] |
| 40–41 | New Creditor | 09 l.63 | « The Enterprise's Creditor sells the Character's Debt onto someone else. » | changement de créancier : [chiffré] ; qui : [MJ] |
| 42–44 | Closed for Refurbishment | 09 l.67 | « It cannot be used to collect Income in the next batch of Endeavours, but afterwards the accommodation enjoys a practical and cosmetic uplift, which may provide Skill Test bonuses at the GM's discretion. » | fermeture : [chiffré] ; bonus : [MJ] |
| 45–48 | Creditor Visits | 09 l.71 | « Before the next adventure starts, the Character may repay Debt (see page 8) without using an Endeavour. » | [chiffré] |
| 49–51 | New Hire | 09 l.75 | PNJ recruté, peu qualifié | narratif [MJ] |
| 52–54 | Breakup Opportunity | 09 l.79 | « If the Enterprise has Expanded, the Character may accept the offer to lose all Trappings and other benefits from their most recent Expansion, but also pay off all outstanding Debt. Characters invested in the Enterprise may choose to Expand the Enterprise again at a later date » | descente d'un niveau + Dette effacée : [chiffré] (= `developper sens:-1` + dette 0) ; sans Expansion : silence |
| 55–57 | Alternate Event 1 | 09 l.83 | renvoi au gabarit | § 1.6 |
| 58–60 | Alternate Event 2 | 09 l.87 | renvoi au gabarit | § 1.6 |
| 61–63 | Business as Usual | 09 l.91 | aucun effet | — |
| 64–66 | Co-Ownership | 09 l.95 | « the co-owner pays off half of the Enterprise's outstanding Debt, but insists on some 'interesting' ideas for developing the Enterprise which the Character is now obliged to accommodate. » | moitié de la Dette : [chiffré] ; « interesting ideas » : [MJ] ; nouvel associé |
| 67–69 | Upgraded Trapping | 09 l.99 | Quality / Trained Skill / Skill ; « The GM should determine the exact mechanical effects. » | [MJ] |
| 70–72 | Merger Opportunity | 09 l.103 | « The Character and their co-investors may choose to immediately Expand their Enterprise. Expansion Costs must be paid as normal, but Expansion does not cost an Endeavour, and may be undertaken even if the Enterprise is still in Debt. » | [chiffré] ; non applicable au Gang (12 l.53) |
| 73–75 | Desperate Customer | 09 l.107 | « the numerical value of the Income Source's effective Status is increased by 1 » jusqu'au début de la prochaine aventure | [chiffré] |
| 76–78 | In the Black | 09 l.111 | aucun effet | — |
| 79–81 | Temporary Expansion | 09 l.115 | « Until the end of the next adventure, the Enterprise enjoys all the benefits of having Expanded to the next level. […] Interest Payments remain unchanged. » | [chiffré] (niveau temporaire +1, sans coût) |
| 82–85 | Taking Care of Itself | 09 l.119 | une Endeavour *Income* immédiate, « does not count towards the Character's maximum number of Endeavours » | [chiffré] |
| 86–88 | Innovation | 09 l.123 | « Players and GMs should work out together what the new Source of Income is […] Generally, the effective Status should be equal to the second-highest existing Source of Income, whilst the Earning Skill should be different » | [MJ] (nouvelle Source) ; ligne directrice chiffrée « generally » |
| 89–91 | Rolling Profits | 09 l.127 | « increase the numeric value of its effective Status by 1, on an ongoing basis » | [chiffré] |
| 92–94 | New Trapping | 09 l.131 | Trapping « with a value equal to or less than the Enterprise's Start-Up Costs or most recent Expansion Costs (whichever is higher) » | [chiffré] |
| 95–97 | Unexpected Generosity | 09 l.135 | « The Enterprise does not have to make an Interest Payment during this period of downtime. » | [chiffré] |
| 98–100 | Offer to Buy-Out | 09 l.139 | « they lose any benefits provided by the Enterprise, pay off all outstanding Debt, and gain wealth between them equal to double the Enterprise's Start-Up Costs or double the most recent Expansion Costs (whichever is greater) » | [chiffré] ; « pay off » avant ou après le gain (net ou brut) : silence ; non applicable au Gang (12 l.53) |

Gang : 12 l.53 « When determining Events for a criminal enterprise the following events do not take place: A Visit
from the Auditors, I Need a Holiday, Merger Opportunity, and Offer to Buy Out. » (21-23, 27-30, 70-72, 98-100) ;
12 l.55 « Instead, such events trigger the onset of a conflict with a rival criminal enterprise. » ; l.57-59 deux
manières d'y jouer, la seconde « if the GM has the time and is willing » : [MJ] (guerre de territoire non chiffrée).

### 1.6 Les dix gabarits (ADE3 10 à 19)

Chaque gabarit : Start-Up Costs (minimum 10 %), Interest Payments de départ, Sources de revenu au niveau 1,
trois Expansions (= niveaux 2, 3, 4). Les coûts d'Expansion sont donnés par le livre en `gold crowns` (GC),
`silver shillings` (s), `brass pennies` (d) ; 1 GC = 20 s = 240 d (LDB, non relu ici).

**Coûts et intérêts (verbatim des phrases chiffrées) :**

| Gabarit (chap.) | Niveau 1 : fondation / intérêt | Niveau 2 (1re Expansion) | Niveau 3 (2e) | Niveau 4 (3e) |
|---|---|---|---|---|
| Courier Service (10) | « 10 gold crowns (minimum 1 gold crown) » (l.9) ; « 10 silver shillings per downtime period » (l.11) | « 100 gold crowns (minimum 10 gold crowns), and the new Interest Payments are 5 gold crowns » (l.23) | « 100 gold crowns (minimum 10 gold crowns). Interest Payments remain at 5 gold crowns » (l.25) | « 300 gold crowns (minimum 30 gold crowns), and the new Interest Payments are 15 gold crowns » (l.27) |
| Crafting Workshop (11) | « 15 gold crowns (minimum 1 gold crown and 10 shillings) » (l.9) ; « 15 silver shillings » (l.11) | « 5 gold crowns (minimum 10 silver shillings). Interest Payments remain at 15 silver shillings » (l.21) | « 100 gold crowns (minimum 10 gold crowns), and the new Interest Payments are 5 gold crowns » (l.23) | « 200 gold crowns (minimum 20 gold crowns), and the new Interest Payments are 10 gold crowns » (l.25) |
| Criminal Gang (12) | « 5 gold crowns (minimum 0 — see Special Rules below) » (l.9) ; « 10 silver shillings » (l.11) | « 10 gold crown (minimum 1 gold crown), and the new Interest Payments are 2 gold crowns » (l.23) | « 100 gold crowns (minimum 10 gold crowns), and the new Interest Payments are 20 gold crowns » (l.27) | « 400 gold crowns (minimum 40 gold crowns), and the new Interest Payments are 80 gold crowns » (l.31) |
| Holy Temple (13) | « 5 gold crowns (minimum 10 silver shillings) » (l.9) ; « 6 brass pennies » (l.11) | « 10 gold crowns (minimum 1 gold crown), and the new Interest Payments are 10 silver shillings » (l.21) | « 100 gold crowns (minimum 10 gold crowns), and the new Interest Payments are 5 gold crowns » (l.25) | « 400 gold crowns (minimum 40 gold crowns), and the new Interest Payments are 20 gold crowns » (l.27) |
| Knightly Order (14) | « 50 gold crowns (minimum 5 gold crowns) » (l.9) ; « 2 gold crowns and 10 shillings » (l.11) | « 100 gold crowns (minimum 10 gold crowns), and the new Interest Payments are 5 gold crowns » (l.25) | « 300 gold crowns (minimum 30 gold crowns), and Interest Payments are increased to 15 gold crowns » (l.27) | « 400 gold crowns (minimum 40 gold crowns), and the new Interest Payments are 20 gold crowns » (l.29) |
| Tavern (15) | « 5 gold crowns (minimum 10 silver shilling) » (l.9) ; « 5 silver shillings » (l.11) | « 50 gold crowns (minimum 5 gold crowns), and the new Interest Payments are increased to 2 gold crowns and 10 silver shillings » (l.21) | « 100 gold crowns (minimum 10 gold crowns), and the new Interest Payments are 5 gold crowns » (l.23) | « 200 gold crowns (minimum 20 gold crowns), and the new Interest Payments are 10 gold crowns » (l.25) |
| Market Parlour (16) | « 5 gold crowns (minimum 10 silver shillings) » (l.9) ; « 5 silver shillings » (l.11) | « 50 gold crowns (minimum 5 gold crowns), and the new Interest Payments are 2 gold crowns and 10 shillings » (l.23) | « 100 gold crowns (minimum 10 gold crowns), and the new Interest Payments are 5 gold crowns » (l.25) | « 200 gold crowns (minimum 20 gold crowns), and the new Interest Payments are 10 gold crowns » (l.27) |
| Noble Estate (17) | « 5 gold crowns (minimum 10 silver shillings) » (l.9) ; « 5 silver shillings » (l.11) | « 50 gold crowns (minimum 5 gold crowns), and the new Interest Payments are 2 gold crowns and 10 shillings » (l.23) | « 300 gold crowns (minimum 30 gold crowns), and the new Interest Payments are 3 gold crowns » (l.27) | « 500 gold crowns (minimum 50 gold crowns), and the new Interest Payments are 25 gold crowns » (l.29) |
| Performance Troupe (18) | « 5 gold crowns (minimum 10 silver shillings) » (l.9) ; « 5 silver shillings » (l.11) | « 50 gold crowns (minimum 5 gold crowns), and the new Interest Payments are 2 gold crowns and 10 silver shillings » (l.23) | « 200 gold crowns (minimum 20 gold crowns), and the new Interest Payments are 10 gold crowns » (l.25) | « 300 gold crowns (minimum 30 gold crowns), and the new Interest Payments are 3 gold crowns » (l.27) |
| Publishing House (19) | « 10 gold crowns (minimum 1 gold crown) » (l.9) ; « 10 silver shillings » (l.11) | « 50 gold crowns (minimum 5 gold crowns), and the new Interest Payments are 2 gold crowns and 10 silver shillings » (l.21) | « 100 gold crowns (minimum 10 gold crowns), and Interest Payments are 5 gold crowns » (l.23) | « 100 gold crowns (minimum 10 gold crowns). The new Interest Payments remain at 5 gold crowns » (l.25) |

Tous les coûts sont [chiffrés]. Anomalies de la Source (relevées, non corrigées) : voir § 1.10.

**Ce que chaque niveau apporte, établissement ou organisation :**

Légende de la classe : « design § 4 » = ce que `docs/plans/2026-12-01-lieu-unique.md:429-430` en dit ; « texte » =
l'indice dans le livre (premises/territory). Le design range « Tavern, Market Parlour… » en *Entreprise bâtie*
(établissement) et `Criminal Gang, Courier Service, Noble Estate` en *Entreprise territoriale* (faction) ; il ne
nomme pas Crafting Workshop, Holy Temple, Knightly Order, Performance Troupe, Publishing House (le « … » de la ligne 429).

1. **Courier Service (ADE3 10)** — design § 4 : territoriale. Texte : dépôt en Trapping (l.19) ET « the territory
   their Enterprise operates in » (l.21) ; la région d'exercice n'est désignée nulle part dans le livre ([scénario]).
   - N1 : Sources pied (*Endurance*, Brass 4), cheval (*Ride (Horse)*, Silver 1), chariot (*Drive*, Silver 2), barque (*Row*, Silver 2), péniche (*Sail*, Silver 3) (l.15) ; Trappings : dépôt, cartes, courrier, **un** véhicule au choix parmi cheval de selle / barque / cheval de trait + vieux chariot *Unreliable* / péniche percée *Unreliable* (l.19) ; règle spéciale voyage (§ 1.9).
   - N2 : « Choose ONE of the following: a Riding Horse for every Character invested in the Enterprise; a Rowboat for every Character invested in the Enterprise; a Draught Horse and Wagon; a Riverboat. You also hire a couple of runners » (l.23).
   - N3 : « Choose a Source of Income to gain an effective Status of Silver 5 », dépôt avec écurie/réparation/mouillage, employés (l.25).
   - N4 : territoire élargi (§ 1.9), « a large, customer-facing storefront […] counting as another Source of Income (*Haggle,* Silver 1) », « an additional Wagon or Riverboat » (l.27).
   - Événements alternatifs : l.31 « The cost to compensate the dissatisfied customer is triple the Enterprise's current Interest Payment (in addition to the Enterprise's usual Creditor payment). Alternatively, the Characters may attempt to recover the package » ; l.35 « any Character using the Courier Service for an *Income* Endeavour gains +50% to money earned » + ennemis pendant l'aventure. Crochets : Alt1 chiffré (×3 de l'intérêt courant) / retrouver le colis [MJ] ; Alt2 chiffré (+50 %), représailles [MJ].
2. **Crafting Workshop (ADE3 11)** — design § 4 : non nommé (bâtie par défaut). Texte : « Tools and a small Workshop » (l.17), Guildhall au N4 (l.25) : établissement.
   - N1 : Sources production de masse (*Trade (Any)*, Brass 5), commande unique (*Art (Any)* ou *Trade (Any)*, Silver 2) (l.15) ; règle spéciale : « Choose an Art or Trade Skill Specialisation […] any Tests of that Skill within the Crafting Workshop gain an additional +20 modifier » + Artisanat sans achat de matières premières (« This benefit does not apply when *Inventing* ») (l.19).
   - N2 (l.21) : apprentis « one for every Character invested », Assistance (+10), livraisons ; « use up twice as many tools ».
   - N3 (l.23) : Assistance +20 ; une Source de plus : espace loué (*Haggle,* Silver 1) | atelier d'un autre Métier | vitrine (production de masse → Silver 2) | outils fins (commande → Silver 4).
   - N4 (l.25) : une autre Source de la liste du N3 ; « a Guildhall » ; Source cotisations (*Leadership*, Gold 1).
   - Alt1 (l.27) : ressource tarie, pas de revenu ; si nouvel approvisionnement trouvé, revenus doublés après l'aventure. Alt2 (l.29) : commande urgente, toutes les Activités en *Income* ; bonus = une *Income* gratuite. Chiffrés, avec une aventure ([MJ]) pour « discover a new source of supply ».
   - **Conflit interne** : « EXAMPLE EXPANSION TABLE » 11 l.39-44 (§ 1.10).
3. **Criminal Gang (ADE3 12)** — design § 4 : territoriale. Texte : « a lair » + « a handful of streets, small village, or a patch of road or river considered to be your turf » (l.17) ; turf double au N2 (l.23), double encore au N3 (l.25), « an entire rural province or major city » au N4 (l.29).
   - N1 : Sources vol (*Stealth (Any)*, Brass 4), trafic d'hors-la-loi (*Stealth (Any)*, Brass 4), extorsion (*Intimidate*, Brass 5), contrebande (*Charm*, Brass 5), assassinat (*Melee (Any)*, Brass 5) (l.15) ; règle spéciale : apport nul permis (« can borrow all of the Start-Up Costs from a Creditor (unfortunately, the Interest Payments are proportionately much higher) ») ; talent *Criminal* gratuit pour qui investit ≥ 1 GC, **une seule fois** (l.19).
   - N2 (l.21-23) : « a dozen or so gang prospects » (Assistance), turf ×2, une Source → Silver 2.
   - N3 (l.25-27) : prospects deviennent membres, turf ×2, une Source → Silver 4, amélioration du repaire au choix (repaire changeant | coffre : *Banking* « to 1 on the 1d100 » | devanture légale (*Haggle*, Silver 1) | armurerie + 2 gardes).
   - N4 (l.29-31) : Talent *Kingpin* gratuit pour **un** personnage, amélioration de repaire de plus, turf = province rurale ou grande ville, sous-chefs, tribut (*Intimidate*, Gold 1).
   - Alt1 (l.35) : empiètement : reculer = pas d'*Income* ce tour ; riposter = *Fatigued* + +20 aux criminels ; Alt2 (l.39) : +50 % puis une seule *Income* et aucune au tour suivant l'aventure ; guerre de territoire (l.47-65) [MJ].
4. **Holy Temple (ADE3 13)** — design § 4 : non nommé. Texte : « Modest-sized place of worship » (l.17), « the Temple's grounds » (l.19), « within the borders of the Temple » (l.25, l.27) : établissement à enceinte.
   - N1 : Sources dons (*Charm*, Brass 3), cérémonies (*Lore (Theology)*, Silver 1), services savants (*Language (Any)* ou *Lore (Any)*, Silver 1) (l.15) ; règle spéciale : dieu consacré à la fondation, +20 aux Tests de *Pray* dans l'enceinte, *Pray* en Compétence de base, *Holy Visions* dans l'enceinte pour tous les investisseurs (l.19) ; talent par dieu dans l'enceinte (l.43-52, ci-dessous).
   - N2 (l.21) : dons → Silver 1, une Relique.
   - N3 (l.23-25) : dons → Silver 3 ; une option (bibliothèque | atelier d'un Métier | fortifications) ; Bénédiction du culte exerçable par tous dans les limites du Temple « unless they have the Blessings or Miracles of a different god ».
   - N4 (l.27) : lieu de pèlerinage ; cathédrale ; dons → Gold 2 ; défense par les fidèles ; un Miracle du dieu invocable par tous dans les limites.
   - Talents par dieu (« Religious Alternatives », l.41-54) : Manann *Master and Commander* (Sea of Claws p.63), Morr *Fearless (Undead)*, Myrmidia *War Leader*, Ranald *Cardsharp*, Rhya *Animal Affinity* (domestiques), Shallya *Surgery*, Sigmar *Iron Will*, Taal *Animal Affinity* (sauvages), Ulric *Furious Assault*, Verena *Tower of Memories* ; « If the character has the Talent already, they count as having an additional level of the Talent (if appropriate) when in the temple. » (l.54). Chiffré.
   - Alt1 (l.29) : péché d'un fidèle : châtier ou prendre 1 point de Péché (+20 aux Tests sociaux visant ce laïc pour l'aventure) ; Alt2 (l.31) : *Pray* de base + Talent *Bless* ou un Miracle pour l'aventure. Chiffrés.
5. **Knightly Order (ADE3 14)** — design § 4 : non nommé. Texte : « Chapterhouse with assembly hall, chapel, armoury, fortified entrance, and stable » (l.17) mais règles spéciales de personne, non d'enceinte (l.19-21), NPC chevaliers « tending their estates » (l.23) : ambigu établissement / organisation.
   - N1 : Sources services financiers (*Evaluate*, Silver 5), dons (*Charm*, Silver 4), butin (*Melee*, Silver 4) (l.15) ; règles : « Any Character who has invested at least 1 gold crown into a Knightly Order […] gains +20 to all Leadership Tests targeting loyal citizens of the Empire » ; ordre séculier (*Warrior Born* ajouté aux Talents de Carrière) ou templier (dieu à choisir, *Holy Visions*) (l.19-21).
   - N2 (l.23-25) : trois chevaliers PNJ et leurs suites ; Source cotisations (*Leadership*, Silver 5) ; deux destriers.
   - N3 (l.27) : six chevaliers ; un chevalier garde en permanence (Assistance) ; une Source → Gold 2 ; amélioration du chapitre (bibliothèque | atelier | défenses | men-at-arms).
   - N4 (l.29) : douze chevaliers de plus ; un objet magique ; « Knights of the Inner Circle » ; une Source → Gold 4 ; enceinte.
   - Ordres existants (l.47-75) : Blazing Sun (*War Leader*), Knights Griffon (*Animal Affinity* Demigryphs/Horses), White Wolves (*Furious Assault*) ; « Limitations » narratives [MJ].
   - Alt1 (l.33) : un chevalier part en croisade ; sans PNJ, aucun effet ; Alt2 (l.37) : tournoi, Source temporaire (*Melee (Cavalry)*, Gold 2) jusqu'à la fin de la prochaine aventure. Chiffrés.
6. **Tavern (ADE3 15)** — design § 4 : bâtie (« Tavern »). Texte : « bar and stools; tables and chairs; kitchen and cellar; boarding rooms » (l.17).
   - N1 : Sources boissons/repas (*Trade (Cook)*, Brass 4), chambres (*Endurance*, Brass 4), ragots (*Gossip*, Brass 4) (l.15) ; règles : « Any Character who considers themself a regular at a local Tavern may add the Consume Alcohol Skill to those available for their Career » ([MJ] : « considers themself a regular ») ; « any Character who begins an adventure at a Tavern may choose to begin the adventure Stinking Drunk. Roll 1d10 and consult **WFRP** page 121 […] gain a free point of Fortune, which can even take them above their starting maximum, though their Fortune resets to its usual maximum at the start of the next session. » (l.19).
   - N2 (l.21) : deux serveurs + videur ; une Source → Silver 1 (clientèle changée) ; écurie, palefrenier, Riding Horse + Saddle.
   - N3 (l.23) : une Source → Silver 3 ; défenses ; Blunderbuss.
   - N4 (l.25) : centre social ; informateurs ; hébergement d'événements (Source *Haggle*, Silver 4) ; Coach + cocher.
   - Alt1 (l.27) : fournisseur plus cher, boissons coupées, Statut de la Source baisse si pas de fournisseur trouvé ; Alt2 (l.29) : +50 % *Income* jusqu'au début de l'aventure ; sans *Income*, un rival prend la clientèle [MJ].
7. **Market Parlour (ADE3 16)** — design § 4 : bâtie (« Market Parlour »). Texte : N1 « Covered stall with canvas tarpaulin, mobile and collapsible on non-market days » (l.17), N2 « permanent shopfront » (l.21).
   - N1 : Sources biens généraux (*Haggle*, Brass 5), biens spécialisés (*Haggle*, Brass 5) (l.15) ; règle : *Income* sur biens généraux → « +20 to Haggle Tests until the end of the next adventure » (ou succès auto contre une Faveur « usually repaid by spending Endeavours », [MJ]) ; *Income* sur biens spécialisés → « +20 to Availability Tests (**WFRP** page 290) until the end of the next adventure » (l.19).
   - N2 (l.21-23) : commerçants employés ; boutique permanente ; une Source → Silver 1 ; logement derrière (ou Source *Haggle*, Silver 1).
   - N3 (l.25) : atelier | chariot + écurie | entrepôt + garde ; employés ; une Source → Silver 3.
   - N4 (l.27) : marché propre (Source *Haggle*, Silver 5) ; informateurs ; amélioration de plus ; gardes et barricades.
   - Alt1 (l.29) : marché fermé, pas d'*Income* jusqu'au début de la prochaine aventure puis +50 % ; Alt2 (l.31) : « Choose a Favour owed by you or the Enterprise (**WFRP** page 198), and downgrade it one level — a Significant Favour becomes a Major Favour, a Major Favour becomes a Minor Favour, or a Minor Favour is repaid entirely. » Chiffré.
8. **Noble Estate (ADE3 17)** — design § 4 : territoriale. Texte : N1 « A single farm, garden, lodge, guesthouse, wing of a mansion, or other small part of the Estate » (l.17) ; « Characters only run a small part of the Estate, until the Enterprise Expands » (l.5) ; N3 « you take over the whole Estate, as its feudal master or regent lord » (l.25) ; N4 « you extend your dominion beyond its inheritance, perhaps by subsuming the territories of less fortunate lords » (l.29).
   - N1 : Sources travail domestique (*Endurance*, Brass 4), travail des champs (*Endurance*, Brass 3) (l.15) ; règle : « Any Character who has invested at least 6 brass pennies into a Noble Estate […] doubles the bonuses and penalties of Status on any Skill Tests they undertake (**WFRP** pages 50–51). » (l.19).
   - N2 (l.21-23) : Source administration (*Perception*, Silver 2) ; Assistance des voisins ; Riding Horse.
   - N3 (l.25-27) : tout le domaine ; « two hundred peasants » ; trois Trappings parmi sept (bibliothèque | atelier | garde-robe | six chevaux | deux coaches + valets | yacht | caserne + capitaine) ; Source impôt (*Leadership*, Gold 3) ; « You are also expected to provide soldiers, when required, to support your elector count's military campaigns » [MJ] (aucun chiffre).
   - N4 (l.29) : deux Trappings de plus ou un Trapping « unfeasibly extravagant » proposé au MJ [MJ] ; impôt → Gold 5 ; « major political figure in your grand province ».
   - Alt1 (l.33) : payer l'intérêt courant ; ignorer les malus de Statut jusqu'à la fin de la prochaine aventure ; Alt2 (l.37) : « you may use a Source of Income from the next higher level of Expansion » ; sans effet au N4. Chiffrés. Accès : « The Reality of Noble Estates » (l.45-53), § 1.8.
9. **Performance Troupe (ADE3 18)** — design § 4 : non nommé. Texte : N1 « A Draught Horse and Wagon » (l.17) (mobile), N3 « a permanent entertainment venue of your own » (l.25).
   - N1 : Sources dons (*Entertain/Perform/Play (Any)*, Brass 4), événements privés (idem, Silver 1), marchandises (*Haggle*, Brass 5) (l.15) ; règles : ≥ 6 d investis → *Perform* et *Play* en Compétences de base, ou une Spécialisation de plus à la Carrière ; « spend an Endeavour to produce new material for their Troupe. The next three Income Endeavours […] increase earnings by +50%. » (l.19).
   - N2 (l.23) : cinq artistes (Assistance) ; une Source → Silver 3 ; chariot-scène.
   - N3 (l.25) : lieu permanent (location : Source *Haggle*, Silver 3) ; doublures.
   - N4 (l.27) : amélioration du lieu au choix ; Source célébrité (*Entertain/Perform/Play*, Gold 2), « alternating phases of Endeavours ».
   - Alt1 (l.29) : ban local ; Alt2 (l.31) : « Roll 1d10 after all future rolls on the Enterprise Event Table. On an 8–10 […] double the wealth […] On a 1–2, the Troupe loses the fleeting attention of their benefactor » ; 3-7 : silence ; effet récurrent sur tous les tirages futurs.
10. **Publishing House (ADE3 19)** — design § 4 : non nommé. Texte : imprimerie, bureau, bibliothèque (l.17) : établissement.
   - N1 : Sources impression de masse (*Trade (Printer)*, Brass 4), éditions limitées (*Trade (Printer)*, Brass 5), publicité (*Haggle*, Brass 4) (l.15) ; règles : « The first time a Character undertakes the *Income* Endeavour at a Publishing House, they gain the *Read/Write* Talent […] If a Character already has the *Read/Write* Talent, they gain the *Speedreader* Talent instead » ; ≥ 1 s investi → +20 aux Tests de *Research Lore* (WFRP p.201) (l.19).
   - N2 (l.21) : trois commis ; une Source → Silver 2, toutes les autres → Silver 1 ; Riding Horse.
   - N3 (l.23) : informateurs ; Source enquêtes (*Perception* ou *Research*, Silver 4) ; Draught Horse + Wagon.
   - N4 (l.25) : douze écrivains ; Source écrivain célèbre (*Art (Writing)*, Gold 2), alternée ; une Source → Silver 5.
   - Alt1 (l.29) : retirer l'annonce (revenus publicitaires ÷ 2) ou la garder (autres revenus ÷ 2) ; Alt2 (l.33) : réimpression, Endeavour pour doubler les gains du tour suivant l'aventure. Chiffrés.

Tous les « Adventure Hooks » (10 l.37-39, 11 l.31-35, 12 l.41-43, 13 l.33-35, 14 l.39-43, 15 l.31-33, 16 l.33-37,
17 l.39-41, 18 l.33-35, 19 l.35-37) et les « For Sale » sont de la matière de scénario : [MJ], aucune règle.

### 1.7 Le créancier d'exemple (ADE3 20)

- Grafina Griselda von Wallenstein, « Human Magnate Gold 5 » (20 l.21), profil complet l.23-33 (M 4, WS 41, … W 11 ;
  Traits Weapon (Dagger) +4 ; Skills, Talents dont *Noble Blood* ; Trappings dont « Townhouses in Altdorf and Auerswald »).
  [chiffré] : fiche de PNJ. Aucune donnée `Grafina` dans `src` ni `projets` (`git grep -n -i "griselda" origin/main -- src projets` : 0).
- Ses trois réponses aux impayés : « A Conversation » (l.11 : « will not make much of a fuss at all the first time a payment is missed, so long as the Characters present a reasonable-sounding explanation »), « A Warning » (l.15 : « blacklist the Characters to all of her high-society friends »), « An Example » (l.19 : le frère de Griselda soudoie un régiment pour enrôler de force les personnages dans une expédition contre un Waaagh!). [MJ]/narratif ; l'alignement sur 07 l.27-29 est de scénario.
- Rien n'est chiffré sur le prêt (montant, type d'Entreprise financée) : « financing worthy enterprises » (20 l.7), fait relevé par l'Atlas.

### 1.8 *Noble Estate* : l.25, l.49, l.53

- l.25 : « The second time you Expand a Noble Estate, you take over the whole Estate, as its feudal master or regent lord. » : le niveau 3 (2e Expansion) donne la maîtrise de tout le domaine. Le **périmètre territorial** (quelle région) n'est pas défini : [scénario].
- l.49 : « In provinces of the Old World where land is held securely, and a respect for aristocratic tradition is strong, there is no chance for an adventurer to be granted the opportunity to set up an estate of their own. A Character either must have the Noble Blood Talent, or to have won the appreciation of very important people and have been granted tenure of an estate in recognition of such services. » Chiffré en tant que condition : Talent *Noble Blood* (= `noblesse`, § 2.7) **ou** tenure accordée ; **quelles provinces** sont « held securely » : [scénario] (l.51 l'illustre par la Baronnie de Böhrn, WFRP p.278 : « every village and tract of forest falls under the governance of several noble families », tenure non héréditaire accordée par la Baronne Agetta à trois PNJ, avec reprise possible).
- l.53 : « To the north and east of the Empire there are stretches of marcher territory, where those with the will and means to carve out an estate find fewer obstacles in their way, though the legalities of how to become a recognised landholder in the Empire vary from place to place and are written with an eye to supporting the aristocracy. Further afield the issue becomes even less certain, in Bretonnia for example no commoner claiming ownership of land would be tolerated, whilst in the Border Princes it is said that anyone with means and will to do so can carve out their own fief. » : pas de chiffre ; les marches (« fewer obstacles »), la Bretonnie (« would [not] be tolerated »), les Border Princes (« anyone… can ») : [scénario] ; « the legalities… vary from place to place » : [MJ].
- Section titrée « THE REALITY OF NOBLE ESTATES », l.45-47 : « As written, these rules suggest that just about anyone could jump into establishing a noble estate with a small investment. » : la lecture littérale reste ouverte, la section la restreint.

### 1.9 *Courier Service* : l.21 et l.27

- l.21 (règle spéciale, niveaux 1 à 3 en lecture littérale) : « Couriers know the region in which they traffic extremely well. When a Character uses a Courier Service for the *Income* Endeavour between adventures, for the duration of the following adventure they gain +20 on any Tests to travel or navigate the territory their Enterprise operates in (which is typically the size of a province). If the Enterprise's patch is relatively small, like a single city or handful of villages, this bonus increases to +40. »
  - [chiffré] : +20 (province, « typically »), +40 (ville ou « handful of villages »). **Déclencheur** : l'Activité *Income* sur le Courier Service, valable la durée de l'aventure suivante. **Quels Tests** : « Tests to travel or navigate » : non énumérés ([MJ] : la liste des Compétences). Quelle région est « patch » : [scénario].
- l.27 (3e Expansion) : « The third time you Expand a Courier Service, you recruit enough couriers to expand the size of your territory. The maximum size is a grand province — Characters gain +20 on travel Tests within the area during adventures, so long as they used the Courier Service to gain *Income* during the previous batch of Endeavours. This bonus increases to +40 if the Enterprise remains focused on a single province, or +60 if it is only centred on a single city or handful of villages. »
  - [chiffré] : +20 grande province / +40 province / +60 ville ou « handful of villages ». Lecture : remplace l.21 à ce niveau (la grille se décale d'un cran et tient « Tests to travel » sans « navigate » : divergence de libellé entre l.21 et l.27) ; déclencheur : *Income* du tour précédent.
  - Trois tailles de territoire à deux endroits : `localite` (« single city or handful of villages »), `province`, `grande-province` : exactement les trois valeurs d'`etendue` du plan (`docs/plans/2026-12-01-lieu-unique.md:360`, :393-396).

### 1.10 Silences, conflits et anomalies de la Source (à arbitrer, non corrigés)

1. **Table d'exemple du Crafting Workshop contre sa prose** : 11 l.39-44 « EXAMPLE EXPANSION TABLE » donne N2 « 10/- » / intérêt « 1/6 », N3 « 10 GC » / « 10/- », N4 « 20 GC » / « 1GC ». La prose donne N2 « 5 gold crowns (minimum 10 silver shillings) », intérêt « remain at 15 silver shillings » (l.21) ; N3 « 100 gold crowns (minimum 10 gold crowns) », « 5 gold crowns » (l.23) ; N4 « 200 gold crowns (minimum 20 gold crowns) », « 10 gold crowns » (l.25). La colonne *Cost* de la table reprend les **minimums de 10 %** de la prose, la colonne *Interest* en est le **dixième** ; la table donne « Two Apprentices » là où la prose dit « one for every Character invested ». Le livre ne tranche pas (même relevé dans l'Atlas, `docs/raw/4e/entreprises.md:367-376`) : arbitrage de règle.
2. **Performance Troupe** : intérêt au N3 « 10 gold crowns » (18 l.25) puis au N4 « 3 gold crowns » (l.27) malgré un coût de 300 GC : seul gabarit dont l'intérêt baisse.
3. **Publishing House N4** : coût identique au N3 (« 100 gold crowns (minimum 10 gold crowns) », 19 l.25 contre l.23), intérêt inchangé.
4. **Criminal Gang** : « The Expansion Cost is 10 gold crown » (12 l.23, singulier). Aucun chiffre de gain ne dépend du pluriel.
5. **Knightly Order, ordre des Knights Griffon** : « Benefits: Close ties to the Cult of Sigmar » mais « Limitations: Knights are expected to be learned and follow the strictures of the cult of Myrmidia » (14 l.63-65) : contradiction apparente (même limite que l'ordre du Soleil Ardent, l.57).
6. **Courier Service, l.21 contre l.27** : « travel or navigate » / « travel Tests » ; N4 « the maximum size is a grand province » ; le texte ne dit pas ce que devient le territoire de l.21 si l'Entreprise a été fondée sur une taille « small ».
7. **« Manage » (06 l.22)** : le verbe n'est défini nulle part ; un investisseur sans gestion, ou le simple apport de fonds d'un associé (09 l.95 *Co-Ownership*, « buy in to the Enterprise as a co-owner »), ne sont pas dits compter.
8. **Intérêt manqué partiel** (07 l.23) : « unable to afford an Interest Payment in full » : un paiement partiel n'est pas traité ; la remise à zéro du compteur « first / second / third » n'est jamais dite.
9. **Créancier d'une Expansion** : silence (§ 1.4). **Sort du Trapping saisi / vendu** (07 l.28, 09 l.11) : à qui revient le produit : silence.
10. **Associés** : répartition du coût de fondation, de l'intérêt, du produit d'une *Income* entre associés : silence (06 l.22, l.24, l.36).
11. **Atlas** (`docs/raw/4e/entreprises.md`) : relève déjà l'écart de la table du Crafting Workshop (:367-376), l'intérêt décroissant de la Troupe (:225-227), la limitation des Knights Griffon (:580) ; aucun écart Atlas/Source constaté sur les lignes relues (06, 07, 09 l.5 et table, 12 l.53, 11, 14 l.47-75, 18 l.27) ; l'Atlas n'a pas été audité en entier (§ 4).

---

## 2. L'existant réutilisable

Chemins de `origin/main` (62da87744c) sauf « 5480 ». Preuves = commandes `git grep` avec le résultat mesuré.

### 2.1 Sortes d'établissement à niveaux

- Déclaration : `src/data/schemas/defs/lieux-services.ts:40-42` (`niveaux: niveauxDEtablissementSchema.optional()`),
  `:43-45` (`detruiteALaPlace`) ; forme du niveau : `src/data/schemas/grammaire/etablissement.ts:17-36` —
  `{ cout: prixSchema, prerequis?: Condition, apporte?: { rest?: { quality }, ravitaillement? }, source? | maison? }`,
  le niveau k au rang k − 1 (`niveauQuiSuit`, `src/noyau/worldMap.ts:609`).
- `cout` = `prixSchema` (`src/data/schemas/grammaire/mecanique.ts:512`) : `{ montant, objets?, payeur: groupe | heros | compagnie }`
  (`payeurSchema`, :499). **Pas de champ « apport minimal »** ni « dette » : le Prix se paie en entier ou refuse.
- L'établissement porte `niveau` (`PlaceService.niveau`, `src/data/schemas/defs-scenes/worldmap.ts:121`, `niveauAtteintSchema` :106,
  `fauteDuNiveau` :140) ; absent = niveau 0.
- Données : `src/data/lieux-services.json` — 23 sortes ; 6 à `niveaux` (lignes 307, 345, 382, 595, 637, 679 : `ferme`,
  `fortification`, `port-de-colonie`, `monument`, `lieu-de-divertissement`, `capitole`, 1 niveau chacun, Lustria) ;
  une sorte `taverne` existe sans niveaux ; hameau du roguelite : `projets/roguelite/src/noyau/livre.ts:25-27`
  (relais, hospice, salle d'armes…, plusieurs niveaux chacun, `niveau(prix, trophées, repos)`).
- Preuve : `git grep -n '"niveaux"' origin/main -- src/data/lieux-services.json` → 6 lignes (307, 345, 382, 595, 637, 679).
- Apport d'un niveau : lecture `apportAtteint` (`src/engine/croissances.ts:67`, version 5480 ; sur main le reduce est inline dans
  `placeServices`, `src/noyau/worldMap.ts:623-668`).
- « Domaines disjoints » (sorte / établissement) : abandonnés par #5479 (composition en couches), le plan les affirme encore
  (`docs/plans/2026-12-01-lieu-unique.md:186`).
- 5480 ajoute `apporte.auSejour` (`src/data/schemas/grammaire/etablissement.ts` 5480, `sejourSchema` : ops jouées par
  `jouerLaRangee` à l'ouverture de l'interlude, `src/noyau/interludeFlow.ts:410` 5480 `jouerLesSejours`) et `siege`
  (`src/data/schemas/defs/lieux-services.ts` 5480 ; Condition `dirigeant`).

### 2.2 `batir`, `developper`, Conditions `etablissements` / `niveau`, `apporte.offres`, `apporte.auSejour`

| Élément | Où (origin/main) | État |
|---|---|---|
| Effet `developper { cible }` | `src/data/schemas/defs-scenes/effets.ts:287` ; `src/noyau/combatEffects.ts:3031-3036` (handler) ; `src/noyau/developpement.ts:40-64` (`refusDeDevelopper`, `developper`) | existe ; **sans `sens`** : monte d'un niveau, sur le prérequis du niveau suivant |
| Effet `batir { sortes \| sorte }` | `effets.ts:293-300` ; `combatEffects.ts:3037-3042` ; `developpement.ts:75-92` (`refusDeBatir`, `batir`) | existe ; bâtit au **lieu du groupe**, au niveau 1, **sans tenant** sur main ; 5480 : `+benediction`, tenant = `{ compagnie: compagnieDuGroupe }` (`developpement.ts` 5480, `batir`) |
| Offre qui développe | `src/noyau/worldMap.ts:600-612` (`offreQuiDeveloppe`, prix = `cout` du niveau suivant), `:613` `OFFRE_QUI_DEVELOPPE` | existe ; appelée par `placeServices` (`worldMap.ts:647`) ; ouverte sur tout établissement dont la sorte a des niveaux restants |
| Offre qui bâtit | `src/data/activities.json` : Activité `construction` (`flow.effet.type: batir`, `sortes`, `temps.activites: 1`, `when`, `refus`) ; composition : `src/noyau/verdictsDInterlude.ts:576-640` (`flowDeLActivite`, `sortesABatir`, `prixDeLaComposition` = `cout` du niveau 1 de la sorte, `refusDuBatiment`) ; `CompositionDActivite.batiment` (`verdictsDInterlude.ts:805-813`) | existe (premier porteur : Lustria 88 l.37-41) |
| Condition `etablissements { lieu?, sortes, min, enFonction? }` | `src/data/schemas/grammaire/mecanique.ts:2025` ; lecture `etablissementsBatis` (`src/engine/croissances.ts:57`, ne compte pas le niveau 0 d'une sorte à niveaux) | existe |
| Condition `niveau { cible, min }` | — | **absente** |
| `apporte.offres` | — | **absent** (`apporte` = `rest`, `ravitaillement` ; 5480 : `+auSejour`) ; les offres d'un établissement viennent de sa sorte (`lieux-services.ts:38-39`) et de lui-même (`PlaceService.offres`, `defs-scenes/worldmap.ts:127`), jamais d'un niveau |
| `developper.sens: -1`, cible faction | — | **absents** |
| `niveauDe(monde, ref)` | `src/noyau/developpement.ts:35` | existe (lecture à la porte des projets) |

Preuves :
- `git grep -n -E "kind: z.literal\('niveau'\)" origin/main -- src/data/schemas src/engine` → 0 ligne (le seul `kind: z.literal('niveau')` du dépôt est une chaîne de `src/data/structures-contrat.test.ts:267`) ; liste des kinds de Condition de carte : `src/data/schemas/grammaire/campagne.ts:31` (pas de `niveau`).
- `git grep -n offres origin/main -- src/data/schemas/grammaire/etablissement.ts` → 0 ligne.
- `git grep -n -E "developper.*sens|sens.*developper" origin/main -- src` → 0 ligne.

### 2.3 Organisation et faction

- Catalogue `factions.json` : champs `relations`, `grantGroups`, `embleme`, `couleur` (`src/data/schemas/defs/factions.ts:20-45`).
  **Aucun `chef`, `sorte`, `niveau`** (le plan § 3.4 les décrit comme à naître avec leur premier lecteur).
  Preuve : `git grep -n -E "chef|sorte|niveau" origin/main -- src/data/schemas/defs/factions.ts src/data/schemas/grammaire/faction.ts` → 0 ligne.
- `Tenant = { faction } | { compagnie } | { pnj } | { heros }` (`src/data/schemas/grammaire/faction.ts:35-39`) : **un seul** tenant par
  nœud ; pas de pluriel, donc aucun « associés » (plan § 3.4 : « L6 étend le tenant à plusieurs héros »).
- `changerDeTenant` (op du monde) : `mecanique.ts:873` (`lieu: RefDeLieu`, `tenant`) ; jeu et refus : `src/noyau/tenueFlow.ts:45-91`
  (`avecLeTenant` non exporté :45, `refusDeLOpDeLaTenue` :53, `jouerLOpDeLaTenue` :91) ; état `EtatDeJeu.tenants`
  (`src/noyau/etat.ts:955`), clé `cleDuNoeud(RefDeLieu)` (`src/data/schemas/grammaire/lieu.ts:55`) ; lecture `tenantDe`
  (`src/engine/factions.ts:76`), `factionsPresentes` (:68), `lieuDeLaFaction` (:93), `memeTenant` (:109), `tenantDesigne` (:119).
  Tenant d'un héros : `{ heros: { id } }` posé par `poserLesBiensDuHeros` (`tenueFlow.ts:101-116`) pour les biens issus de
  `Combatant.mentions` (`PlaceService.bienDeHeros`, #5484) ; **comptage des biens d'un héros** : `tenueFlow.ts:110-113`.
- Faction de membre : `Compagnie.faction` (`src/noyau/etat.ts:538`), `factionDuMembre` (`src/noyau/compagnies.ts:203`), `groupesDe`
  (`src/engine/groups.ts:111`) ; faction d'un héros placé : celle de sa compagnie (plan § 3.4).
- `Region` : `src/data/schemas/grammaire/region.ts:24-44` : `{ id, label, parent?, tenant?, presences?, decalageMeteo?,
  provenanceDuDecalage?, merChaude?, milieux?, provenanceDesMilieux?, contour? }` (5480 : `+nouveauMonde`). Lecteurs :
  `regionDe` (`src/noyau/worldMap.ts:438`), `lignee` (:446), `dansLaRegion` (:454), `decalageMeteoDeLaRoute` (:460), `merChaudeSurLaRoute`
  (:465), `milieuxDe` (:471), `ouSeTient` (:427) ; consommateurs : `decorDeCarte.ts:167,181`, `merchantFlow.ts:324`, `negoceDeCargaison.ts:37`,
  `opsDIntermede.ts:42,104`, `recolte.ts:54`, `travelFlow.ts:913`, `verdictsDInterlude.ts:653`.
  **`Region.tenant` n'est lu que pour la couleur de la zone** (`decorDeCarte.ts:181`) ; **`changerDeTenant.lieu` désigne un lieu ou un
  établissement, jamais une région** (`refDeLieuSchema` : `{ lieu, etablissement? }`, `lieu.ts:28`) ; `Region.presences` : pas de lecteur
  (courrier #5490 ; `factionsPresentes` passe par `noeudDe`, `factions.ts:60`).
  Preuve : `git grep -n -E "region.*tenant|tenant.*region" origin/main -- 'src/**/*.ts'` → `src/noyau/decorDeCarte.ts:7,181` (couleur) et
  `src/data/schemas/defs-scenes/worldmap.ts:218` (étiquettes de champs d'une même ligne) : aucun lecteur de règle.
- Sortes d'organisation : aucune. Preuve : `git grep -n -i -E "sorteDeFaction|sortesDOrganisation|organisations\.json" origin/main -- src` → 0.
  Aucun `fonder` dans le noyau : `git grep -n -E "fonder|Fonder" origin/main -- 'src/**/*.ts' 'src/data/schemas/**'` → 2 lignes, toutes
  `src/i18n/messages/fr.ts:6344-6345` (`malepierre.fonder.titre/aide` : « Fonder la bande » du projet Malepierre = `creerLaCompagnie`, `projets/malepierre/page.ts:75-161`).
- 5480 ajoute `tenuParLeGroupe` (`src/engine/factions.ts` 5480), la Condition `dirigeant`, `siege`.

### 2.4 `Favor` et `owedTo`

- `Favor { id, heroId, level: 'mineure'|'majeure'|'importante', sens: 'due'|'acquise', owedTo: string, desc, progress }`
  (`src/engine/favor.ts:7-30`) ; `EtatDeJeu.favors` (`src/noyau/etat.ts:929`). Les trois niveaux = Minor / Major / Significant
  (ADE3 07 l.27-29) ; seuils d'acquittement `favorRequiredActivities` (`favor.ts:31` : 1 Activité, 2+ consécutives, jamais par Activité).
- Écrivains : `grantFavor` (`src/noyau/favorFlow.ts:29`), Effet `grantFavor` (`effets.ts:542-547`, `owedTo: z.string()` :546, handler
  `combatEffects.ts:2435-2443`), op `faveurAcquise` (`mecanique.ts:961`, `level` seul), `courtiserUnMecene` (`favorFlow.ts:121`, retiré par 5480).
- Acquitter / rompre : `settleFavorActivity` (`favorFlow.ts:40`, verdict `refusDAcquitterUneFaveur` `verdictsDInterlude.ts:869`, geste
  `solderLaFaveur` `interludeEnVue.ts:115`), `breakFavor` (`favorFlow.ts:89`, coûte un Niveau de Carrière ou un Échelon selon
  `modeleDe(h).intermede.faveurRompue`).
- `owedTo` est une chaîne libre affichée (`fr.ts:2525-2539`) ; aucun lecteur par faction. Preuve :
  `git grep -n owedTo origin/main -- src projets hotes ':!src/i18n'` (tests exclus) → 17 lignes : `favor.ts:20` ; `effets.ts:546-547` ;
  `combatEffects.ts:2437,2443` ; `favorFlow.ts:29,30,33,57,58,97,124,130` ; `interludeEnVue.ts:115` ; `machinerieDuNoyau.ts:157` ;
  `activities.json:2577,2622` (« l’expert consulté ») : toutes des chaînes affichées.
- Aucune op ne baisse `Favor.level` (Market Parlour Alt2, ADE3 16 l.31 « downgrade it one level ») : seuls `settleFavorActivity` (solde) et `breakFavor` (supprime) la modifient.
- 5480 : `Favor.lieu` (`favor.ts` 5480), `NIVEAUX_DE_FAVEUR`, `faveursDuesDe`, Condition `faveurDue` (`MondeEnLecture.faveursDues`).

### 2.5 Revenus et dépôts

- **Revenus** : Activité d'interlude `revenus` (`src/data/activities.json` ~372-430, `resolver: income`, bandes 100 % / 50 % / 0 %,
  LDB 08 l.110-118, LDB 23 l.191) et `revenus-5e` (:449+, CRB 048 l.139-157) ; dispatch `src/noyau/interludeFlow.ts:878` (`case 'income'`
  → `gagnerLesRevenus`, :796-824). **Le Statut utilisé est celui du héros** : `actorStatus` (`src/engine/social.ts:53`) +
  `standingDesRevenus` (`verdictsDInterlude.ts:268`) → `statusIncome(tier, standing, rng, pct)` (`src/engine/activities.ts:832`, qui prend
  déjà `tier` et `standing` : le Statut d'une Source (`Brass 4`, `Silver 2`…) s'y passe tel quel). Compétence de gain : `competenceDeGain`
  (`src/engine/careerSlots.ts:146`), `voiesDeGain` / `testDeGain` (`verdictsDInterlude.ts:920, 939`), tirées de la **Carrière** du héros.
  Preuve : `git grep -n -E "gagnerLesRevenus|prendreLesRevenus" origin/main -- src` → `interludeFlow.ts:796,826,881` ; **`prendreLesRevenus` : 0 occurrence**.
  `git grep -n -E "[Ss]ourcesDeRevenu|sourceDeRevenu|SourceOfIncome|sourcesOfIncome|SourceDeGain" origin/main -- 'src/**/*.ts' 'src/data/schemas/**' 'projets/**/*.ts'` → 0.
- Modificateurs d'une période (portée = l'interlude) : `revenusDIntermede { pct?, standing?, activitesComptees?, classes?, carrieres?, groupe? }`
  (`mecanique.ts:894`), `revenusInterdits` (:896), `activitesDIntermede` (:910), `coutDActivite` (:922), `activiteOfferte` (:924),
  `modificateurDActivite` (:926), `argentParEchelon` (:915), `depotsDIntermede` (:897), `activitesDuGroupe` (:943) ; lecture
  `revenusDeLaPeriode` (`verdictsDInterlude.ts:261`). Pour « jusqu'au début / à la fin de la prochaine aventure » : `pourLaProchaineAventure`
  (`mecanique.ts:385`, effets actifs `skillMod`/…, échelle `{ scale: 'adventure' }`).
- **Dépôts** : `BankDeposit { uid, heroId, kind: 'investir'|'planque'|'mecenat', brass, rate, chartSecured? }` (`interludeFlow.ts:234-249`, genres
  `interludeEnVue.ts:125`), `EtatDeJeu.bank` (`etat.ts:925`), `bankDeposit` (:1380), `bankWithdraw` (:1407), op `failliteBancaire`
  (`mecanique.ts:959`, `src/engine/ops.ts:2302`). `pendingOrders: { heroId, trappingId }[]` (`etat.ts:926`) = **commandes** d'objet (`orderItem`
  `interludeFlow.ts:1155`, livrées à l'ouverture de l'interlude suivant, :338-346) ; en 5480 `pendingOrders` devient une union (Financer une
  expédition). **Ni `bank` ni `pendingOrders` ne porte de dette** : aucun solde dû à un tiers.
  Preuve : `git grep -n -i -E "creancier|creditor|dette\b|debt\b|interestPayment|paiementsDInter" origin/main -- 'src/**/*.ts' ':!src/i18n'` →
  seulement `defs/actions.ts:127-199` (« dette bloquante » = dette d'ingénierie), `defs/activities.ts:209,299`, `defs/merchants.ts:75`, `defs/raw-manifest.ts`.
  `git grep -n -E "[Ee]ntreprise|Enterprise" origin/main -- 'src/**/*.ts' 'src/data/schemas/**' 'projets/**/*.ts'` → 1 ligne hors-sujet (`fr.ts:2485` : « entreprise » verbe).
- **Clôture** : `cloreLInterlude` (`interludeFlow.ts:1513-1529`) applique `devisDeCloture` (`verdictsDInterlude.ts:1082`) : `gaspillages` = toutes les
  bourses du groupe dépensées (`verdictsDInterlude.ts:1048` type, :1089-1097 calcul), puis `revenus` crédités. **Point d'insertion de l'intérêt**
  (« after Events and Endeavours, but before the Characters lose any outstanding cash », ADE3 07 l.19) : entre le calcul des `gaspillages` (:1089,
  lu des bourses) et leur débit (`debitBourse(…, { motif: 'gaspillage' })`, `interludeFlow.ts:1523`).
- Paiement récurrent précédent : `reglerLesGages` (`src/noyau/gages.ts:36`, `payerLesGages`, payeur `compagnie`), à l'ouverture de l'interlude (`interludeFlow.ts:326`).
- Dépenser une Activité : `depenserDesActivites` (`src/noyau/opsDIntermede.ts:190`) ; `temps: { activites: n }` d'une offre (`defs/activities.ts:41,222-223`).
- Cumul « investi » par héros (seuils 1 GC, 6 d, 1 s des gabarits) : aucun. `git grep -n -E "investiDans|invested|investisseur|totalInvesti|montantInvesti" origin/main -- 'src/**/*.ts' 'src/data/schemas/**' 'projets/**/*.ts'` (tests exclus) → 5 lignes, toutes le mécénat bancaire (`fr.ts:2514-2515`, `interludeFlow.ts:784-785`, `seaActivities.ts:734`).

### 2.6 Événements par sorte, table remplaçante, niveau suspendu

- Table d'événements d'un héros : `tableDuHeros` (`verdictsDInterlude.ts:219`) = `ModeleDeProgression.intermede.tableDuPersonnage`
  (`src/engine/modeleDeProgression.ts:98-121`) **ou** la table qui la remplace (`tableQuiRemplace`, :209) : `remplace: { tables, quand: Condition }`
  (`src/data/schemas/grammaire/campagne.ts:64-71`, `defs/tables.ts:62-65`) ; la Condition est évaluée **au lieu du groupe** (`conditionCtxDe`),
  **pas par héros** ; étape d'événement : `eventStep` (`interludeFlow.ts:260-261`) ; événement régional : `regionalDe` (:286-289).
  Rangée de table : `rangee` (`defs/tables.ts:26-34` : plage, `id`, `ops`, `consequence: Flow`, `maison`). Aucun choix du joueur de substituer
  la table (ADE3 09 l.5 « may choose »), aucune rangée 55-60 « par sorte ».
  Preuve : `git grep -n -E "tableQuiRemplace|tableDuHeros" origin/main -- 'src/**/*.ts'` (tests exclus) → `verdictsDInterlude.ts:209,219,221`, `interludeFlow.ts:261,288` (+ imports :103-104).
- Table de Lustria 87 (5480) : premier porteur d'une table remplaçante conditionnelle au lieu.
- **`suspendu` d'un établissement : absent.** Existe la **vacance dérivée** (Lustria 86 l.30) : `structuresVacantes` (`src/engine/croissances.ts:67-81`),
  `enFonction` (:84-87), Condition `etablissements.enFonction`, lues par `ravitaillementDuLieu`, `portDuLieu` et (5480) `jouerLesSejours` : calculée du
  ravitaillement, **sans état stocké**. Preuve : `git grep -n -i -E "suspendu.*(niveau|etablissement|établissement|PlaceService)|(niveau|etablissement|établissement|PlaceService).*suspendu" origin/main -- 'src/**/*.ts' 'src/data/schemas/**' 'projets/**/*.ts'`
  (tests exclus) → 1 ligne, hors-sujet (`src/engine/combatFeatures/talents.ts:9`, Talent suspendu) ; le mot nu `suspendu` ressort ailleurs
  (combat, cascade, Traits psy…) ; seul le plan le dit d'un établissement (`docs/plans/2026-12-01-lieu-unique.md:195-196`).
- Opération de faillite : `failliteBancaire` (dépôts uniquement, `mecanique.ts:959`).

### 2.7 Talent *Noble Blood*

- Id de données : `noblesse` (`src/data/talents.json:3377`, label « Noblesse », « Vous êtes issu de la noblesse, ou des événements durant le jeu vous
  ont permis de vous y élever », LDB p.142). Le courrier et le plan parlent de « Sang noble » : **aucun id `sang-noble`**
  (`git grep -n -E "sang-noble" origin/main -- 'src/**/*.ts' 'src/data/*.json'` → 0).
- Condition de Talent : `conditionDeTalentSchema` (`mecanique.ts:1895`), variante « Talent du groupe » (:1987), via `refOuSpec('talent')`. Les autres Talents nommés
  par ADE3 existent (ids vérifiés dans `src/data/talents.json`) : `criminel` (Criminal), `caid` (Kingpin), `visions-sacrees` (Holy Visions), `guerrier-ne`
  (Warrior Born), `lire-ecrire` (Read/Write), `lecture-rapide` (Speedreader).
- Octroi d'un Talent : op `grantTalent` (`mecanique.ts:1271`), non relue en détail ; « ajouté aux Talents disponibles de la Carrière » (Knightly Order, 14 l.21) et
  Compétence *Consume Alcohol* ajoutée à la Carrière (Tavern, 15 l.19) : mécanisme non inventorié.

### 2.8 `terreTenue` et `etendue` de région

- **Absents** : `git grep -n -E "terreTenue|'grande-province'|'localite'" origin/main -- src` → 0 ligne. (`etendue` apparaît en deux homonymes : l'outil de
  dessin `outil/etendue` de l'éditeur de scène, `src/hote/editeur.ts:325-328,1916,2340` ; une fonction locale `src/data/schemas/defs/carrieres-aleatoires.ts:17`.)
- Patron à suivre (valeur d'adaptation à provenance) : `decalageMeteo` + `provenanceDuDecalage` (`region.ts:30-31`, refus sans provenance :40-41),
  `milieux` + `provenanceDesMilieux` (:35-36, :42-43) ; lecteur type : `decalageMeteoDeLaRoute` (`worldMap.ts:460-461` : « celle de sa région la plus interne qui en déclare un »).
- Région du groupe : `regionDe(s.worldMap, ouSeTient(s))` (`opsDIntermede.ts:42`), `lignee` (`worldMap.ts:446`).
- Chaque champ neuf demande un écrivain à l'éditeur de carte (plan § 5, en-tête du tableau des lots).

### 2.9 Bonus de voyage

- Aucun bonus de Test de voyage par région ou par lieu : Tests de voyage terrestres dans `src/noyau/travelFlow.ts` (Conduite d'attelage :748, :1380, :1413 ;
  Survie en extérieur :1634-1639 ; Perception :1647-1652) ; seule la météo lit la région (`travelFlow.ts:913`, `decalageMeteoDeLaRoute`). Navigation en mer :
  `src/engine/seaNavigation.ts` (hors portée : Orientation en DR).
- Modificateur de Compétence durable : `skillMod { skill, mod, sense? }` (`mecanique.ts:1223`) posé en effets actifs du héros ; `pourLaProchaineAventure`
  (:385) ; **pas de portée de Condition** sur `skillMod` (aucun `when`). Aucune Condition « Test de voyage ».
- Preuve : `git grep -n -i -E "bonusDeVoyage|travelBonus|modDeVoyage|testsDeVoyage" origin/main -- 'src/**/*.ts' 'src/data/schemas/**'` → 0 ligne.

### 2.10 *Criminal Gang* face à #5482

- #5482 (open, sans commentaire) : « La sorte d'organisation DSLF (059 l.15-21) ; `fonder` s'il n'est pas né en #5481. *Build Gang* : payé, puis Test,
  argent perdu sur échec (059 l.13). Entretien par *Organising Crime*, sinon −1 (058 l.7). Activités du gang (059 l.27-51), Gang War (060 l.51). » ;
  bloqué par #5479, #5477, #5473.
- Aucune sorte d'organisation ni `fonder` dans le code (§ 2.3). Le plan : la collection naît « avec le premier des lots L6 et L7 »
  (`docs/plans/2026-12-01-lieu-unique.md:244-248`, § 3.4 « Niveau »).
- Deux échelles distinctes selon l'Atlas : « Le gang de DSLF monte par un Test réussi à chaque *Build Gang* et ne mentionne ni Créancier ni intérêts (DSLF 059
  l.11-21). Les deux échelles sont distinctes ; aucun des deux livres ne les met en correspondance. » (`docs/raw/4e/crime-organise.md:172`) ; événements :
  le tirage ADE3 « remplace » l'ordinaire au choix du Personnage investi, celui de DSLF « s'y ajoute » (:256) ; le gang DSLF « est appelé *Enterprise* »
  sans renvoi à ADE3 (:392) ; Gang War contre guerres de territoire (:459-473).
- DSLF 059 l.13 (Source relue) : « You spend time and money recruiting your gang and opening up new revenue streams. Pay the cost, and you can grow your
  organisation by 1 level provided you take a **Challenging (+0) Leadership** Test. If the test is not successful, the gang will remain at its current size,
  and the money will be wasted. » ; table `CRIMINAL ENTERPRISES` l.15-21 (niveaux 1 à 4 : coût 10/-, 1 GC, 10 GC, 100 GC ; Muscle, Ressources, Influence,
  Legal Trouble) : niveaux **à coût et Test**, sans dette ni intérêt. DSLF 059 l.5 : l'Activité se joue « in the same location as the gang » ; ADE3 12
  ne dit rien de la présence du personnage (silence).
- ADE3 12 « Criminal Gang » : fondation 5 GC (min 0), Expansions 10 / 100 / 400 GC, dette et intérêt (§ 1.6). Même mot « gang », mêmes 4 niveaux, des coûts,
  des effets et des Activités tout autres.
- Fait de coordination : le champ « sorte d'organisation » et `fonder` ne peuvent naître qu'une fois ; l'ordre #5481 / #5482 n'est pas fixé (« s'il n'est
  pas né en #5481 ») ; la forme commune prévue : « la déclaration des niveaux, est une forme de `src/data/schemas/grammaire/`, composée par les deux »
  (plan § 3.4).

## 3. Tableau des manques et proposition de découpage

Légende : « canonique » = ce que l'on étend (§2) ; « aucun » = absence prouvée par `git grep` de variantes (preuves
en §2 et à la fin de chaque ligne). Taille : S (une couture, quelques fichiers), M (une couture + schéma + tests),
L (plusieurs coutures ou beaucoup de données).

| # | Mécanique (§1) | Canonique à étendre | Manque / preuve | Taille |
|---|---|---|---|---|
| 1 | Fonder (coût, Étape 5 de création) | `batir` / activité `construction` / `prixDeLaComposition` (§2.2) ; sorte à `niveaux[]` (§2.1) | sortes ADE3 absentes de `src/data/lieux-services.json` (données) ; Étape 5 : `brouillon.ts:1037, 944` | M |
| 2 | Apport de 10 % et dette initiale | aucun : `Prix` n'a pas de minimum (`git grep -n "apport\|minimum" src/data/schemas/grammaire/etablissement.ts` sans écho de règle) | à naître | M |
| 3 | Associés (Entreprise à plusieurs héros) | `Tenant` (union à un seul tenant), `changerDeTenant` (§2.3) | un seul tenant par nœud | M |
| 4 | Une Entreprise par personnage | aucun : aucune Condition/garde de cardinalité par héros | dépend de 3 | S |
| 5 | Sources de revenu | `gagnerLesRevenus` / `statusIncome(tier, standing)` / `voiesDeGain` (§2.5) | `apporte.offres` à créer côté revenu ; le tableau « revenu par niveau » de chaque gabarit n'a pas de champ | L |
| 6 | Dette, créancier | `Favor` (mineure/majeure/importante) et `owedTo: string` (§2.4) | `owedTo` est une chaîne libre (17 lignes) ; aucun solde ni créancier-faction | M |
| 7 | Intérêts à la clôture | `cloreLInterlude` avant le débit des `gaspillages` (`interludeFlow.ts:1523`) (§2.5) | aucun intérêt composé ni échéance | M |
| 8 | Impayés en trois paliers (Faveur, saisie) | `favorFlow.ts`, `gages.ts` (§2.4, §2.5) | aucune saisie d'établissement | M |
| 9 | Expansion (quatre niveaux) | `developper` / `offreQuiDeveloppe` + prérequis + activité (§2.2) | prérequis « dette = 0 » absent | M |
| 10 | Condition `niveau` | `Condition` `niveau` (§2.2) | à vérifier cas par cas ; extension de portée | S |
| 11 | Table d'événements d100 (33 lignes) | `effectTables` / `remplace.quand` / `tableDuHeros` (§2.6) | choix par héros, ~55-60 lignes par sorte, exclusions de *Criminal Gang* | L |
| 12 | *Looming Bankruptcy*, rupture, rachat | `suspendu` stocké (§2.6) et `developper sens:-1` | dette qui survit à l'Entreprise | M |
| 13 | Dix gabarits en données | sortes à `niveaux[]` (§2.1) | règles spéciales (seuils « investi ≥ X », Talents sur place, +20) ; 40 niveaux | L |
| 14 | Organisations territoriales | `Faction.sorte` / `niveau` / `chef` (§2.3) | `fonder` d'organisation absent | L |
| 15 | `etendue` / `terreTenue` | région (§2.8) | cités par le plan, absents du code ; écrivain d'éditeur | M |
| 16 | *Courier Service* : bonus de voyage | `skillMod` (§2.9) | pas de portée (voyage) | M |
| 17 | *Noble Estate* l.25, l.49, l.53 | Talent `noblesse` (§2.7), tenure de région (§2.8) | une région n'est pas un tenant joué | S/M |
| 18 | Créancier d'exemple (ADE3 20) | données de faction (§2.3) | donnée seule | S |
| 19 | *Criminal Gang* | #5482 | frontière à coordonner (§2.10) | S |

### Découpage proposé (proposition à trancher par l'orchestrateur)

1. **L6a Dette** (lignes 2, 6, 7, 8, 18) : preuve de fin = test de clôture d'interlude qui capitalise l'intérêt, puis un impayé qui lève la Faveur du palier suivant, et `npm run typecheck` complet vert.
2. **L6b Établissements bâtis et Expansion** (1, 9, 10, 3, 4) : preuve = un héros fonde une sorte ADE3 à l'apport minimal, l'Expansion se refuse tant que la dette n'est pas nulle.
3. **L6c Sources de revenu** (5) : preuve = `gagnerLesRevenus` lit le revenu du niveau atteint, test par gabarit.
4. **L6d Événements et niveau suspendu** (11, 12) : preuve = table remplaçante jouée par `tableDuHeros`, *Looming Bankruptcy* suspend puis rétablit.
5. **L6e Région** (15, 17) : preuve = `terreTenue` / `etendue` lus par le rendu et écrits par l'éditeur.
6. **L6f Organisations** (14, 16, 19) : preuve = `fonder` d'une organisation et son niveau ; borne avec #5482 consignée.
7. **L6g Règles spéciales par gabarit** (13) : preuve = test par gabarit des seuils et bonus.

Ordre de dépendance : a → b → c → d ; e, f, g après b.

## 4. Non couvert

- L'Atlas `docs/raw/4e/entreprises.md` n'est pas audité en entier ; les sections *Crafting Workshop*, *Troupe* et *Publishing* ne sont relues qu'en partie.
- Mécanismes d'ajout de Talent (`grantTalent`, Talents de carrière) non inventoriés.
- Écrivains d'éditeur des nouveaux champs non vérifiés.
- Hôtes Godot (`hotes/`) non lus.
- Flux de l'Étape 5 de création non lu en profondeur.
- Diff de `chantier/5480` lu sur les fichiers clés seulement (pas les 111 fichiers). `apportAtteint` n'existe que sur `chantier/5480`, pas sur `origin/main`.
- Conversion 1 co = 20 s = 240 d non revérifiée au LDB.
- Les `docs/` générés reflètent l'état de `chantier/5480` (index-moteur, vocabulaire).

## 5. Poison rencontré (non corrigé)

- `docs/plans/2026-12-01-lieu-unique.md:186` : « Domaines disjoints » périmé.
- `docs/plans/2026-12-01-lieu-unique.md:360` : `Region.tenue` du plan face à `tenant` / `presences` du code ; `terreTenue` et `etendue` listés mais absents.
- `src/noyau/favorFlow.ts:1-9, 37-39, 61-67, 84-88` : commentaires qui paraphrasent la règle.
- Anomalies de la Source : §1.10.
