# Atlas RAW — Hors-la-loi et chasseurs de primes (Deft Steps, Light Fingers)

> Référentiel **autosuffisant** des règles du cœur **4e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> ⚠️ Agent-généré + vérifié (passe adversariale). Chaque champ **Implémente** référence
> le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Hors-la-loi : devenir proscrit, être reconnu, être gracié](#hors-la-loi--devenir-proscrit-être-reconnu-être-gracié)
- [Rejoindre une bande de hors-la-loi](#rejoindre-une-bande-de-hors-la-loi)
- [Embuscade et vol de grand chemin](#embuscade-et-vol-de-grand-chemin)
- [Revenus du hors-la-loi et leurs complications](#revenus-du-hors-la-loi-et-leurs-complications)
- [Former une bande de hors-la-loi (Outlaw Chief)](#former-une-bande-de-hors-la-loi-outlaw-chief)
- [Bâtir un fief hors-la-loi (Bandit King)](#bâtir-un-fief-hors-la-loi-bandit-king)
- [Traits des hors-la-loi et de leurs chefs (tables)](#traits-des-hors-la-loi-et-de-leurs-chefs-tables)
- [Profils : Outlaw et Outlaw Chief](#profils--outlaw-et-outlaw-chief)
- [Avis de recherche nommés : Pel, Red Gertrude, Hans the Smith](#avis-de-recherche-nommés--pel-red-gertrude-hans-the-smith)
- [Mandats, avis de recherche et conflits de juridiction](#mandats-avis-de-recherche-et-conflits-de-juridiction)
- [Conditions de récompense](#conditions-de-récompense)
- [Chasseurs de primes professionnels (Niveaux de la Carrière)](#chasseurs-de-primes-professionnels-niveaux-de-la-carrière)
- [Traquer un hors-la-loi](#traquer-un-hors-la-loi)
- [Capturer un hors-la-loi](#capturer-un-hors-la-loi)
- [Tuer un hors-la-loi](#tuer-un-hors-la-loi)
- [Guildes, équipes et chasseurs rivaux](#guildes-équipes-et-chasseurs-rivaux)
- [Profil : chasseur de primes typique](#profil--chasseur-de-primes-typique)
- [Mandats aléatoires (table d10)](#mandats-aléatoires-table-d10)
- [Brunner : mandats supplémentaires et némésis](#brunner--mandats-supplémentaires-et-némésis)

---

## Hors-la-loi : devenir proscrit, être reconnu, être gracié

**Source :** DSLF 097 l.3-17

*Deft Steps, Light Fingers* (DSLF) est un livre VO, autorisé comme source d'un système absent de la VF ; ses citations restent en anglais, sans traduction. La section ouvre au folio 99, dans le chapitre *Laws, Outlaws, and Bounty Hunters* (folio 90, DSLF 082 l.3).

**Qui est hors-la-loi.** Fuir une accusation ou s'échapper après une condamnation suffit ; impôts et dettes impayés aussi (DSLF 097 l.5) :

> « Many outlaws in the Empire are fugitives, evading justice when accused of a crime, or escaping after being convicted. Failure to pay taxes or debts can also lead to this fate » — DSLF 097 l.5

Un noble peut proscrire un résident de son fief, et renvoie d'ordinaire l'affaire au tribunal le plus proche (DSLF 097 l.7).

**Qui poursuit.** Le Guet ne poursuit pas hors des murs, et les patrouilleurs routiers s'en tiennent d'ordinaire aux affiches (DSLF 097 l.7) :

> « Watch sergeants aren't concerned with pursuing convicts beyond the city walls, and road wardens usually consider their job done after wanted bills are posted. » — DSLF 097 l.7

> « Fugitives are rarely caught, unless the victim or their family can afford to hire a competent bounty hunter. » — DSLF 097 l.7

**Grâce.** Trois voies : un procès et l'acquittement, l'Empereur, un Comte Électeur dans sa province (DSLF 097 l.9) :

> « Outlaws can be pardoned by reporting for trial and being found not guilty. The Emperor can grant pardons to any citizen of Sigmar's lands, and Elector Counts are empowered to pardon outlaws within their provinces. » — DSLF 097 l.9

**Portée de la menace.** Elle dépend de la portée des forces de l'ordre et de la richesse ou du rang des victimes (DSLF 097 l.13).

**Être reconnu.** De retour sur les lieux de ses crimes, un Test opposé par jour ; le livre ne dit pas quel camp jette laquelle des deux Compétences, l'ordre *Stealth/Perception* désigne le hors-la-loi puis l'observateur (DSLF 097 l.17) :

> « When returning to a location where an outlaw (allegedly) committed their crimes, make an **Opposed Challenging (+0) Stealth/Perception** Test each day. If this is failed, they have been recognised and the GM can decide the consequences of this. » — DSLF 097 l.17

Le livre laisse donc au MJ l'effet de l'échec : le Guet prévenu, ou de vieux amis (DSLF 097 l.17). Déguisement et nouvelle identité diminuent le risque, sans valeur chiffrée (DSLF 097 l.15).

**Implémente :** [État calculé](../implemente.generated.md#4ehors-la-loihors-la-loi-devenir-proscrit-etre-reconnu-etre-gracie)

---

## Rejoindre une bande de hors-la-loi

**Source :** DSLF 098 l.3-15

### Règle

#### La bande › La rejoindre

1. **Écoute les ragots** des villages perdus. (DSLF 098 l.5)
2. **Fais tes preuves**, avec des crimes graves si on ne te connaît pas. On te tatoue ou te marque parfois. (DSLF 098 l.5)
3. **Partage le butin.** Le chef en prend plus. (DSLF 098 l.7)

### Preuves

**La trouver.** Le ragot des villages reculés est le point de départ ; aucune Difficulté n'est donnée (DSLF 098 l.5) :

> « Finding an outlaw band is hard if they are worth joining! Sharing gossip with villagers in remote areas is a good place to start. » — DSLF 098 l.5

**Être admis.** Sans notoriété, une initiation (DSLF 098 l.5) :

> « If you aren't particularly notorious, you'll face an initiation to prove you're not a spy – usually this involves committing serious crimes, and sometimes receiving a distinctive tattoo or branding. » — DSLF 098 l.5

**Règles de la bande.** Le butin se partage, le chef en reçoit une plus grande part, sans fraction chiffrée (DSLF 098 l.7) :

> « In principle, spoils from banditry are to be shared, with the chief receiving a larger share. » — DSLF 098 l.7

Les recrues sont examinées (maladie, mutation) ; les mutants sont parfois tolérés, les sorciers souvent écartés, et le passé criminel comme les primes en cours se déclarent (DSLF 098 l.9).

**Justiciers.** L'encadré *Vigilante Outlaws* décrit les dissidents proscrits et leurs appuis villageois, sans mécanique (DSLF 098 l.11-15).

**Implémente :** [État calculé](../implemente.generated.md#4ehors-la-loirejoindre-une-bande-de-hors-la-loi)

---

## Embuscade et vol de grand chemin

**Source :** DSLF 099 l.3-21 ; AU2 53 l.94

**La présence militaire les raréfie.** Au duché de Roche Noire :

> « Compte tenu de la présence militaire, les bandits humains sont plutôt rares » — `AU2 53 l.94`

### Règle

#### Sur la route › Tendre une embuscade

**Discrétion opposée à la Perception**, Intermédiaire (+0) : la pire des bandits contre la meilleure des voyageurs. (DSLF 099 l.9)

**Barrer la route** : Test de Piégeage Intermédiaire (+0), opposé à Chevaucher ou Conduite d'attelage. Un voyageur qui a vu l'embuscade a +2 DR. (DSLF 099 l.9)

#### Sur la route › La bourse ou la vie

**Test d'Intimidation opposé au Calme.** Réussi, il donne sa bourse, et un objet de plus par DR. (DSLF 099 l.19)

**Contre un Personnage joueur**, on ne le vole pas ainsi : il a Peur. (DSLF 099 l.21)

### Preuves

**Embuscade.** Test opposé de Perception contre Discrétion, la meilleure des voyageurs contre la pire des bandits (DSLF 099 l.9) :

> « Targets can spot bandits before they're waylaid by making an **Opposed Challenging (+0) Perception/ Stealth** Test. Pit the highest Perception skill among travellers against the bandits' lowest Stealth. » — DSLF 099 l.9

**Barrage.** Test opposé de *Set Trap* contre *Ride* ou *Drive* ; avoir vu l'embuscade donne +2 DR pour éviter le piège (DSLF 099 l.9) :

> « Roadblock traps are resolved with an Opposed **Challenging (+0) Set Trap/Ride** or **Drive** Test between the bandits' Set Trap skill and the travellers' Ride or Drive skill (as appropriate). Travellers who managed to spot the ambush receive + 2 SL to any subsequent tests to evade traps. » — DSLF 099 l.9

**Détroussement.** Intimidation opposée au Calme ; la bourse sur une Réussite, un objet de plus par DR supplémentaire (DSLF 099 l.19) :

> « Threatening someone into handing over their money requires an Intimidate Test opposed by their Cool skill. As a rough guideline, the target hands over their purse on a success {insert reference to the purse table} and an additional item for further SLs. » — DSLF 099 l.19

Le texte porte à cet endroit un renvoi resté en accolades vers la table des bourses (*{insert reference to the purse table}*, DSLF 099 l.19).

**Contre un Personnage joueur**, l'Intimidation cause la Peur et ne détrousse pas (DSLF 099 l.21) :

> « Player Characters aren't robbed in this way; instead the bandits' Intimidate skill causes Fear (**WFRP**, page 190). » — DSLF 099 l.21

**Implémente :** [État calculé](../implemente.generated.md#4ehors-la-loiembuscade-et-vol-de-grand-chemin)

---

## Revenus du hors-la-loi et leurs complications

**Source :** DSLF 099 l.23-39

### Règle

#### Sur la route › Tes Revenus

**Avec l'Activité *Revenus***, prends l'argent. Tu peux aussi lancer 1d10 : (DSLF 099 l.25-28)

| 1d10 | Ce qui se passe |
|---|---|
| 1 | Un des tiens est blessé ou tué. Si tu es chef, c'est un de tes hommes |
| 2 | Une patrouille rôde : orques, elfes ou patrouilleurs. Chasse-la, ou change de camp avant tes prochains *Revenus* |
| 3–4 | Tu te caches dans les bois : aucune autre Activité |
| 5–6 | Une trouvaille : 1 jet au contenu d'une bourse |
| 7–8 | Un roi des bandits veut sa part, ou il attaquera |
| 9 | Un chasseur de primes a ton mandat. Il te trouve avant le prochain intermède |
| 10 | Deux jets au contenu d'une bourse |

(DSLF 099 l.32-39)

### Preuves

À chaque Activité *Income*, le hors-la-loi choisit entre l'argent seul et l'argent suivi d'un jet sur la table (DSLF 099 l.25-28) :

> « Take the money as normal and roll on the following table to determine if a further consequence results from their banditry. » — DSLF 099 l.28

| | OUTLAW INCOME ENDEAVOUR COMPLICATIONS |
|-------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| D10 | Result |
| 1 | Bandit Casualty. One of your fellow Outlaws is slain or badly hurt in the operation. If you are merely a Brigand or Outlaw this has no effect, but if you are an Ourlaw Chief or Bandit King it means a henchman has been hurt, caught, or slain. |
| 2 | Dangerous Neighbours. During your activities you hear of a group patrolling near your camp. These could be roving Orcs, a band of Elves seeking to protect the forest, or a determined Road Warden patrol. If this group isn't dealt with you must move on and set up somewhere new before you can take more Income Endeavours. |
| 3 – 4 | Fugitive in the Woods. You perform the Income Endeavour, but to escape with your earnings you must spend time hiding out in the wilds of the Old World until the heat dies down. You may not partake in any other Endeavours during this period of Downtime. |
| 5 – 6 | Lucky Find. In addition to securing your usual income you make an extra find. Roll once on the The Contents of a Purse Table on page 28. |
| 7 – 8 | Bandit King Takes Notice. Word of the Outlaw's activities reaches the ear of a local Bandit King. This individual desires favours or financial contributions. If they aren't paid off they may lead their forces against any bandit gang who operates in their area. |
| 9 | Bounty Hunter. A Bounty Hunter has taken up a warrant to bring you to justice, dead or alive. This hunter must be faced before the next period of Downtime. The GM could introduce them into the adventure at some point, making dealing with them an integral part of the plot. If they wish, the hunter could be faced by the outlaw Character alone before resolving events in the next period of Downtime. |
| 10 | Stand and Deliver. In addition to making your usual income you lift a couple of interesting items. Roll twice on the The Contents of a Purse Table on page 28. |

La table des bourses que citent les résultats 5-6 et 10 est au folio 28 (DSLF 099 l.36, l.39). Le résultat 9 est la seule règle du livre qui lance un chasseur de primes contre un Personnage (DSLF 099 l.38). L'encadré *Price of Infamy* y ajoute Brunner, sans règle chiffrée : [Brunner](#brunner--mandats-supplémentaires-et-némésis).

**Implémente :** [État calculé](../implemente.generated.md#4ehors-la-loirevenus-du-hors-la-loi-et-leurs-complications)

---

## Former une bande de hors-la-loi (Outlaw Chief)

**Source :** DSLF 099 l.41-61

### Règle

#### La bande › Former la tienne

**Pour devenir chef de hors-la-loi**, le 3e niveau de la Carrière, il te faut au moins 2 hors-la-loi avec toi. (DSLF 099 l.43)

- **Un bon camp et des vivres** : +2 DR à tes Tests de Commandement. (DSLF 099 l.51)
- **Peu de vols, ou un chef absent** : ils en cherchent un autre. (DSLF 099 l.45)

### Preuves

**Niveau 3 de la Carrière *Outlaw*.** Il exige une bande, chef compris trois hors-la-loi au moins (DSLF 099 l.43) :

> « To achieve Tier 3 of the Outlaw career (Outlaw Chief ), the character must form a band of outlaws. At a minimum, two outlaws in addition to the chief are needed to constitute a band. » — DSLF 099 l.43

Les recrues sont des Personnages de la campagne ou des PNJ tirés aux tables du folio 102 (DSLF 099 l.43).

**Tenir la bande.** Sans vols réguliers ni meneur, la bande cherche un autre chef (DSLF 099 l.45) :

> « Outlaws expect their chief to orchestrate regular robberies, and if a band is left without leadership they may find a new chief. » — DSLF 099 l.45

**Camp.** Un bon camp et des vivres assurés valent +2 DR aux Tests de Commandement du chef (DSLF 099 l.51) :

> « A good quality camp and stable food supply can improve the outlaw chief 's Leadership tests by +2 SL. » — DSLF 099 l.51

**Règles.** Les interdits de Ranald font une bonne base (DSLF 099 l.47).

**Défaut du texte.** Le titre de la section est amputé et mêlé au corps : le titre de la ligne 41 se réduit à *and*, et *Forming an Outlaw B* est collé au milieu de la ligne 51 (DSLF 099 l.41, l.51) ; la première phrase de la ligne 51 termine l'encadré *Outlaws & Ranald* (DSLF 099 l.61).

**Implémente :** [État calculé](../implemente.generated.md#4ehors-la-loiformer-une-bande-de-hors-la-loi-outlaw-chief)

---

## Bâtir un fief hors-la-loi (Bandit King)

**Source :** DSLF 100 l.3-13

### Règle

#### La bande › Devenir roi des bandits

**Au 4e niveau de la Carrière**, il te faut au moins 2 bandes et un repaire solide : un fortin, des ruines ou des grottes. (DSLF 100 l.5)

Tes chefs ont leurs propres buts. L'un d'eux peut partir ou prendre ta place. (DSLF 100 l.9-11)

### Preuves

**Niveau 4 de la Carrière *Outlaw*.** Deux bandes au moins et un Repaire (DSLF 100 l.5) :

> « To reach Tier 4 of the Outlaw career (Bandit King), a Character must establish a 'Fiefdom' of outlaw bands. A minimum of two bands is required to constitute a fiefdom. Bandit Kings also require a Lair, which can be anything from a fortified trading post to ruins or caverns, but must be more permanent than a regular camp. » — DSLF 100 l.5

**Loyauté.** Les chefs ralliés ont leurs propres mobiles et peuvent partir ou usurper ; le livre ne chiffre ni Test ni échéance (DSLF 100 l.9-11).

**Menaces.** Au-delà des chasseurs de primes et des patrouilleurs : hommes-bêtes, monstres, gobelins des forêts (DSLF 100 l.13).

**Implémente :** [État calculé](../implemente.generated.md#4ehors-la-loibatir-un-fief-hors-la-loi-bandit-king)

---

## Traits des hors-la-loi et de leurs chefs (tables)

**Source :** DSLF 100 l.15-34, DSLF 100 l.68-81

### Règle

#### La bande › Tirer un hors-la-loi

**Lance trois fois 1d10**, une fois par tableau. (DSLF 100 l.17-19)

| 1d10 | Son caractère |
|---|---|
| 1 | Secret : il parle peu |
| 2 | Idéaliste, avec des idées peu réalistes |
| 3 | Charmeur, souvent par intérêt |
| 4 | Fourbe : toujours un plan, parfois contre les siens |
| 5 | Débrouillard, avec des amis hors de la bande |
| 6 | Loyal : il dit tout au chef |
| 7 | Paranoïaque : il dort avec une dague |
| 8 | Égoïste : il dispute les parts |
| 9 | Grossier : il fâche les villageois |
| 10 | Violent : il s'emporte vite |

(DSLF 100 l.21-34)

| 1d10 | Ce qu'il veut |
|---|---|
| 1 | Survivre |
| 2 | S'enrichir |
| 3 | Le frisson |
| 4 | La liberté |
| 5 | Des camarades |
| 6 | Boire, casser, s'amuser |
| 7 | Être célèbre |
| 8 | Être gracié, ou se venger |
| 9 | Devenir chef |
| 10 | Un sombre secret : mutant, sorcier, hérétique ou nécromant |

(DSLF 100 l.21-34)

| 1d10 | Son crime |
|---|---|
| 1 | Absent à son procès. Relance pour le crime d'origine |
| 2 | Impôts impayés |
| 3 | Dettes impayées |
| 4 | Un vol de plus de 50 CO, ou beaucoup de petits |
| 5 | Meurtre. S'il ressort, plusieurs |
| 6 | Incendie. S'il ressort, plusieurs |
| 7 | Blasphème |
| 8 | Hérésie |
| 9 | Corps volés, enlèvement ou cannibalisme |
| 10 | Une mutation ou de la sorcellerie |

(DSLF 100 l.21-34)

**Très connu** : relance son crime deux fois ou plus. (DSLF 100 l.19)

#### La bande › Tirer un chef et sa bande

**Lance trois fois 1d10**, une fois par tableau. (DSLF 100 l.17-19)

| 1d10 | On dit de lui |
|---|---|
| 1 | Prudent : il évite les cibles armées |
| 2 | Audacieux : il vole en plein jour |
| 3 | Insaisissable : son camp bouge |
| 4 | Protégé par un noble |
| 5 | Aimé des paysans, parfois du Guet |
| 6 | Dépensier : fêtes et luxe |
| 7 | Imprudent : il laisse des traces |
| 8 | Strict : un camp bien tenu |
| 9 | Cruel : il tue pour l'exemple |
| 10 | Lié à un sorcier ou au Chaos. Sa bande est un culte |

(DSLF 100 l.68-81)

| 1d10 | Son but |
|---|---|
| 1 | Se retirer riche |
| 2 | Ne jamais être pris vivant |
| 3 | Seulement de gros coups |
| 4 | Contrebande, racket, escroquerie |
| 5 | Soulever les paysans contre les nobles |
| 6 | Agrandir et fortifier son camp |
| 7 | Entrer dans la légende |
| 8 | Devenir roi des bandits |
| 9 | Semer la peur |
| 10 | Plaire à un dieu du Chaos, ou vivre à jamais par la nécromancie |

(DSLF 100 l.68-81)

| 1d10 | Sa bande |
|---|---|
| 1 | Des jeunes, vite mis en fuite |
| 2 | Des voyous qui se disputent |
| 3 | Des rusés : embuscades et signes secrets |
| 4 | De joyeux amis |
| 5 | Des pillards qui brûlent les fermes |
| 6 | Des voleurs polis, seulement contre les riches |
| 7 | Des rôdeurs d'auberges |
| 8 | Des escrocs à fausse identité |
| 9 | Des maraudeurs qui volent tout le monde |
| 10 | Des égorgeurs, sans témoins |

(DSLF 100 l.68-81)

### Preuves

Une bande ou un fief se peuple aux deux tables ; pour un criminel notoire, la colonne *Crime* se tire deux fois ou plus (DSLF 100 l.17-19).

**Hors-la-loi** (DSLF 100 l.21-34) :

| d10 | Personality | Motive | Crime |
|-----|----------------------------------------------------------------------------------|-------------------------------------------------------------------------------|--------------------------------------------------------------------------------|
| 1 | Furtive: Quiet and solitary, holding their cards close to their chest. | Basic Survival: Food, shelter, and sanctuary from the law. | Contempt of Court: Failure to appear for trial, roll again for original crime. |
| 2 | Idealistic: Opinionated and outspoken, but their ideas are rarely realistic. | Wealth: Gold & silver coin, jewellery, anything that can be sold for value. | Tax Evasion: Failure to pay taxes to the local noble or city council. |
| 3 | Charming: Friendly and sociable, usually to acquire something they want. | Excitement: Danger and thrill of the chase, and narrow escapes from the law. | Debt Evasion: Failure to repay debt to a bank, business, or moneylender. |
| 4 | Conniving: Always has a new scheme, and often tricks other outlaws in the band. | Freedom: Wanderlust and a lack of responsibilities. Sleeping under the stars. | Theft: Major robbery (over 50 GC) or a string of petty thefts. |
| 5 | Resourceful: Has a solution for every problem. Useful contacts outside the band. | Camaraderie: Campfire jokes and stories, to escape from the loneliness. | Murder: Killing in cold blood. If rolled again, it was multiple murders. |
| 6 | Loyal: Reports all rule breaches to the chief, good candidate for lieutenant. | Wantonness: Alcohol, drugs, vandalism, or indulgences of the flesh. | Arson: Burning down buildings. If rolled again, it was serial arson. |
| 7 | Paranoid: Trusts nobody. Sleeps with one eye open and a dagger in hand. | Notoriety: Local or regional infamy, often appearing on wanted posters. | Major Blasphemy: Impious speech or action drawing the wrath of the gods. |
| 8 | Selfish: Disobedient or unreliable on jobs. Argues over loot sharing. | Vindication: Pardon by courts or revenge against judge, noble, or accuser. | Heresy: Speaking false of the gods or clergy publicly and for personal gain. |
| 9 | Uncouth: Dirty, vulgar, or unmannered. Causes problems with civilians. | Aspirant Chief: Usurp the chief or become chief of a new outlaw band. | Perversion: Action belying corruption: bodysnatching, kidnapping, cannibalism. |
| 10 | Violent: Has anger or trauma issues. Snaps easily and uses excessive force. | Dark Secret: Undercover mutant, witch, heretic, necromancer, or sorcerer. | Mark of Chaos: Physical mutation or evidence of witchery. |

**Chef hors-la-loi** (DSLF 100 l.68-81) :

| d10 | Reputation | Goal | Outlaw Band |
|-----|---------------------------------------------------------------------------------|----------------------------------------------------------------------------------|------------------------------------------------------------------------------|
| 1 | Cautious: Avoids heavily armed targets, plans for every contingency. | Retirement: Accumulate enough money to leave the criminal life. | Petty Hooligans: Young and inexperienced. Easily routed. |
| 2 | Daring: Puts themself at risk, with daylight robberies on hard targets. | Avoid Capture: Evade the authorities. Death before surrender. | Squabbling Crooks: No cohesion. Squabbles more than it robs. |
| 3 | Elusive: Escapes the law with ease. Camp is well hidden and mobile. | Grand Larceny: Perform only the biggest heists. No minor robberies. | Sneaky Brigands: Clever ambush tactics. Uses secret signs and decoys. |
| 4 | Connected: Legal immunity through a deal with a noble. | Organised Crime: Pursue ventures in smuggling, racketeering or fraud. | Jolly Companions: Jokes and merriment, members are friends. |
| 5 | Popular: Well-liked by outlaws, local peasantry, or even law enforcement. | Political Resistance: Fight the ruling nobles, rouse a peasant revolt. | Fearsome Raiders: Loots and burns farms and takes hostages. |
| 6 | Extravagant: Throws lavish feasts and parties, and spends loot on luxuries. | Build Camp: Fortify and expand their camp to a colony, establish a forest haven. | Gentleman Robbers: Non-violent highwaymen. Only steals from rich travellers. |
| 7 | Reckless: Leaves tracks or evidence, outlaws are frequently arrested. | Legendary Status: Build a legacy that lasts for generations. | Shady Hoodlums: Loiters around inns and taverns staking out targets. |
| 8 | Disciplined: Imposes strict rules. Monitors loot closely and runs a tight camp. | Rule Fiefdom: Become a bandit king, by usurping a king or claiming new turf. | Crafty Swindlers: Uses fake identities for heists or confidence scams. |
| 9 | Ruthless: Often resorts to murder. Kills their followers to set examples. | Spread Mayhem: Disrupt the peace. Revel in victims' fear and despair. | Roving Marauders: Travels the wilds robbing anyone they find. |
| 10 | Dark Bargain: Deals with sorcery or ruinous powers. Band is a cult. | Dark Purpose: Win favour of a Chaos god or immortality by necromancy. | Hardened Cutthroats: Kills innocents to avoid leaving witnesses. |

**Implémente :** [État calculé](../implemente.generated.md#4ehors-la-loitraits-des-hors-la-loi-et-de-leurs-chefs-tables)

---

## Profils : Outlaw et Outlaw Chief

**Source :** DSLF 100 l.36-66

**Outlaw**, Brass 2 (DSLF 100 l.36-50) :

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W |
|---|----|----|----|----|----|----|-----|-----|----|-----|----|
| 4 | 45 | 40 | 40 | 45 | 30 | 30 | 30 | 35 | 30 | 30 | 15 |

> « **Traits:** Armour 3 (7), Ranged (Bow) +7 (50), Weapon (Dagger) +6, Weapon (Sworde) +8 » — DSLF 100 l.44

> « **Skills:** Animal Care 38, Athletics 40, Charm 33, Cool 45, Consume Alcohol 55, Dodge 35, Endurance 55, Gamble 45, Gossip 33, Heal 40, Intimidate 50, Lore (Local) 40, Melee (Basic) 60, Outdoor Survival 45, Perception 35, Ranged (Bow) 48, Stealth (Rural) 35 » — DSLF 100 l.46

Talents : Marksman, Rover, Savvy, Trapper, Very Resilient, Warrior Born (DSLF 100 l.48).

> « **Trappings:** Bedroll, Bow with 10 Arrows, Clothing, Dagger, Hood, Leather Jerkin, Pouch containing 20 Pennies, Shield, Sling Bag containing 2 Candles and 5 Matches, Sword, Tent, Tinderbox » — DSLF 100 l.50

**Outlaw Chief**, Brass 4 (DSLF 100 l.52-66) :

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W |
|---|----|----|----|----|----|----|-----|-----|----|-----|----|
| 4 | 50 | 45 | 45 | 50 | 35 | 30 | 30 | 35 | 30 | 30 | 15 |

> « **Traits:** Armour 5 (10), Ranged (Bow) +7 (50), Weapon (Dagger) +6, Weapon (Sworde) +8 » — DSLF 100 l.60

> « **Skills:** Animal Care 38, Athletics 45, Charm 33, Cool 50, Consume Alcohol 65, Dodge 40, Endurance 65, Gamble 50, Gossip 38, Heal 45, Intimidate 60, Intuition 40, Leadership 35, Lore (Local) 45, Melee (Basic) 70, Outdoor Survival 50, Perception 45, Ranged (Bow) 57, Ride (Horse) 35, Stealth (Rural) 40 » — DSLF 100 l.62

Talents : Marksman, Rover, Savvy, Trapper, Very Resilient, Warrior Born (DSLF 100 l.64).

> « **Trappings:** Band of Outlaws, Bedroll, Bow with 10 Arrows, Clothing, Dagger, Helmet, Hood, Leather Jerkin, Pouch containing 40 Pennies, Riding Horse with Saddle and Tack, Sleeved Mail Shirt, Shield, Sling Bag containing 2 Candles and 5 Matches, Sword, Tent, Tinderbox » — DSLF 100 l.66

Défaut du texte : *Sworde* pour *Sword* aux deux lignes de Traits (DSLF 100 l.44, l.60).

**Implémente :** [État calculé](../implemente.generated.md#4ehors-la-loiprofils-outlaw-et-outlaw-chief)

---

## Avis de recherche nommés : Pel, Red Gertrude, Hans the Smith

**Source :** DSLF 100 l.83-111

Trois accroches de scénario, sans profil ni Test :

| Recherché | Lieu | Récompense | Réf |
|---|---|---|---|
| Pel of the Furdienst | marais entre Altdorf et Carroburg | 150 GC | DSLF 100 l.85-91 |
| Red Gertrude | Reikwald, évadée de Mundsen Keep (Altdorf) | 300 GC | DSLF 100 l.95-103 |
| Hans the Smith, vivant | Reikwald, recherché à Mackendorf | 40 GC | DSLF 100 l.107-111 |

Contradiction interne : le texte de Pel dit 100 couronnes, l'affiche 150 (DSLF 100 l.87, l.91) :

> « The reward for Pel's capture has grown to 100 Gold Crowns » — DSLF 100 l.87

La suite du folio 105, *Bertrand the Brigand*, est un conte sans règle (DSLF 100 l.113-129).

**Implémente :** [État calculé](../implemente.generated.md#4ehors-la-loiavis-de-recherche-nommes-pel-red-gertrude-hans-the-smith)

---

## Mandats, avis de recherche et conflits de juridiction

**Source :** DSLF 101 l.3-5, DSLF 102 l.3-17

### Règle

#### Les mandats › Qui peut chasser

**Tout le monde**, sans licence. Un juge ou un noble donne le mandat, à un chasseur ou par affiche pour tous. (DSLF 101 l.5, DSLF 102 l.5-9)

- **Se tromper de personne** est un crime. (DSLF 102 l.9)
- **Deux mandats pour le même homme** : l'Empire passe avant la province, la province avant l'armée et la ville. (DSLF 102 l.15)
- **Un gobelin, un mutant ou un homme-bête** rapporte souvent une petite prime fixe. (DSLF 102 l.5)

### Preuves

**Qui peut chasser.** N'importe qui, sans licence ni guilde (DSLF 101 l.5) :

> « In the Empire anyone can take on a bounty contract. No licence or guild membership is needed » — DSLF 101 l.5

**Qui émet.** Magistrats et nobles ; il existe des primes permanentes, plus petites, pour gobelins, mutants et hommes-bêtes (DSLF 102 l.5) :

> « Warrants for the arrest of outlaws are issued by magistrates or nobles. There may also be standing rewards for the slaying of any Goblins, Mutants, or Beastmen though these tend to be for smaller amounts. » — DSLF 102 l.5

**Deux formes.** Le contrat confié à un chasseur, que des rivaux peuvent se disputer aux enchères, seuls ou en groupe, et l'avis affiché, ouvert à tous (DSLF 102 l.5-9) :

> « Warrants can either be given as private contracts to specific bounty hunters or posted in town squares for public viewing. » — DSLF 102 l.5

> « General bounties listed on wanted posters can be claimed by anyone. » — DSLF 102 l.9

Se tromper de personne sur un avis général est illégal (DSLF 102 l.9) :

> « Capturing or killing the wrong person is illegal when pursuing general warrants » — DSLF 102 l.9

**Juridictions.** Le mandat impérial prime le provincial ; les mandats militaires et civils viennent après, sauf la cour militaire impériale, qui prime les cours provinciales (DSLF 102 l.15) :

> « Warrants issued by Imperial courts take legal precedence over warrants from Provincial courts. Military and Civil court warrants generally receive lower precedence, although the Imperial Military Court outranks Provincial courts on warrant authority. » — DSLF 102 l.15

**Répurgateurs.** Ils peuvent se réclamer d'un rang impérial ; le chasseur qui a arrêté le premier peut négocier la remise contre un témoignage écrit, preuve suffisante pour une récompense de mort (DSLF 102 l.17).

**Implémente :** [État calculé](../implemente.generated.md#4ehors-la-loimandats-avis-de-recherche-et-conflits-de-juridiction)

---

## Conditions de récompense

**Source :** DSLF 102 l.19-27

### Règle

#### Les mandats › Toucher la prime

- **Vivant** : le tuer peut être un meurtre. (DSLF 102 l.21)
- **Mort ou vif** : vivant paie souvent mieux. (DSLF 102 l.23)
- **Mort** : rapporte sa tête, reconnaissable. Abîmée, il faut le corps. Sans corps, de bons témoins. (DSLF 102 l.25)
- **Renseigner ou guider** les patrouilleurs suffit parfois. (DSLF 102 l.27)

### Preuves

La prime n'est due que si les conditions du mandat sont remplies (DSLF 102 l.21) :

> « Bounties are only paid if the warrant conditions are met. » — DSLF 102 l.21

**Vivant.** Tuer un proscrit recherché vivant peut valoir une accusation de meurtre et ternit la réputation (DSLF 102 l.21) :

> « Killing outlaws who are wanted alive can result in being charged with murder. » — DSLF 102 l.21

**Mort ou vif.** La prime est le plus souvent plus haute pour un vivant, sans rapport chiffré (DSLF 102 l.23) :

> « In most cases, the reward for capturing outlaws alive is higher » — DSLF 102 l.23

**Mort.** La tête, assez intacte pour être reconnue ; défigurée, le corps et ses marques ; détruit, des témoins crédibles (DSLF 102 l.25) :

> « Collecting rewards on dead outlaws requires turning in their heads. These must be sufficiently intact to enable identification by witnesses. If the face was mutilated, then the corpse must be inspected for distinguishing marks. If the body was destroyed the bounty is only awarded if the death was observed by credible witnesses. » — DSLF 102 l.25

**Pisteur ou informateur.** Un mandat peut ne demander que de guider l'arrestation ou de renseigner (DSLF 102 l.27) :

> « Warrants don't require the Bounty Hunter to capture or kill the outlaw themself. Authorities that only use Bounty Hunters as trackers or informants offer contracts that involve guiding road wardens to an outlaw camp, or providing information that leads to an arrest. » — DSLF 102 l.27

**Implémente :** [État calculé](../implemente.generated.md#4ehors-la-loiconditions-de-recompense)

---

## Chasseurs de primes professionnels (Niveaux de la Carrière)

**Source :** DSLF 103 l.3-11

### Règle

#### Le métier › Tes niveaux de Carrière

| Niveau | Il te faut |
|---|---|
| 1 | Pas de mandat : tu cherches les voleurs pour des particuliers. Sans mandat, les arrêter est interdit |
| 2 | Au moins un mandat, ou une prime d'affiche touchée si le MJ veut bien |
| 3 | Ta réputation suffit. On commence à te reconnaître |
| 4 | Tu donnes des mandats, et tu peux diriger une guilde |

(DSLF 103 l.5-11)

### Preuves

| Niveau | Titre VO | Condition ou statut | Réf |
|---|---|---|---|
| 1 | Thief-taker | pas de mandat de juge : enquête pour des particuliers volés ; arrêter un voleur sans mandat est illégal | DSLF 103 l.5 |
| 2 | (non nommé) | un mandat actif à son actif, ou, au choix du MJ, une prime d'avis général touchée | DSLF 103 l.9 |
| 3 | Master Bounty Hunter | mandats sur sa seule réputation | DSLF 103 l.11 |
| 4 | Bounty Hunter General | émet des mandats pour des nobles, peut mener une guilde | DSLF 103 l.11 |

> « To enter Tier 2, the Bounty Hunter must have experience of at least one active warrant. » — DSLF 103 l.9

> « By Tier 3 (Master Bounty Hunter), warrants can be earned on reputation alone. Judges approach these hardened professionals with enough offers that they can pick and choose. » — DSLF 103 l.11

Au Niveau 3, les hors-la-loi commencent à reconnaître le chasseur, ce qui lui complique la tâche s'il reste dans la même ville ; aucune valeur n'est donnée (DSLF 103 l.11).

**Implémente :** [État calculé](../implemente.generated.md#4ehors-la-loichasseurs-de-primes-professionnels-niveaux-de-la-carriere)

---

## Traquer un hors-la-loi

**Source :** DSLF 104 l.3-13

### Règle

#### La traque › Le trouver

1. **Test de Ragot.** Un pot-de-vin offert avant te donne +2 DR. (DSLF 104 l.9, DSLF 104 l.13)
2. **Test de Pistage**, pour savoir où il est. (DSLF 104 l.13)
3. **Observe-le**, pour être sûr que c'est lui. (DSLF 104 l.7)

### Preuves

**Localiser.** Trouver le camp ou la résidence est la première étape ; le chasseur observe ensuite sa cible pour s'assurer de la personne (DSLF 104 l.7).

**Pot-de-vin.** Les règles de *Bribery* disent si les habitants parlent ; un pot-de-vin offert donne +2 DR aux Tests de Ragot qui suivent (DSLF 104 l.9) :

> « if a bribe is offered subsequent Gossip Tests benefit from +2 SL. » — DSLF 104 l.9

**Piste.** D'abord Ragot, ensuite Pistage ; ni Difficulté ni nombre de Tests (DSLF 104 l.13) :

> « Finding an outlaw's trail often requires **Gossip** Tests to begin with, then **Track** Tests to determine their exact whereabouts. » — DSLF 104 l.13

**Dénoncer.** Le chasseur qui a identifié sa cible touche parfois la prime en la signalant (DSLF 104 l.11).

**Implémente :** [État calculé](../implemente.generated.md#4ehors-la-loitraquer-un-hors-la-loi)

---

## Capturer un hors-la-loi

**Source :** DSLF 104 l.15-20

### Règle

#### La traque › Le prendre vivant

**Test d'Intimidation opposé à son Calme**, pour qu'il se rende : Très Difficile (−30), ou Intermédiaire (+0) si ton offre est bonne. (DSLF 104 l.19)

- **Il fuit** : lance filet ou bolas, avec Projectiles (Entraves). (DSLF 104 l.19)
- **Il se bat** : *Frappe assommante* évite de le tuer. (DSLF 104 l.20)

### Preuves

**Reddition.** Intimidation opposée au Calme, Très difficile (−30), Intermédiaire (+0) si les termes sont favorables (DSLF 104 l.19) :

> « The **Intimidate** Test to convince outlaws to surrender is opposed by their **Cool** skill. The difficulty is usually **Very Hard (-30)** but can be reduced to **Challenging (+0)** if the terms are favourable. » — DSLF 104 l.19

Sont enclins à se rendre ceux dont la charge est légère ou le procès gagnable ; d'autres fuient, ce qui ouvre une poursuite ; ceux que l'exécution attend combattent (DSLF 104 l.17).

**Fuite.** Les armes à distance d'entrave arrêtent les fuyards (DSLF 104 l.19) :

> « Outlaws who flee can be chased down with Ranged (Entangling) weapons. » — DSLF 104 l.19

**Combat.** Le Talent *Strike to Stun* réduit le risque de tuer ; les entraves servent peu contre un désespéré (DSLF 104 l.20).

**Implémente :** [État calculé](../implemente.generated.md#4ehors-la-loicapturer-un-hors-la-loi)

---

## Tuer un hors-la-loi

**Source :** DSLF 104 l.22-29

### Règle

#### La traque › Garder sa tête entière

**Vise le corps ou un membre** à −20, ou avec *Frappe précise*. Couper la tête d'un mort ne demande aucun Test. (DSLF 104 l.28-29)

### Preuves

**La tête.** L'exigence majeure d'une prime « mort » est la tête intacte (DSLF 104 l.24) :

> « The major requirement for collecting the bounty on an outlaw who's wanted dead is their intact head. » — DSLF 104 l.24

**Viser ailleurs.** Corps et membres se visent à −20, ou par *Careful Strike* (DSLF 104 l.28) :

> « Body and limb locations can be targeted with called shots at -20 to-hit (**WFRP**, page 161), or by using the Careful Strike talent. » — DSLF 104 l.28

**Décapiter.** Sans jet ; la description de la Blessure critique dit l'état de la tête (DSLF 104 l.29) :

> « Heads can be severed from corpses without rolling dice. Critical Hit table descriptions determine the condition of the outlaw's head for identification by court authorities. » — DSLF 104 l.29

**Implémente :** [État calculé](../implemente.generated.md#4ehors-la-loituer-un-hors-la-loi)

---

## Guildes, équipes et chasseurs rivaux

**Source :** DSLF 104 l.31-49

### Règle

#### Le métier › Les guildes

**Peu de villes de l'Empire en ont une**, comme Nuln et celles de l'Averland. Là, seuls ses membres touchent les primes des affiches. Tu peux encore demander un mandat. (DSLF 104 l.33, DSLF 104 l.39)

**Sans en avoir le droit**, arrêter est une agression ou un enlèvement, et tuer un meurtre. (DSLF 104 l.39)

### Preuves

**Où.** Pas de guilde en général dans l'Empire ; il y en a en Tilée et dans quelques villes du sud, dont Nuln et l'Averland (DSLF 104 l.33) :

> « There are, however, bounty hunter guilds in Tilea and a few southern Empire cities. Nuln hosts a guild consisting primarily of Tilean hunters, and Averland has several guilds that regulate bounty-hunting missions into the Border Princes. » — DSLF 104 l.33

**Ce qu'elles règlent.** Dans une ville à guilde, un indépendant peut briguer un mandat, mais l'avis affiché est réservé aux membres (DSLF 104 l.39) :

> « Independent hunters are allowed to bid for warrants in cities with guilds (though members usually receive the most lucrative contracts). However, only guild members are allowed to claim bounties from general wanted posters in these cities. » — DSLF 104 l.39

L'arrestation illégale est une voie de fait ou un enlèvement, la mise à mort illégale un meurtre (DSLF 104 l.39) :

> « The charge for illegally arresting an outlaw is either assault or kidnapping. The charge for illegally killing an outlaw is murder. » — DSLF 104 l.39

**Seul ou à plusieurs.** Seul contre un hors-la-loi isolé, à plusieurs contre une bande, la prime partagée ; des mercenaires sont payés quelle que soit l'issue (DSLF 104 l.43-45).

**Implémente :** [État calculé](../implemente.generated.md#4ehors-la-loiguildes-equipes-et-chasseurs-rivaux)

---

## Profil : chasseur de primes typique

**Source :** DSLF 104 l.51-65

Silver 3 (DSLF 104 l.53) :

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W |
|---|----|----|----|----|----|----|-----|-----|----|-----|----|
| 4 | 45 | 40 | 30 | 45 | 30 | 40 | 30 | 35 | 30 | 30 | 12 |

> « **Traits:** Armour 1 (5), Ranged (Crossbow) +9 (60), Weapon (Sword) +7 » — DSLF 104 l.59

> « **Skills:** Athletics 45, Bribery 40, Charm 40, Cool 35, Endurance 55, Gossip 45, Haggle 43, Intimidate 35, Intuition 40, Leadership 33, Melee (Basic) 60, Outdoor Survival 45, Perception 40, Ranged (Bow 43, Crossbow 45, Entangling 45), Track 35 » — DSLF 104 l.61

> « **Talents:** Marksman, Relentless, Savvy, Strike to Stun, Very Resilient, Warrior Born » — DSLF 104 l.63

> « **Trappings:** Backpack containing Tinderbox, Blanket, Cloak, Clothing, Crossbow and 10 bolts, Dagger, Leather Jerkin, Leather Skullcap, Manacles, Net, Pouch containing 15 Shillings, Rations (1 day), Rope, Sword, Warrant Papers » — DSLF 104 l.65

**Implémente :** [État calculé](../implemente.generated.md#4ehors-la-loiprofil-chasseur-de-primes-typique)

---

## Mandats aléatoires (table d10)

**Source :** DSLF 104 l.67-90

### Règle

#### Les mandats › Trouver un mandat

**Test de Ragot Intermédiaire (+0) près d'un tribunal.** Tu trouves autant de mandats que tes DR. Choisis, ou lance 1d10 par tableau : (DSLF 104 l.69-71)

| 1d10 | Qui le donne |
|---|---|
| 1 | Le bailli de la ville |
| 2 | Un juge de Verena, aux chasseurs réputés |
| 3 | Un magistrat du conseil |
| 4 | Un noble du coin |
| 5 | Un noble de passage |
| 6 | Un capitaine des patrouilleurs routiers |
| 7 | Un capitaine des patrouilleurs fluviaux |
| 8 | Un capitaine du Guet |
| 9 | Un général des chasseurs de primes |
| 10 | Un grand prêtre |

(DSLF 104 l.79-90)

| 1d10 | Qui est recherché |
|---|---|
| 1 | Un fraudeur, dur à reconnaître |
| 2 | Un meurtrier, dur à prendre vivant |
| 3 | Un bandit, avec des complices |
| 4 | Un escroc aux nombreux déguisements |
| 5 | Un cambrioleur qui s'échappe bien |
| 6 | Un incendiaire |
| 7 | Un braconnier, chez lui dans les bois |
| 8 | Un hérétique et ses fidèles |
| 9 | Un mutant |
| 10 | Un cultiste, peut-être sorcier |

(DSLF 104 l.79-90)

| 1d10 | La prime |
|---|---|
| 1 | À interroger, vivant : 5 CO |
| 2 | Pour l'exemple, mort ou vif : 5 CO |
| 3 | À juger, crimes Modérés, vivant : 5 CO |
| 4 | À juger, crimes Graves, vivant : 8 CO |
| 5 | À juger, crimes Odieux, vivant : 10 CO |
| 6 | Évadé, crimes Modérés, mort ou vif : 8 CO |
| 7 | Évadé, crimes Graves, mort ou vif : 10 CO |
| 8 | Évadé, crimes Odieux, mort ou vif : 15 CO |
| 9 | Un chef de hors-la-loi, mort ou vif : 40 CO |
| 10 | Un roi des bandits, mort ou vif : 80 CO |

(DSLF 104 l.79-90)

### Preuves

**En trouver.** Traîner près d'un tribunal et réussir un Test de Ragot Intermédiaire (+0) ; autant de mandats que de DR (DSLF 104 l.69) :

> « Bounty hunters can source multiple contract opportunities from the same (or different) agents by loitering around a courthouse and making a **Challenging (+0) Gossip** Test. The number of warrants available is equal to +SL. » — DSLF 104 l.69

Les colonnes se choisissent ou se tirent ; le livre invite à accorder la récompense au crime (DSLF 104 l.71). Il ne dit pas si une Réussite de DR +0 trouve un mandat.

| d10 | Warrant Agent | Outlaw Crimes | Reward Conditions |
|-----|---------------------------------------------------------------------------------|--------------------------------------------------------------------------------|----------------------------------------------------------------------------------|
| 1 | Town Bailiff: Oversees town watch, and reports directly to issuing noble. | Fraudster: Probably not dangerous but might be hard to identify. | Outlaw wanted for interrogation. Must be alive. 5 GC. |
| 2 | Verenan Judge: Issues the warrant personally, and hires only reputable hunters. | Murderer: Highly dangerous and hard to capture alive. | Outlaw wanted as example to others. Dead or Alive. 5 GC. |
| 3 | Town Magistrate: Issues the warrant personally. Sits on town council. | Robber: Easy to identify but hard to locate. Usually has accomplices. | Fugitive from justice. To stand trial for moderate crimes. Must be alive. 5 GC. |
| 4 | Local Noble: Issues the warrant for a crime committed nearby. | Con Artist: Probably not dangerous but might have multiple disguises. | Fugitive from justice. To stand trial for serious crimes. Must be alive. 8 GC. |
| 5 | Visiting Noble: Issues the warrant for a crime committed abroad. | Burglar: Difficult to locate and capture. Skilled at escaping custody. | Fugitive from justice. To stand trial for heinous crimes. Must be alive. 10 GC. |
| 6 | Roadwarden Captain: Can post wanted bills. Reports to issuing judge or noble. | Arsonist: Often leaves clues. Possibly unhinged or politically motivated. | Fugitive from gaol. Escaped punishment for moderate crimes. Dead or alive. 8 GC. |
| 7 | Riverwarden Captain: Can post wanted bills. Reports to issuing judge or noble. | Poacher: Possible vigilante against noble. Skilled at wilderness evasion. | Fugitive from gaol. Escaped punishment for serious crimes. Dead or alive. 10 GC. |
| 8 | Watch Captain: Can post wanted bills. Reports to bailiff or town council. | Heretic: Might be a former initiate or cleric. Often has likeminded followers. | Fugitive from gaol. Escaped punishment for heinous crimes. Dead or alive. 15 GC. |
| 9 | Bounty Hunter General: A subcontract via guild or independent general. | Mutant: Easy to identify; might have fled to a hidden mutant colony. | Imfamous Outlaw Chief. Wanted dead or alive. 40 GC. |
| 10 | High Priest: Temple court judge; issues the warrant personally. | Cultist: Possible witch or sorcerer; hard to track and probably has accomplices. | Notorious Bandit King. Wanted dead or alive. 80 GC. |

L'encadré *Unwarranted* donne un faux mandat près de Fielbach, accroche sans règle (DSLF 104 l.73-75).

Défaut du texte : *Imfamous* pour *Infamous* (DSLF 104 l.89).

**Implémente :** [État calculé](../implemente.generated.md#4ehors-la-loimandats-aleatoires-table-d10)

---

## Brunner : mandats supplémentaires et némésis

**Source :** DSLF 105 l.3-69

### Règle

#### Le métier › Brunner, le plus célèbre

- **Tu le reconnais** : Test de Savoir (Local). Offre-lui à boire, et il te parle des mandats qu'il a refusés. (DSLF 105 l.25)
- **Il te chasse** seulement si tu es au 3e ou 4e niveau de hors-la-loi, ou si ton groupe a fui le juge Vaulkberg avec une prime de 20 CO ou plus. (DSLF 105 l.37, DSLF 105 l.43)
- **Il n'arrête** que devant une preuve que ton accusateur était corrompu. (DSLF 105 l.47)

### Preuves

**Mandats refusés.** Un chasseur de primes qui le croise au tribunal ou à la taverne le reconnaît par un Test de Savoir (Local), sans Difficulté donnée, puis lui paie à boire (DSLF 105 l.25) :

> « Bounty hunter characters who encounter Brunner at a courthouse or tavern can recognise him with a **Lore (Local)** Test. If they buy him a drink, Brunner might give them advice on available warrants that he turned down. » — DSLF 105 l.25

**Némésis.** Brunner ne chasse un hors-la-loi seul qu'à son Niveau 3 ou 4 (DSLF 105 l.37), et une compagnie que si elle échappe à Vaulkberg pour une prime de 20 couronnes au moins (DSLF 105 l.43) :

> « Individual Outlaw characters should only be hunted by Brunner if they're Tier 3 or 4. » — DSLF 105 l.37

> « Brunner will generally only pursue parties that escape Vaulkberg's custody if their crime was serious enough to earn a bounty of at least 20 GC. » — DSLF 105 l.43

**S'en défaire.** Seule voie : la preuve matérielle que l'accusateur était corrompu (DSLF 105 l.47) :

> « The only way to shake Brunner is by providing material evidence that the party's accuser was corrupt. » — DSLF 105 l.47

**The Black Prince** et **Judge Vaulkberg** sont des accroches sans règle (DSLF 105 l.29-33, l.39-43).

**Profil**, Bounty Hunter General (DSLF 105 l.51-69) :

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W |
|---|----|----|----|----|----|----|-----|-----|----|-----|----|
| 4 | 63 | 57 | 48 | 57 | 61 | 35 | 34 | 45 | 38 | 26 | 23 |

> « **Traits:** Armour 3 (8), Ranged (Crossbow Pistol) +7 (10), Weapon (Dagger) +6, Weapon (Drakesmalice) +9 » — DSLF 105 l.59

Points de Destin : 2 (DSLF 105 l.61).

> « **Skills:** Animal Care 55, Athletics 50, Bribery 46, Charm 46, Climb 58, Drive 40, Endurance 72, Evaluate 50, Gossip 43, Haggle 46, Intimidate 63, Intuition 81, Language (Bretonnian 50, Tilean 55), Lore (Reikland 55, Border Princes 55, Tilea, 50, Law 50), Melee (Basic) 83, Outdoor Survival 65, Perception 81, Ranged (Blackpowder 72, Crossbow 72, Entangling 72, Throwing 67), Ride (Horse) 45, Swim 58, Track 76 » — DSLF 105 l.63

> « **Talents:** Accurate Shot 2, Careful Strike, Break and Enter 2, Deadeye Shot, Doomed (*'Thy end will be met at the end of all things'*), Dual Wielder, Fearless (Outlaws), Hardy, Marksman, Read/Write, Relentless, Savvy, Seasoned Traveller, Sharp, Strike to Stun, Strong Back, Sure Shot 2, Warrior Born » — DSLF 105 l.65

> « **Trappings:** Leather Jack, Gromril Breastplate, Plate Bracers & Leggings, Open Helm, Repeater Crossbow Pistol (Skaven design, mounted on plate bracer), Bandolier of Knives, Hidden Throwing Knife (in plate bracer), Pistol (Fine quality), Hatchet, Dagger ('The Headsman', serrated for decapitations), Sword ('Drakesmalice', see below), Leather Boots (with steel toes), Light Warhorse ('Fiend'), Draught Horse ('Paychest'), Bedroll, 4 Pairs of Manacles, Rope, Tinderbox, Warrant Papers, 5d10 gc » — DSLF 105 l.67

> « **Armour by Location:** Head 2, Arms 3, Body 4, Legs 2 **Drakesmalice:** The magical sword used by Brunner is an heirloom of the von Drakenburg family, a fallen noble house. Brunner himself is a von Drakenburg but he doesn't claim the title openly. Drakesmalice bursts into flame when wielded by Brunner (+1 Damage, targets receive an *Aflame* Condition) » — DSLF 105 l.69

**Implémente :** [État calculé](../implemente.generated.md#4ehors-la-loibrunner-mandats-supplementaires-et-nemesis)
