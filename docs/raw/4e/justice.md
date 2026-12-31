# Atlas RAW — Justice (Guet, procès, peines, prison, pot-de-vin)

> Référentiel **autosuffisant** des règles du cœur **4e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> Le système vient de *Deft Steps, Light Fingers* (DSLF), livre VO : ses citations restent en anglais. Difficultés VO
> et VF se rapprochent par leur modificateur (LDB 12 l.141-150) : Average (+20) Accessible, Challenging (+0)
> Intermédiaire, Difficult (-10) Complexe, Hard (-20) Difficile, Very Hard (-30) Très difficile ; DSLF n'énonce pas
> cette correspondance, et son chapitre du crime organisé écrit Difficult (-20%) (DSLF 060 l.9). Table : [Difficulté](tests.md#difficulté--table-complète).
>
> ⚠️ Agent-généré. Chaque champ **Implémente** référence
> le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Infraction : les trois questions du MJ (Breaking the Law)](#infraction--les-trois-questions-du-mj-breaking-the-law)
- [Qui fait la loi (Who Makes the Law)](#qui-fait-la-loi-who-makes-the-law)
- [Présence du Guet : modificateurs et table D10 (Determining Watch Presence)](#présence-du-guet--modificateurs-et-table-d10-determining-watch-presence)
- [Le Guet devant le crime, patrouilles et profils (Watch Patrols)](#le-guet-devant-le-crime-patrouilles-et-profils-watch-patrols)
- [Pris par le Guet (Caught by the Watch)](#pris-par-le-guet-caught-by-the-watch)
- [Libérer un prisonnier du poste (Liberating a Prisoner)](#libérer-un-prisonnier-du-poste-liberating-a-prisoner)
- [Prisonniers nobles (Noble Prisoners)](#prisonniers-nobles-noble-prisoners)
- [Cour et procès (A Day in Court, The Basic Trial Process)](#cour-et-procès-a-day-in-court-the-basic-trial-process)
- [Peines : degrés et listes (Degrees of Punishment, Typical Punishments)](#peines--degrés-et-listes-degrees-of-punishment-typical-punishments)
- [Crimes par Carrière (Crimes by Career)](#crimes-par-carrière-crimes-by-career)
- [Condamnés : protecteurs et temps de peine (Convicted Characters)](#condamnés--protecteurs-et-temps-de-peine-convicted-characters)
- [Événements en prison (Events in Gaol)](#événements-en-prison-events-in-gaol)
- [Activités en prison (Endeavours in Gaol)](#activités-en-prison-endeavours-in-gaol)
- [Évasion et prisons notoires (Gaol Break)](#évasion-et-prisons-notoires-gaol-break)
- [Pot-de-vin (Bribery)](#pot-de-vin-bribery)
- [Hors-la-loi (Outlaws)](#hors-la-loi-outlaws)
- [Gouverner une ville : conseils, seigneurs, impôts](#gouverner-une-ville--conseils-seigneurs-impôts)
- [Vassaux, fiefs et mariages entre maisons](#vassaux-fiefs-et-mariages-entre-maisons)

---

## Infraction : les trois questions du MJ (Breaking the Law)

**Source :** DSLF 082 l.3-15

### Règle

#### Le Guet › Ce qui compte

**Le MJ regarde trois choses** : (DSLF 082 l.7)

- **Où** : les quartiers pauvres sont mal surveillés. (DSLF 082 l.9)
- **Qui** : un Bronze est puni sur-le-champ, un Argent un peu ménagé, un Or presque intouchable s'il reste discret. (DSLF 082 l.11)
- **Contre qui** : s'en prendre à plus haut que soi est bien plus grave. (DSLF 082 l.13)

### Preuves

Quand un Personnage enfreint la loi, le MJ pèse trois choses avant de fixer la réaction des autorités (DSLF 082 l.7). La section ne porte aucun Test ni aucune valeur.

- *Where is the offence committed?* (DSLF 082 l.9) : les villes sont assez bien tenues pour que le criminel se garde ; certains quartiers rebutent le Guet, et certaines régions négligent leurs sujets.

> « Even in the most civilised settlements, there are areas where the Watch are reluctant to tread, such as the anarchic Isle of Eels in Altdorf or the impoverished Ostwald district of Middenheim. » — DSLF 082 l.9

- *Who Commits the Crime?* (DSLF 082 l.11) : l'Échelon du coupable compte.

> « Many authorities summarily punish miscreants from the Brass Tier to show that they are not shy of enforcing the law, whilst those from the Silver Tier may be treated with more lenience. Those in the Gold Tier, especially the nobility, are not technically above the law but treated with such dignity and deference that their trespasses go unpunished unless they are public and gratuitous enough to embarrass their peers. » — DSLF 082 l.11

- *Who is the Victim?* (DSLF 082 l.13) : viser un supérieur social aggrave.

> « Conversely, those whose crimes target their social superiors are regarded as not only offending against their victim but against the social order. » — DSLF 082 l.13

Conclusion du livre (DSLF 082 l.15) :

> « There is no consistent standard, but the easiest way to avoid being caught, tried, and convicted is to keep your criminal activity confined to the poorest city rookeries. » — DSLF 082 l.15

**Implémente :** [État calculé](../implemente.generated.md#4ejusticeinfraction-les-trois-questions-du-mj-breaking-the-law)

---

## Qui fait la loi (Who Makes the Law)

**Source :** DSLF 083 l.3-48

Section descriptive, sans Test. Elle énumère ceux qui font ou pèsent sur la loi :

| Autorité | Rôle (résumé, non cité) | Réf |
|---|---|---|
| The Emperor | édits demandant des changements valables dans tout l'Empire | DSLF 083 l.7 |
| The Council of State | conseille l'Empereur sur la loi | DSLF 083 l.9 |
| The Elector Counts | lois de leur province ; peuvent refuser un édit impérial | DSLF 083 l.11 |
| The Prime Estates | nobles et délégués réunis à Altdorf, examinent les lois nouvelles | DSLF 083 l.13 |
| The Nobility | les fiefs d'une même province peuvent suivre des lois différentes | DSLF 083 l.15 |
| The Cults of Sigmar, Ulric, and Verena | influence sur la loi ; Verena la consigne et la débat | DSLF 083 l.17 |
| Religious Courts | jugent blasphème et hérésie, selon chaque culte | DSLF 083 l.19 |
| Military Tribunals | déserteurs et insubordonnés | DSLF 083 l.21 |
| Litigants | interprètent la loi, influence bornée aux grandes villes | DSLF 083 l.27 |
| Guilds | font respecter leurs propres normes | DSLF 083 l.29 |
| Kommissions | recueillent l'opinion pour les législateurs | DSLF 083 l.31 |
| Town Councils | gouvernent pour un noble, ou en propre dans une ville à charte | DSLF 083 l.33 |
| Village Elders | attendent un magistrat itinérant, ou jugent eux-mêmes | DSLF 083 l.35 |

Deux lignes disent quelle cour juge :

> « Each religious cult maintains a body of law governing what it considers the proper behaviour of its monks, nuns, and priests. Crimes of blasphemy and heresy are tried in such courts and vary from cult to cult. » — DSLF 083 l.19

> « If they apprehend a suspect, villagers send word or wait for a travelling magistrate to visit the village. Isolated communities may impose their own justice rather than wait. » — DSLF 083 l.35

**Unpopular Edicts** (DSLF 083 l.23-25) : encadré d'histoire (licence des cuisiniers halflings de 2373 IC, taxe sur les ancres), sans règle.

**Talabheim, the City of Laws** (DSLF 083 l.37-48) : quatre lois que des Personnages peuvent y rencontrer, sans peine associée.

> « "In times of civil strife, citizens may carry weapons no larger than their forearm." The Zweig Act was drafted after thugs took advantage of a siege and carried swords and polearms to prey upon other citizens. » — DSLF 083 l.45

> « "Dwarfs are to be granted free and unimpeded entry through the Wizard's Way on the 5th day of every month." Passed in 2115 IC after successful lobbying by the Dwarf Iron Guild of Karaz-a-Karak. » — DSLF 083 l.46

> « "Fish caught in the Talabec are considered property of the Office of the Purse. Fish over three pounds must have one-quarter of its flesh allotted to the Minister for assessment." Issued in 2240 IC by then High Counsellor Johansberg, former Minister of Taxation. These days this law is only enforced in the case of nuisance angling. » — DSLF 083 l.47

> « "Consumption of alcohol within the Field of Absolution is limited to one tankard of ale or its equivalent per person, with an additional Witness Tax of 1 shilling per drink." Part of the Hard Spirits Bill of 2105. Used as a measure to reduce potential rioting during executions. » — DSLF 083 l.48

**Implémente :** [État calculé](../implemente.generated.md#4ejusticequi-fait-la-loi-who-makes-the-law)

---

## Présence du Guet : modificateurs et table D10 (Determining Watch Presence)

**Source :** DSLF 084 l.3-33

### Règle

#### Le Guet › Est-il dans le coin ?

**Dans une ville**, le MJ lance 1d10 : (DSLF 084 l.11)

| 1d10 | Le Guet | Il te voit si… | Il arrive |
|---|---|---|---|
| 1–2 | Ailleurs | | en 20 minutes ou plus |
| 3–5 | À quelques rues | | en 20 Rounds ou plus |
| 6–8 | À moins de 100 mètres | Perception à (−30) opposée à ta Discrétion | en 10 Rounds |
| 9 | À moins de 50 mètres | Perception à (−10) opposée à ta Discrétion | en 5 Rounds |
| 10 | Dans la rue | Perception à (+20) opposée à ta Discrétion | tout de suite |

(DSLF 084 l.26-33)

Il ne vient que si quelqu'un crie ou s'il t'a vu. Tu peux aussi attendre qu'il passe. (DSLF 084 l.24-33)

**Change le dé :** (DSLF 084 l.13)

| Situation | Au dé |
|---|---|
| Une grande ville | +1 |
| Un quartier riche ou un marché plein | +1 |
| Un poste du Guet en vue | +1 |
| *Répression du crime* ou *Émeutes* au dernier intermède | +1 |
| Une petite ville | −1 |
| Un quartier pauvre | −1 |
| Entre 23 heures et 5 heures | −1 |
| Un coupe-gorge où le Guet ne va pas | −3 |

(DSLF 084 l.15-22)

### Preuves

Le Guet varie selon le lieu (DSLF 084 l.7) :

> « Most cities and larger towns employ a full-time contingent of watchmen who regularly patrol the streets both night and day. Smaller towns and villages may not be able to fund watch stations and patrols, but still employ guards to keep an eye on the gates and the walls. In rural areas local families are used to forming mobs to capture criminals. » — DSLF 084 l.7

**Quand tirer** : le crime se commet dans une ville ou une grande ville (DSLF 084 l.11) ; graphie *Asuming* de la source.

> « Asuming the Characters are operating in a city or town, then there is a chance that a watch patrol may pass by as they are in the process of committing a crime, or be close enough to respond quickly if a hue and cry is raised by victims or bystanders. » — DSLF 084 l.11

**Modificateurs au D10** (DSLF 084 l.13-22) :

| Modificateur | Condition | Réf |
|---|---|---|
| +1 | « If the setting is a city. » | DSLF 084 l.15 |
| +1 | « if the neighbourhood is a wealthy district or busy market area. » | DSLF 084 l.16 |
| +1 | « if there is a Watch post or station visible from the scene of the crime. » | DSLF 084 l.17 |
| +1 | « if the *Crime Crackdown* or *Riots* Event occured during the last period of downtime. » | DSLF 084 l.18 |
| -1 | « if the setting is a small town. » | DSLF 084 l.19 |
| -1 | « if the neighbourhood is a poor area. » | DSLF 084 l.20 |
| -1 | « if the crime takes place between 11 pm and 5 am. » | DSLF 084 l.21 |
| -3 | « if the neighbourhood is a notorious rookery, or no-go area as far as the Watch are concerned. » | DSLF 084 l.22 |

**Table** (DSLF 084 l.26-33), reproduite telle quelle :

| | WATCH PRESENCE |
|---|---|
| D10 | Result |
| 1 – 2 | Attention Elsewhere. There are no Watchmen in the vicinity. If a hue and cry is raised it will take 20 minutes or more for a patrol to arrive |
| 3 – 5 | Round the Block. The nearest watch patrol is a few streets away. If a hue and cry is raised it will take 20 Rounds or more for a patrol to arrive. |
| 6 – 8 | Patrol in the Vicinity. There is a watch patrol within 100 yards of the location. If a crime is committed in a public area a Watchman may spot it on an Opposed Very Hard (-30) Perception/ Stealth Test. If a hue and cry is raised it will take 10 Rounds for a patrol to arrive. |
| 9 | Patrol Nearby. There is a watch patrol within 50 yards of the location. If a crime is committed in a public area a Watchman may spot it on an Opposed Difficult (-10) Perception/Stealth Test. If a hue and cry is raised it will take 5 Rounds for a patrol to arrive. |
| 10 | Patrol Present. There is clearly a patrol either in the same street, or right outside the location in question. If a crime is committed within their line of sight a Watchman may spot it on an Opposed Average (+20) Perception/Stealth Test. If a hue and cry is raised the patrol responds immediately. |

**Attendre** que la patrouille passe est la parade la plus simple (DSLF 084 l.24) :

> « The easiest way to deal with a watch patrol is simply to wait for it to be on its way. However, in busy markets and thoroughfares, another patrol may be along in short order. » — DSLF 084 l.24

**Rapprochements.** *Crime Crackdown* et *Riots* répondent par leur objet à Répression du Crime (LDB 22 l.30-32) et Émeutes (LDB 22 l.109-111) du [Tableau des Événements (d100)](activites.md#tableau-des-événements-d100). Le Miracle *The Heat Is Off* agit sur ce tirage (DSLF 018 l.65) :

> « If using the rules for watch patrols (page 92) subtract three from any score to work out watch presence. If you attempt another crime, the Miracle stops working. » — DSLF 018 l.65

Les Événements criminels de type *Watch* du gang sont un autre tirage : [Événements criminels (table d100)](crime-organise.md#événements-criminels-table-d100).

Points laissés ouverts par le texte : (1) le résultat modifié peut sortir de 1 à 10, et la table ne dit rien d'un total de 0 ou moins ni de 11 ou plus ; (2) le cumul du -1 *poor area* et du -3 *notorious rookery* n'est ni prescrit ni exclu (DSLF 084 l.20, l.22) ; (3) une grande ville qui n'est ni *city* ni *small town* n'a pas de modificateur (DSLF 084 l.15, l.19) ; (4) les délais mêlent minutes (rang 1-2) et Rounds (rangs 3 à 9) ; (5) les rangs 1 à 5 ne donnent aucun Test de repérage. Graphies *the the* (DSLF 084 l.13) et *occured* (DSLF 084 l.18) de la source.

**Implémente :** [État calculé](../implemente.generated.md#4ejusticepresence-du-guet-modificateurs-et-table-d10-determining-watch-presence)

---

## Le Guet devant le crime, patrouilles et profils (Watch Patrols)

**Source :** DSLF 084 l.35-79, MCLB 07 l.305-309

### Règle

#### Le Guet › Ce qu'il fait

**Il arrête ce qui se voit** : une agression, un vol à l'étalage, une bagarre. Une escroquerie lui échappe, sauf si on se plaint. (DSLF 084 l.37-39)

**C'est douteux ?** Test de Savoir (Loi) Intermédiaire (+0) pour le sergent. Réussi, il juge bien. (DSLF 084 l.41)

**Une patrouille** : 2 à 5 hommes du Guet et un sergent. En temps de troubles, 6 à 10, avec des volontaires. (DSLF 084 l.45-47)

### Preuves

**Ce que le Guet remarque** (DSLF 084 l.37-39) : le crime évident, pas l'escroquerie.

> « A Watchmen may well apprehend those who shout seditious slogans in public, steal from market stalls, or start a tavern brawl but are unlikely to worry about a case of fraud or extortion unless a complaint is made to them specifically. » — DSLF 084 l.37

> « If it is an assault or pickpocketing, then the miscreant's arrest will likely be swift. If it involves passing off forged coinage or persuading someone to take part in a scam, the watch likely will not take notice unless an argument develops. » — DSLF 084 l.39

**Acte douteux** (DSLF 084 l.41) : Test du Sergent, dont le profil porte Law 40 (DSLF 084 l.75).

> « In cases where it is not clear if the behaviour ought to be regarded as criminal or not make a **Challenging (+0) Lore (Law)** Test on behalf of the Watch Sergeant. If this is passed, they make an appropriate call. » — DSLF 084 l.41

**Composition d'une patrouille** (DSLF 084 l.45) :

> « In cities and large towns, a watch patrol typically consists of two to five Watchmen led by a Sergeant. In times of widespread disorder, patrols may be expanded to six to ten Watchmen. » — DSLF 084 l.45

**À Middenheim** (MCLB 07 l.305-309) : environ 100 vétérans, 100 égoutiers et près de 300 gardes, renforcés de près de 300 volontaires en cas d'agitation. Quatre contingents, un par porte de la ville.

> « Toutes les patrouilles commencent et se terminent là-bas. Les patrouilles se composent généralement de cinq gardes et d'un sergent de la Garde. » — MCLB 07 l.309

**Volontaires** (DSLF 084 l.47) : le profil *Racketeer on page 48* est DSLF 047 l.3-17, voir [Sortes de Contacts et profils](contacts.md#sortes-de-contacts-et-profils).

> « In times of public unrest watch patrols are assisted by bands of part-time volunteers. » — DSLF 084 l.47

> « If a profile is needed use the Racketeer on page 48. » — DSLF 084 l.47

**WATCHMAN** (Silver 1) (DSLF 084 l.49-63)

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 4 | 45 | 30 | 40 | 30 | 30 | 30 | 30 | 35 | 40 | 40 | 14 |

> « **Traits:** Armour 1 (4), Weapon (Dagger) +6, Weapon (Sword) +8 » — DSLF 084 l.57

> « **Skills:** Athletics 40, Climb 50, Charm 48, Cool 50, Consume Alcohol 40, Dodge 40, Endurance 40, Evaluate 38, Gamble 45, Gossip 50, Haggle 38, Intimidate 45, Intuition 35, Lore (Local) 40, Melee (Basic) 60, Perception 40 » — DSLF 084 l.59

> « **Talents:** Coolheaded, Drilled, Night Vision, Savvy, Warrior Born » — DSLF 084 l.61

> « **Trappings:** Cloak, Clothing, Copper Badge, Dagger, Hat, Lamp Oil, Lantern and Pole, Leather Jack, Pouch containing 5 Shillings, Sling Bag containing Lunch, Sword, Uniform » — DSLF 084 l.63

**WATCH SERGEANT** (Silver 3) (DSLF 084 l.65-79)

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 4 | 50 | 30 | 45 | 30 | 35 | 30 | 30 | 35 | 45 | 45 | 14 |

> « **Traits:** Armour 3 (6), Weapon (Dagger) +6, Weapon (Sword) +8 » — DSLF 084 l.73

> « **Skills:** Athletics 45, Climb 60, Charm 58, Cool 60, Consume Alcohol 45, Dodge 45, Endurance 45, Entertain (Storytelling) 50, Evaluate 38, Gamble 50, Gossip 60, Haggle 43, Intimidate 55, Intuition 45, Leadership 55, Lore (Local 45, Law 40), Melee (Basic) 70, Perception 50 » — DSLF 084 l.75

> « **Talents:** Coolheaded, Drilled, Night Vision, Nose for Trouble, Savvy, Warrior Born » — DSLF 084 l.77

> « **Trappings:** Breastplate, Cloak, Clothing, Copper Badge, Dagger, Hat, Helm, Lamp Oil, Lantern and Pole, Leather Jack, Pouch containing 15 Shillings, Sling Bag containing Lunch, Sword, Symbol of Rank, Uniform » — DSLF 084 l.79

Défauts du texte : *A Watchmen* (DSLF 084 l.37), *judicial* pour ce qui se lit *judicious* (DSLF 084 l.39), *Altdorf 's* (DSLF 084 l.47).

**Implémente :** [État calculé](../implemente.generated.md#4ejusticele-guet-devant-le-crime-patrouilles-et-profils-watch-patrols)

---

## Pris par le Guet (Caught by the Watch)

**Source :** DSLF 085 l.3-11

### Règle

#### Arrêté › Ce qui t'arrive

- **Une raclée**, pour un petit délit : ils frappent jusqu'à ta première Blessure Critique, puis s'en vont. (DSLF 085 l.7)
- **Une amende sur place** : ils prennent tout ton argent et tes objets de valeur. Parfois en plus de la raclée. (DSLF 085 l.9)
- **Le cachot**, pour un crime grave ou une récidive : le poste, puis la prison, puis le procès. (DSLF 085 l.11)

### Preuves

Le Guet applique la loi, il ne juge pas ; aux petits crimes des pauvres, il répond lui-même (DSLF 085 l.5) :

> « In the case of petty crimes committed by poor suspects, the watch are used to taking matters into their own hands rather than going to the trouble of putting criminals through the judicial system. » — DSLF 085 l.5

Trois issues :

> « **Punitive Beatings** — In the case of minor crimes such as public disorder, affray, nuisance behaviour, or petty theft, the Watch is often satisfied to administer a street sentence. This typically involves attacking a Character until they suffer a critical injury, at which point the watch moves on, satisfied the criminal has been taught a lesson. » — DSLF 085 l.7

> « **Spot Fines** — An alternative, or addition to, the street sentence is the spot fine. This involves seizing all money and valuables from a criminal. If the criminal doesn't carry much, they may get off lightly, but if they happen to possess expensive valuables these are confiscated as socalled evidence, and likely never seen again. » — DSLF 085 l.9

> « **Arrested** — In the case of serious or repeat offending, the Watch will transport the miscreant to the nearest watch post and throw them in a cell. From here, they are taken to the nearest gaol to await trial at a local court. » — DSLF 085 l.11

Lecture : la correction s'arrête à une Blessure critique (*critical injury*, voir [Blessures Critiques](traumatisme.md#2-blessures-critiques--déclenchement-et-overflow)) ; l'amende peut s'y ajouter ou la remplacer (DSLF 085 l.9) ; l'arrestation vise le crime sérieux ou la récidive, et passe par le poste, la prison (*gaol*), puis la cour (DSLF 085 l.11).

**VF** (LDB 04 l.34) : l'amende sur le champ existe aussi au livre de base ; citation au topic [Cour et procès](#cour-et-procès-a-day-in-court-the-basic-trial-process). Un pot-de-vin peut s'offrir dès l'arrestation (DSLF 096 l.5) : [Pot-de-vin](#pot-de-vin-bribery).

Le texte ne chiffre ni la probabilité de chaque issue, ni un Test pour fuir ou parlementer à ce moment ; *socalled* est la graphie de la source (DSLF 085 l.9).

**Implémente :** [État calculé](../implemente.generated.md#4ejusticepris-par-le-guet-caught-by-the-watch)

---

## Libérer un prisonnier du poste (Liberating a Prisoner)

**Source :** DSLF 085 l.13-21

### Règle

#### S'évader › Avant le procès

**C'est le meilleur moment.** Un poste du Guet a quelques gardes, et 6 cellules au plus. (DSLF 085 l.15-17)

### Preuves

Le meilleur moment est avant la cour, tant que le prisonnier est au poste (DSLF 085 l.15-17) :

> « If Characters are looking to free a friend from custody the best time to do it would be before the case reaches court. Watch posts tend to be small, sturdy buildings staffed by a couple of Watchmen and with enough cells to house up to six prisoners at a time. » — DSLF 085 l.15

> « Springing a confederate from a watch post cell may be difficult, but it is far easier than getting someone from a gaol before or after a trial. » — DSLF 085 l.17

Suites (DSLF 085 l.19) :

> « Fugitives from the law are treated harshly if they are recognised by those they absconded from. If their identity is known to the watch, they will likely be declared an outlaw, who will, therefore, not be able to expect any protection from the authorities and will be sought by bounty hunters. » — DSLF 085 l.19

La mécanique est l'Activité *Gaol Break*, dont la première ligne vise la cellule du poste (DSLF 095 l.7) : voir [Évasion et prisons notoires](#évasion-et-prisons-notoires-gaol-break) ; le statut d'*outlaw* : [Hors-la-loi](#hors-la-loi-outlaws). Un gang peut aussi faire sortir un membre : [Avantages des membres](crime-organise.md#avantages-des-membres-perks-of-membership) et *Resolve Legal Issues* (DSLF 059 l.47-51), [Activités du gang](crime-organise.md#activités-du-gang--organising-crime-et-maintain-influence).

Défaut du texte : *invovled* (DSLF 085 l.19).

**Implémente :** [État calculé](../implemente.generated.md#4ejusticeliberer-un-prisonnier-du-poste-liberating-a-prisoner)

---

## Prisonniers nobles (Noble Prisoners)

**Source :** DSLF 086 l.3-13

### Règle

#### Arrêté › Si tu es noble

**Avec le Talent *Noblesse*, et si on te reconnaît** : ni raclée, ni amende, ni arrestation. Au pire, on te garde le temps de prévenir quelqu'un de haut placé. (DSLF 086 l.7-9)

- **Ta famille est amie** des maîtres de la ville : un avertissement, et une faveur à rendre. (DSLF 086 l.11)
- **Ennemie** : une énorme rançon, dans une prison confortable. (DSLF 086 l.11)
- **Pas reconnu** : tu es traité comme les autres. Ton accent suffit souvent à faire hésiter un garde. (DSLF 086 l.13)

### Preuves

Critère : le Talent *Noble Blood* (DSLF 086 l.7), que son objet rapproche du Talent VF [Noblesse](talents.md#noblesse) (LDB 10 l.818-824).

> « Any Character who possesses the *Noble Blood* Talent is likely to be treated with far more consideration than their fellows if they are caught committing an offence or suspected of criminal activity. » — DSLF 086 l.7

**Reconnu noble** (DSLF 086 l.9) :

> « If a criminal is recognised as an aristocrat, they are most likely to be spared immediate consequences such as punitive beatings, fines, or arrests. The watch typically do all they can to look the other way. If the noble's crimes are so public that it would embarrass the watch to leave them be they may well detain them, but only for so long as it takes to contact a higher authority who knows about the proper way to deal with an errant noble. » — DSLF 086 l.9

**Traitement en détention** (DSLF 086 l.11), selon les rapports entre les maîtres de la ville et la famille :

> « If they are friendly, then punishment may be limited to a stern warning and promises of calling in favours in time to come. If they are enemies, then the noble may be held as a hostage until an exorbitant ransom is paid. Imprisonment may result, but the prison itself is likely to be lavish compared to the cells of the local prison. » — DSLF 086 l.11

**Noble non reconnu** (DSLF 086 l.13) :

> « Few Watchmen are experts in heraldry or genealogy, so a noble who faces arrest without making it clear they belong to an aristocratic line is treated no better than anyone else. This isn't hard — merely the sound of an upper-class accent is enough to give a Watchman pause for thought. » — DSLF 086 l.13

Le livre ne chiffre ni la rançon (*exorbitant ransom*, DSLF 086 l.11) ni un Test pour se faire reconnaître. Le droit VF du noble à n'être jugé que par son seigneur est au topic [Cour et procès](#cour-et-procès-a-day-in-court-the-basic-trial-process) (LDB 04 l.36).

**Implémente :** [État calculé](../implemente.generated.md#4ejusticeprisonniers-nobles-noble-prisoners)

---

## Cour et procès (A Day in Court, The Basic Trial Process)

**Source :** DSLF 087 l.3-13, DSLF 088 l.3-19, LDB 04 l.32-38

### Règle

#### Le procès › Être jugé

**Une petite cour**, tenue par un capitaine de la garde, donne une amende de 1 ou 2 pistoles pour la plupart des méfaits. Les crimes graves vont à une cour plus haute. (LDB 04 l.34)

**Un seigneur du Reikland** n'est jugé que par son père, qui est son seigneur. (LDB 04 l.36)

#### Le procès › Te défendre

**Une justice expéditive.** Si le MJ l'accepte, Test de Charme, de Divertissement (Interprétation) ou de Commandement. Réussi, la peine est plus légère. (DSLF 088 l.7-11)

**Un procès plus juste**, dans une grande ville, si tu es d'Argent ou d'Or, ou si tu sais lire et écrire. Fais ce premier Test, puis un Test de Savoir (Loi) Intermédiaire (+0). (DSLF 088 l.13-19)

| Tes deux Tests | Le juge |
|---|---|
| Les deux réussis | Il allège ta peine |
| Deux Succès Stupéfiants | Il peut te dire innocent |

(DSLF 088 l.19)

**Un avocat** coûte 4 CO et fait le Test à ta place, avec 55 en Savoir (Loi). (DSLF 088 l.17)

### Preuves

**La loi au livre de base (VF).** Lettre adressée, dans la fiction, à un jeune noble du Reikland. Petites infractions et partage des cours (LDB 04 l.34) :

« Les pouvoirs accordés aux patrouilleurs surveillant les fleuves et les routes, et à la garde patrouillant dans les rues des villes et cités de l'Empire, varient considérablement d'une province à une autre. Les petites infractions à la loi entraînent généralement des paroles sévères et des amendes payables sur le champ, la plupart desquelles ne quittent jamais la poche du représentant de la loi qui a officié. Dans les plus grandes villes et cités, il est également courant de trouver de petites cours dirigées par des capitaines de la garde qui jugent des affaires portées devant eux, distribuant des amendes d'une ou deux pistoles pour la plupart des méfaits, alors que les crimes graves sont renvoyés devant une plus haute autorité. Pour de tels crimes, l'accusé est traduit devant une cour locale, le plus souvent présidée par un juge, un noble, un magistrat ou un ecclésiastique de la Déesse de la Justice, Verena. Ces procès sont rarement équitables : il est dès lors judicieux de ne jamais laisser la procédure aller si loin. » (LDB 04 l.34)

Le noble (LDB 04 l.36) :

« En tant que seigneur du Reikland, vous ne pouvez pas être jugé par une cour normale. Ainsi, si jamais vous vous retrouvez à la place de l'accusé, n'ayez pas peur de faire valoir votre droit de naissance. » (LDB 04 l.36)

« Pour être sûre que vous comprenez, seul votre père, en tant que votre seigneur, a le droit de vous juger. Cependant, un autre noble peut faire appel du jugement de votre père ; si cela arrivait, seul le Grand Seigneur Intendant du Reikland aurait le droit de passer outre la décision de votre père en matière de droit pénal. » (LDB 04 l.36)

En pratique (LDB 04 l.38) :

« Mais cela n'arrive presque jamais. Le Grand Seigneur Intendant n'a pas tenu de cour depuis plus de cinquante ans, car la plupart des nobles sont trop puissants pour être jugés. Au lieu de cela, des arrangements sont conclus, les charges sont abandonnées et les problèmes disparaissent. » (LDB 04 l.38)

Le LDB ne donne ni Test, ni liste de peines, ni durée ; seul chiffre, l'amende d'*une ou deux pistoles* des petites cours (LDB 04 l.34).

**Cadre DSLF** (DSLF 087 l.5-13) : l'issue dépend des traditions locales, du rang de l'accusé et des victimes, et du magistrat. Le plus souvent, elle est décidée d'avance (DSLF 087 l.9) :

> « Typically those determining whether the accused ought to face punishment have made up their minds before the trial begins, and any court proceedings that take place are limited to making a record of the account of those who made the arrest and allowing the accused to prove that they possess the integrity to face their fate with grim stoicism. » — DSLF 087 l.9

Qui peut plaider (DSLF 087 l.11) :

> « Nobles and Characters who demonstrate the ability to read and write who are accused of a crime are often allowed to plead their case and may even hire litigants to help them present a legal argument. This is a luxury afforded to the lucky few, and only if the local authorities allow it. » — DSLF 087 l.11

**Choix du MJ** (DSLF 088 l.5) :

> « The GM ought to decide, depending on the circumstances, what sort of justice an accused Character faces. The more civilised the area, and the higher the social class of the accused, the more likely they are to receive a fair trial. » — DSLF 088 l.5

**Rough Justice** (DSLF 088 l.7-11) : juge expéditif, provinces tyranniques ou justice itinérante des campagnes. Un seul Test, dont la Difficulté n'est pas donnée :

> « All an accused can do in such circumstances is either lie cunningly, tell a pathetic sob story, or impress the magistrate with their willingness to accept their fate. If the GM allows it, the accused may make a Charm, Entertain (Acting), or Leadership Test (depending on their chosen tactic), and if they succeed, the presiding magistrate may demonstrate some leniency. This rarely results in them changing their mind about a suspect's guilt but might move them to consider a lighter punishment. » — DSLF 088 l.11

**Fairer Hearings** (DSLF 088 l.13-19) : villes de provinces telles que *Talabecland, Reikland, and Middenheim* (DSLF 088 l.15), pour les Échelons Silver et Gold ou qui sait lire et écrire.

> « This is usually only in the case of Characters from the Silver and Gold Tiers or those who can read and write. » — DSLF 088 l.15

> « In such cases, a Character can take a **Challenging (+0) Lore (Law)** Test. If the test is successful, the presiding magistrate may be convinced to reconsider their position. If a litigant is hired to help put forward a case, this test may be made using their Lore (Law) skill. A typical litigant may be hired to prepare for a case for 4 GC, and has a Lore (Law) Skill of 55. » — DSLF 088 l.17

> « This test is in addition to the tests allowed in circumstances of rough justice. A Character who succeeds both tests may convince the presiding magistrate to moderate their sentence, but only those who score Astounding Successes on both tests are likely to be found not guilty. » — DSLF 088 l.19

**Synthèse des issues** (déduite de DSLF 088 l.11, l.17, l.19 ; non citée) :

| Audience | Tests ouverts | Résultat |
|---|---|---|
| Rough Justice | Charm, Entertain (Acting) ou Leadership, si le MJ l'autorise | réussi : *some leniency*, rarement sur la culpabilité |
| Fairer Hearings | le Test ci-dessus, puis Lore (Law) Challenging (+0), le sien ou celui du *litigant* (55, 4 GC) | les deux réussis : peine modérée ; deux *Astounding Successes* : *not guilty* probable |

*Astounding Success* répond à Succès Stupéfiant, 6 DR et plus (LDB 12 l.107) : [Table des Résultats](tests.md#table-des-résultats). La clémence ramène la peine à une seule sanction (DSLF 089 l.7) : [Peines](#peines--degrés-et-listes-degrees-of-punishment-typical-punishments).

**Autre voie VF** : le jugement par combat du noble, [Duel Judiciaire (NADJ)](combat.md#encart--profil-de-combat-du-duel-judiciaire-nadj). L'avocat fourni par un gang : [Avantages des membres](crime-organise.md#avantages-des-membres-perks-of-membership) (DSLF 066 l.29-35).

Points laissés ouverts : (1) la Difficulté du premier Test (DSLF 088 l.11) ; (2) l'effet d'un seul des deux Tests réussi en audience équitable : DSLF 088 l.17 dit que le magistrat *may be convinced to reconsider*, DSLF 088 l.19 ne modère la peine que pour *both tests* ; (3) l'effet d'un échec ; (4) le délai entre arrestation et procès.

**Implémente :** [État calculé](../implemente.generated.md#4ejusticecour-et-proces-a-day-in-court-the-basic-trial-process)

---

## Peines : degrés et listes (Degrees of Punishment, Typical Punishments)

**Source :** DSLF 089 l.3-7, DSLF 090 l.3-47

### Règle

#### La peine › Combien

**Le MJ choisit 2 ou 3 peines** dans la liste du crime. Une seule si le juge est clément. (DSLF 089 l.7)

#### La peine › Les peines

| Crime | Peines |
|---|---|
| Modéré | Pilori, une semaine au plus. Amende, 50 CO au plus, en prison tant qu'elle n'est pas payée. Marque au fer sur le pouce. Fouet, au moins 5 Blessures. Doigts, mains ou pieds frappés au marteau par un prêtre de Sigmar. Entrer au couvent. Un mois de travaux forcés. Un masque de gobelin en fer, le jour, pendant un mois. Promené avec la liste de tes crimes. Enrôlé dans le Guet ou l'armée |
| Grave | Un doigt, une oreille ou le nez coupé. Marque au fer sur le front. Fouet jusqu'à une Blessure Critique. Hors-la-loi et banni. Amende, 200 CO au plus. 1d10 ans de travaux forcés. Membres brisés au marteau. Tous tes biens saisis |
| Odieux | Yeux crevés. Travaux forcés jusqu'à la mort. Bûcher. Pendu et écartelé. La roue. La cage aux portes de la ville |

(DSLF 090 l.5-47)

### Preuves

**Nombre de peines** (DSLF 089 l.7) :

> « Some magistrates have preferred punishments, subjecting those they condemn to certain trademark consequences irrespective of the crime. However, most take into consideration the seriousness of the felony. When deciding on a sentence the GM should decide on two or three appropriate punishments, or one in cases where the magistrate has been moved to leniency. » — DSLF 089 l.7

Trois listes par gravité, sans tirage : le MJ choisit. Texte de chaque ligne copié tel quel ; l'extraction réunit parfois deux peines sur une ligne (DSLF 090 l.9, l.11, l.19, l.25, l.31).

**Moderate Crimes** (DSLF 090 l.5-19)

> « Placed in pillory for up to a week. » — DSLF 090 l.7

> « Fined up to 50 GC and imprisoned until money is paid. Branded on the base of the thumb with the symbol of the twin-tailed comet. » — DSLF 090 l.9

> « Struck with a whip until at least 5 Wounds are suffered. Taken to the temple steps where a priest of Sigmar strikes your fingers, hands, or feet with a hammer. » — DSLF 090 l.11

> « Forced to take up career as Nun or Monk. » — DSLF 090 l.13

> « Sent to perform hard labour for a month. » — DSLF 090 l.15

> « Forced to wear uncomfortable iron mask resembling a Goblin during the hours of daylight for a month. » — DSLF 090 l.17

> « Paraded around the region wearing a board listing crimes. Levied into watch or military. » — DSLF 090 l.19

**Serious Crimes** (DSLF 090 l.21-33)

> « Finger, ear, or nose amputated. » — DSLF 090 l.23

> « Branded on the forehead with the symbol of the hammer. Struck with a whip until a Critical Injury is suffered. » — DSLF 090 l.25

> « Declared an outlaw and exiled from the city or province. » — DSLF 090 l.27

> « Fined up to 200 GC and imprisoned until money is paid. » — DSLF 090 l.29

> « Sent to perform hard labour for D10 years. Limbs broken with a hammer by a priest of Sigmar. » — DSLF 090 l.31

> « Confiscation of all assets. » — DSLF 090 l.33

**Heinous Crimes** (DSLF 090 l.35-47)

Les yeux crevés (*Blinded*, DSLF 090 l.37), le bûcher (*Burned at the stake*, DSLF 090 l.41), et :

> « Sent to perform hard labour until death. » — DSLF 090 l.39

> « Hung, drawn and quartered. » — DSLF 090 l.43

> « Tied to a cartwheel and struck with a hammer until many bones are broken. » — DSLF 090 l.45

> « Confined to an iron cage, hung from the town gates and left to perish from exposure or starvation. » — DSLF 090 l.47

Décompte par peine distincte : 10 modérées, 8 sérieuses, 6 odieuses. Les seules durées de détention sont l'amende impayée (*until money is paid*), le mois de travaux forcés, les D10 années et les travaux à vie ; aucune ligne ne prononce une peine de prison simple à durée fixée. Ailleurs, le livre en suppose une : un Contact condamné passe 2d10 mois en prison (DSLF 053 l.25), et l'attente se compte en mois (DSLF 092 l.21).

**Écart avec le LDB** : la petite cour VF inflige *une ou deux pistoles* pour la plupart des méfaits (LDB 04 l.34) ; DSLF porte l'amende d'un crime modéré jusqu'à 50 GC (DSLF 090 l.9). L'amende VF exclut les crimes graves, renvoyés à une plus haute autorité (LDB 04 l.34).

**Implémente :** [État calculé](../implemente.generated.md#4ejusticepeines-degres-et-listes-degrees-of-punishment-typical-punishments)

---

## Crimes par Carrière (Crimes by Career)

**Source :** DSLF 091 l.3-85

### Règle

#### La peine › La gravité de ton crime

| | Modéré | Grave | Odieux |
|---|---|---|---|
| Vol | 1 pistole au plus, ou porter des outils de voleur | Effraction, ou 1 CO au plus | Plus de 1 CO |
| Violence | Agression | Blessures sérieuses | Meurtre |
| Enlever | | Quelqu'un | Un noble |
| Agiter | Troubler l'ordre | Sédition | Lancer une émeute |
| Recel | 5 CO au plus | Plus de 5 CO | Un produit interdit, comme la malepierre |
| Racket | Prostitution, argent sale | | |
| Fraude | Ne pas payer la taxe | Un produit interdit | |
| Tombes | Entrer dans un Jardin de Morr | Piller une tombe | Un corps pour un nécromant |
| Magie | Fausse prophétie | Sans licence | Démonologie, nécromancie, sorcellerie |
| Épaves | Cargaison non déclarée | Faux signaux, phare abîmé | Prendre un navire de force |

(DSLF 091 l.7-85)

- **Une escroquerie ou un faux** se juge comme un vol de la même somme. (DSLF 091 l.17, DSLF 091 l.29)
- **La magie du Chaos et les prêtres des dieux interdits** comptent comme sorcellerie. La magie de village est parfois mieux vue. (DSLF 091 l.77)

### Preuves

Liste indicative (DSLF 091 l.5) :

> « This list is far from exhaustive, but gives a guide to what is considered criminal according to those careers most likely to involve flouting the law through their nature. » — DSLF 091 l.5

Intitulés copiés de la source ; un tiret signale un degré que la source ne donne pas.

| Carrière | Moderate | Serious | Heinous | Réf |
|---|---|---|---|---|
| Agitator | incitement to disorder | sedition | inciting a riot | DSLF 091 l.7-13 |
| Charlatan | voir Thief | voir Thief | voir Thief | DSLF 091 l.15-17 |
| Fence | handling stolen goods of up to 5 GC | handling stolen goods of more than 5 GC | handling a banned substance such as warpstone | DSLF 091 l.19-25 |
| Forger | voir Thief | voir Thief | voir Thief | DSLF 091 l.27-29 |
| Grave Robber | breaking into a Garden of Morr | grave robbery | procuring bodies for Necromancy | DSLF 091 l.31-37 |
| Racketeer | solicitation, money laundering | kidnapping | kidnapping a noble | DSLF 091 l.39-45 |
| Protagonist | assault | assault leading to grievous bodily harm | murder | DSLF 091 l.47-53 |
| Thief | going equipped, pilfering up to 1/– | breaking and entering, robbery up to 1 GC | larceny of more than 1 GC | DSLF 091 l.55-61 |
| Smuggler | tax evasion | transport of banned goods, such as taking Bretonnian brandy into the Reikland | — | DSLF 091 l.63-67 |
| Witch | false prophecy | practising magic without a license | Daemonology, Necromancy, Witchcraft | DSLF 091 l.69-75 |
| Wrecker | undeclared salvage of cargo | damaging or imitating navigational facilities | seizing a vessel by force | DSLF 091 l.79-85 |

Charlatan et Forger se jugent au montant, comme un vol :

> « If a Charlatan is convicted the money they earned from a scam is treated as if it were stolen. See Thief. » — DSLF 091 l.17

> « If a Forger is convicted the worth of their forgeries is treated as if it were stolen. See Thief. » — DSLF 091 l.29

Magie et cultes proscrits (DSLF 091 l.77) :

> « Note that the law does not distinguish between the priests of proscribed gods and their Miracles and Blessings, or those who work the Spells of Chaos Magic - they will be treated as if they practice Witchcraft. Depending on the locale, Hedge Magic may be treated more leniently. » — DSLF 091 l.77

**Contradiction interne** : *larceny of more than 1 GC* est *Heinous* (DSLF 091 l.61), mais l'exemple du pot-de-vin classe un vol de 2 GC *pilfering: Trivial* (DSLF 096 l.20), alors que *pilfering* est ici *Moderate* et borné à 1/– (DSLF 091 l.57). Le degré *Trivial* n'est défini nulle part : il ne paraît qu'aux tables DSLF 096 l.17-18 et DSLF 066 l.32-34, et à l'exemple DSLF 096 l.20.

**Implémente :** [État calculé](../implemente.generated.md#4ejusticecrimes-par-carriere-crimes-by-career)

---

## Condamnés : protecteurs et temps de peine (Convicted Characters)

**Source :** DSLF 092 l.3-23

### Règle

#### En prison › Un protecteur

**Il peut te faire sortir**, si ton crime ne le gêne pas. Tu lui devras une Faveur Importante. (DSLF 092 l.9-11)

**Tes compagnons attendent** : un intermède par mois. (DSLF 092 l.21)

### Preuves

Le livre invite le MJ à des issues qui n'obligent pas à abandonner le Personnage (DSLF 092 l.5) :

> « Whilst GMs have the liberty to deprive Characters of theirs, it is worth considering options that don't require abandonment of a Character. » — DSLF 092 l.5

**The Intervention of Patrons** (DSLF 092 l.7-17) :

> « If the Characters have a patron then they might be willing to intercede on behalf of a convicted criminal. This ought not be unconditional. If the nature of the crime is something that embrasses or offends the patron they will not be willing to help. » — DSLF 092 l.9

> « Having a suitable patron intercede may be the easiest way to free a character. The patron will call in significant favours and expend resources to seeing the Character freed, and they expect a Significant Favour (see **WFRP** page 198) in return. Some patrons given in this book may provide assistance. » — DSLF 092 l.11

Le renvoi *Significant Favour (see WFRP page 198)* vise la Faveur Importante (LDB 23 l.149), le plus haut des trois niveaux : [Faites-moi une Faveur !](activites.md#faites-moi-une-faveur-).

Protecteurs nommés :

> « Brunner (page 110) might help spring Characters who could assist him in tracking down a worse criminal, but he will be worried about his own reputation suffering, and will not tolerate them returning to the criminal life. » — DSLF 092 l.13

> « Gunna von Sperrin (page 65) could help facilitate a gaol break, which leaves the Character free but fugitives from the law. She will also expect them to work for her. » — DSLF 092 l.15

> « August Sternwachter (page 54) may be willing to pay a fine on behalf of the Characters, but will want them to help him form a profitable connection in return. » — DSLF 092 l.17

Profils : Gunna von Sperren, [PNJ](crime-organise.md#pnj--albrecht-the-fish-et-gunna-von-sperren) ; August, [August Sternwachter comme Contact](contacts.md#august-sternwachter-comme-contact) ; Brunner, DSLF 105 l.3, hors de cette fiche.

**Passing the Time** (DSLF 092 l.19-23) : un intermède par mois d'attente.

> « If the party puts a pause to their adventuring until they are reunited with their friend, a period of downtime could be undertaken for each month that they wait. » — DSLF 092 l.21

> « Characters can take Endeavours and develop relationships with Contacts and patrons in the meantime, and even plan a daring gaol break if they are willing to risk it. » — DSLF 092 l.23

Défauts du texte : *embrasses* pour ce qui se lit *embarrasses* (DSLF 092 l.9) ; *Sperrin* (DSLF 092 l.15) contre *Sperren* (DSLF 063 l.3).

**Implémente :** [État calculé](../implemente.generated.md#4ejusticecondamnes-protecteurs-et-temps-de-peine-convicted-characters)

---

## Événements en prison (Events in Gaol)

**Source :** DSLF 093 l.3-33

### Règle

#### En prison › Les événements

**Lance l'événement de l'intermède comme d'habitude.** Seuls ceux-ci comptent : (DSLF 093 l.5)

| Événement | En prison |
|---|---|
| *Allié inculpé*, *Trahison !*, *Imprévu*, *Un homme averti en vaut deux*, *Maladie pernicieuse*, *L'Étreinte de Morr*, *Animal domestique malade* | Comme d'habitude |
| *Eh ! Tu as renversé ma pinte !* | Ton ennemi est un prisonnier ou un garde |
| *Répression du crime*, *Suspect* | *Évasion* : −1 DR |
| *Nouvelle lune* | *Évasion* : +1 DR |
| *Émeutes* | *Évasion* : +2 DR |
| *Vieilles dettes* | La faveur attendra ta sortie, et tu ne perds pas d'Activité |
| *Considération inattendue* | Peut-être un nouveau protecteur |

(DSLF 093 l.7-33)

### Preuves

Le détenu tire toujours son Événement (graphie *effected* de la source) :

> « Characters in gaol should still roll to see if they are effected by an Event. Most Events simply won't make any impact on a prisoner, but there are a few that might. » — DSLF 093 l.5

Quatorze Événements gardent un effet. La colonne VF rapproche par l'objet, au [Tableau des Événements (d100)](activites.md#tableau-des-événements-d100) ; DSLF ne donne pas ces noms.

| Événement | Effet en prison (texte copié) | Réf | VF |
|---|---|---|---|
| Accused Ally | applies as normal. | DSLF 093 l.7 | Allié inculpé (LDB 22 l.10) |
| Betrayed! | applies as normal. | DSLF 093 l.9 | Trahison ! (LDB 22 l.18) |
| Bolt from the Blue | applies as normal. | DSLF 093 l.11 | Imprévu (LDB 22 l.22) |
| Oi! You Spilled my Pint! | indicates that you have made an enemy of a fellow prisoner or one of the guards. | DSLF 093 l.13 | Eh ! Tu as renversé ma pinte ! (LDB 22 l.26) |
| Crime Crackdown | tests made as part of a *Gaol Break* Endeavour this period of Downtime suffer from -1 SL. | DSLF 093 l.15 | Répression du Crime (LDB 22 l.30) |
| Forewarned is Forearmed | applies as normal. | DSLF 093 l.17 | Un homme averti en vaut deux (LDB 22 l.46) |
| Malicious Malady | applies as normal. | DSLF 093 l.19 | Maladie pernicieuse (LDB 22 l.66) |
| Morr's Embrace | applies as normal. | DSLF 093 l.21 | L'Étreinte de Morr (LDB 22 l.77) |
| New Moon | tests made as part of a *Gaol Break* Endeavour this period of Downtime benefit from +1 SL. | DSLF 093 l.23-25 | Nouvelle lune (LDB 22 l.81) |
| Old Debts | keep track of this, the favour may be called in when you are free, but you do not lose an opportunity to perform Endeavours as you would outside gaol. | DSLF 093 l.25 | Vieilles dettes (LDB 22 l.85) |
| Pestilential Pet | applies as normal. | DSLF 093 l.27 | Animal domestique malade (LDB 22 l.101) |
| Riots | tests made as part of a *Gaol Break* Endeavour this period of Downtime benefit from +2 SL. | DSLF 093 l.29 | Émeutes (LDB 22 l.109) |
| Under Suspicion | tests made as part of a *Gaol Break* Endeavour this period of Downtime suffer from -1 SL. | DSLF 093 l.31 | Suspect (LDB 22 l.121) |
| Unexpected Esteem | may indicate that a new patron is willing to come to your aid. | DSLF 093 l.33 | Considération Inattendue (LDB 22 l.129) |

Les autres résultats n'ont pas d'effet sur le détenu :

> « Most Events simply won't make any impact on a prisoner, but there are a few that might. » — DSLF 093 l.5

Défaut d'extraction : l'entrée *New Moon* est coupée après *Gaol Break*, et *Old Debts* suit sur la même ligne que sa fin (DSLF 093 l.23-25).

**Implémente :** [État calculé](../implemente.generated.md#4ejusticeevenements-en-prison-events-in-gaol)

---

## Activités en prison (Endeavours in Gaol)

**Source :** DSLF 094 l.3-13

### Règle

#### En prison › Entre deux aventures

- ***Changement de Carrière***, seulement vers Agitateur, Charlatan, Receleur, Faussaire, Rançonneur, Spadassin, Voleur ou Contrebandier. (DSLF 094 l.7)
- ***Entraînement* et *Apprentissage particulier***, seulement pour ce que ces Carrières connaissent. Tu paies d'une Faveur Majeure. (DSLF 094 l.9-11)
- ***Observer une cible*** : un coup dont parlent les prisonniers. (DSLF 094 l.13)

### Preuves

> « Spending time in gaol robs a Character of most of the opportunities needed to undertake an Endeavour, but there are options available despite the limited resources, and unsavoury company, to be found there. » — DSLF 094 l.5

Quatre Activités sont listées :

> « **Changing Career** — this is possible, but only to one of the following careers: Agitator, Charlatan, Fence, Forger, Racketeer, Protagonist, Thief, Smuggler. » — DSLF 094 l.7

> « **Training** — training is only available for Skills possessed by the Careers listed for the *Changing Career* Endeavour. You cannot pay money, but owe the tutor a Major Favour. » — DSLF 094 l.9

> « **Unusual Learning** - learning is only available for Talents possessed by the Careers listed for the *Changing Career* Endeavour. You cannot pay money, but owe the tutor a Major Favour. » — DSLF 094 l.11

> « **Study a Mark** - as normal, though this does not represent studying an actual mark as it does learning about an opportunity from your fellow prisoners. » — DSLF 094 l.13

Rapprochement VF par l'objet : [Changement de Carrière](activites.md#changement-de-carrière) (LDB 23 l.102), [Entraînement](activites.md#entraînement) (LDB 23 l.130), [Apprentissage Particulier](activites.md#apprentissage-particulier) (LDB 23 l.64), [Observer Une Cible](activites.md#observer-une-cible-roublards) (LDB 23 l.209) ; *Major Favour* répond à la Faveur Majeure (LDB 23 l.147), [Faites-moi une Faveur !](activites.md#faites-moi-une-faveur-).

DSLF 094 ne redit pas le plafond VF d'une Activité par semaine et trois au total (LDB 23 l.5). Il n'interdit pas les autres Activités en toutes lettres : le détenu perd *most of the opportunities* et garde des *options available* (DSLF 094 l.5), dont *Gaol Break* ne fait pas partie : [Évasion](#évasion-et-prisons-notoires-gaol-break).

**Implémente :** [État calculé](../implemente.generated.md#4ejusticeactivites-en-prison-endeavours-in-gaol)

---

## Évasion et prisons notoires (Gaol Break)

**Source :** DSLF 095 l.3-27

### Règle

#### S'évader › Le Test

**L'Activité *Évasion*, si le MJ la permet.** Une personne la tente. D'autres peuvent donner leur Activité pour l'aider. Test de Discrétion ou d'Escamotage : (DSLF 095 l.5)

| Où, ou pour quel crime | Difficulté | DR à cumuler |
|---|---|---|
| Au poste du Guet | Intermédiaire (+0) | un seul Test |
| Crime Modéré | Intermédiaire (+0) | 5 |
| Crime Grave | Complexe (−10) | 7 |
| Crime Odieux | Difficile (−20) | 10 |

(DSLF 095 l.7-13)

- **Réussi en 5 Rounds** : le prisonnier est libre. (DSLF 095 l.15)
- **Raté** : rien. Sur un Échec Impressionnant ou pire, ceux qui aidaient sont peut-être arrêtés. (DSLF 095 l.15)
- **Libre, mais hors-la-loi**, dès qu'on voit son absence. Ses complices aussi, si on les reconnaît. (DSLF 095 l.17)

#### S'évader › Les prisons célèbres

**Un échec peut y faire prendre tout le monde.** (DSLF 095 l.21)

- **Île de Rijker, Marienburg** : Test de Natation, de Ramer ou de Voile Difficile (−20) à l'aller, et un autre au retour. (DSLF 095 l.23)
- **Donjon de Mundsen, Altdorf** : chacun doit battre un geôlier, un homme du Guet. (DSLF 095 l.25)
- **Mines de Middenheim** : Test de Survie en extérieur Difficile (−20) à l'aller, et un autre au retour. (DSLF 095 l.27)

### Preuves

**Accès et participants** (DSLF 095 l.5) :

> « The *Gaol Break* Endeavour can only be attempted if the GM deems it appropriate. Many prisons in the Old World are so secure that adventurers find them impossible to crack. The gaol break can be attempted by a single Character, but others may give up their own Endeavours to assist. The difficulty of the gaol break depends on many factors, but generally the more serious a prisoner's crimes, the more securely they are locked away. » — DSLF 095 l.5

**Tests** :

> « **Prisoner is being held in a cell at a watch post** - **Challenging (+0) Stealth** or **Sleight of Hand** Test. » — DSLF 095 l.7

> « **Held for Moderate Crimes** — Extended **Challenging (+0) Stealth** or **Sleight of Hand** Test to a total of 5 SL. » — DSLF 095 l.9

> « **Held for Serious Crimes** — Extended **Difficult (-10) Stealth** or **Sleight of Hand** Test to a total of 7 SL. » — DSLF 095 l.11

> « **Held for Heinous Crimes** — Extended **Hard (-20) Stealth** or **Sleight of Hand** Test to a total of 10 SL. » — DSLF 095 l.13

**Issue** (DSLF 095 l.15) :

> « If the Test is passed within five Rounds the gaol break is a success, and the imprisoned Character is free. Failure may indicate the the attempt is merely unsuccessful, but an Impressive Failure or worse may indicate that any other Characters involved in the gaol break have been arrested. » — DSLF 095 l.15

*Impressive Failure* répond à Échec Impressionnant, -4 ou -5 DR (LDB 12 l.113) : [Table des Résultats](tests.md#table-des-résultats). Test étendu : les DR de chaque Round s'additionnent (LDB 12 l.174) : [Tests étendus](tests.md#tests-étendus).

**Suites, même en cas de succès** (DSLF 095 l.17) : voir [Hors-la-loi](#hors-la-loi-outlaws).

> « There are ramifications to performing this Endeavour even in the best case scenario. The released prisoner is declared an Outlaw as soon as their absence is noticed. Any Character who assists in their escape may also be outlawed if they are recognised. » — DSLF 095 l.17

**Modificateurs d'Événement** : *Crime Crackdown* -1 SL, *Under Suspicion* -1 SL, *New Moon* +1 SL, *Riots* +2 SL (DSLF 093 l.15, l.23-25, l.29, l.31), sur les Tests de *Gaol Break* de l'intermède.

**Prisons notoires** (DSLF 095 l.19-27), en plus du Test de gravité ; un échec y est plus lourd :

> « The GM may add further complexity to the gaol break in the case of notorious prisons. Failure may mean that all Chaarcters involved are captured. » — DSLF 095 l.21

> « **Rijker's Isle, Marienburg** — A **Hard (-20) Swim, Row** or **Sail** Test must be passed in order to reach the Isle, and again to escape it. » — DSLF 095 l.23

> « **Mundsen Keep, Altdorf** — Each Character involved in the Endeavour must fight their way past a gaoler (use the Watchman profile on page 93). » — DSLF 095 l.25

> « **The Middenheim Mining Colony, Middle Mountains** — A **Hard (-20) Outdoor Survival** Test must be passed in order to reach the colony, and again to escape it. » — DSLF 095 l.27

Le *Watchman profile on page 93* est DSLF 084 l.49-63, au topic [Le Guet devant le crime, patrouilles et profils](#le-guet-devant-le-crime-patrouilles-et-profils-watch-patrols).

Points laissés ouverts : (1) si le détenu peut tenter lui-même l'Activité, que DSLF 094 l.5-13 ne liste pas ; (2) l'effet chiffré d'un compagnon qui cède son Activité pour assister (DSLF 095 l.5) ; (3) le résultat d'un échec simple est *merely unsuccessful*, sans dire si la tentative se refait ; (4) l'évasion d'un condamné n'est graduée que par la gravité de ses crimes, sans distinguer avant et après le procès.

Défauts du texte : *the the* (DSLF 095 l.15), *Chaarcters* (DSLF 095 l.21).

**Implémente :** [État calculé](../implemente.generated.md#4ejusticeevasion-et-prisons-notoires-gaol-break)

---

## Pot-de-vin (Bribery)

**Source :** DSLF 096 l.3-28, LDB 09 l.535-546

### Règle

#### Pot-de-vin › Qui payer

**Le Guet** quand il t'arrête, **l'accusation** pendant le procès, **les gardes** en prison. (DSLF 096 l.5)

#### Pot-de-vin › Le Test

**Test de Subornation :** (DSLF 096 l.22)

| DR | Tu apprends |
|---|---|
| +1 ou plus | S'il accepte, et son prix |
| +0 | S'il accepte |
| −0 | Rien |
| −1 ou moins | Rien, et il a compris |

(DSLF 096 l.25-28)

#### Pot-de-vin › Son prix

1. **Le prix de base**, selon son Statut : Bronze, 2d10 sous par niveau. Argent, 1d10 pistoles par niveau. Or, 1 CO par niveau. (DSLF 096 l.9-11)
2. **Est-il honnête ?** Le MJ lance 1d10, et multiplie : (DSLF 096 l.13)

| 1d10 | Crime Mineur | Modéré | Grave | Odieux |
|---|---|---|---|---|
| 1–2, incorruptible | non | non | non | non |
| 3–8, souple | × 1 | × 3 | × 5 | non |
| 9–10, vénal | × 1 | × 2 | × 4 | × 10 |

(DSLF 096 l.13-18)

### Preuves

**Qui, quand** (DSLF 096 l.5) :

> « During the legal process there are points when an offer of money might help make the trouble go away. The Watch may be bribed during an arrest, the Prosecution may be bribed during a trial, and the guards may be bribed during incarceration. If an attempt to bribe is made, the GM should consider who it is aimed at and how corruptable they are. The table is representative of most Humans of the Old World. » — DSLF 096 l.5

**Prix de base par Statut** (DSLF 096 l.7-11) :

> « An NPC's Status gives an idea of how much money they require to look the other way, lose paperwork, leave a cell door unlocked, or otherwise act to help a criminal. The total needed depends on the severity of the crime. » — DSLF 096 l.7

> « **Brass** — 2d10 pennies per level. **Silver** — d10 shillings per level. » — DSLF 096 l.9

> « **Gold** — 1 gold crown per level. » — DSLF 096 l.11

C'est la table VF de la somme gagnée par Standing (LDB 08 l.114-118) : 2d10 sous de cuivre, 1d10 pistoles d'argent, 1 couronne d'or.

**Intégrité et prix** (DSLF 096 l.13-18), table reproduite telle quelle :

| WILLINGNESS TO TAKE A BRIBE | | |
|---|---|---|
| D10 | Integrity | Price |
| 1 – 2 | Incorruptable | Does not take bribes |
| 3 – 8 | Pliable | Trivial: Status<br>Moderate: Status times 3<br>Serious: Status times 5<br>Henious: Will not take bribes |
| 9 – 10 | Venal | Trivial: Status<br>Moderate: Status times 2<br>Serious: Status times 4<br>Henious: Status times 10 |

**Exemple du livre** (DSLF 096 l.20) :

> « *Example: A Watchman (Status Silver 1) being asked to overlook a theft of 2 GC (pilfering: Trivial) who is of Pliable Integrity may accept a bribe of 1D10 Shillings. A Watch Sergeant (Status Silver 3) being asked to overlook the vandalism of a lighthouse (damage of navagational facility: Serious) who is of Venal Integrity may accept a bribe of (3D10 times 4) 12D10 Shillings.* » — DSLF 096 l.20

**Test de Bribery** (DSLF 096 l.22-28), table reproduite telle quelle :

| BRIBERY SKILL TEST TABLE | |
|---|---|
| SL | Result |
| +1 or more | You guess the target's Integrity, and Price. |
| +0 | You guess the target's Integrity. |
| -0 | You have no idea if the target will take a bribe. |
| -1 or less | You have no idea if the target will take a bribe. The target knows you are trying to bribe them. |

**Rapprochement VF : Subornation.** Le LDB a sa propre règle : [Subornation](competences.md#subornation-soc--base).

« Un Test de **Subornation** réussi vous indique si une cible peut être soudoyée. Si oui, votre MJ détermine secrètement le prix de sa coopération en utilisant le Revenu de la cible (voir page 52), en augmentant le montant en fonction de son honnêteté habituelle et du risque encouru en acceptant le pot-de-vin. Puis vous estimez ce montant cible et le MJ vous indiquera » (LDB 09 l.539)

La suite de la phrase est au folio suivant (LDB 09 l.542) : le MJ dit si l'estimation est supérieure, inférieure ou égale, et chaque DR donne une estimation de plus. Le Talent [Suborneur](talents.md#suborneur) réduit le coût de base de 10 % par niveau, au plus bas à 10 % du montant d'origine (LDB 11 l.63).

**Écarts entre les deux livres** : (1) le LDB fait partir le prix du Revenu et laisse au MJ la hausse selon l'honnêteté et le risque (LDB 09 l.539), DSLF la chiffre par l'Intégrité et la gravité (DSLF 096 l.17-18) ; (2) au LDB, un succès dit si la cible peut être soudoyée puis ouvre des estimations (LDB 09 l.539-542), chez DSLF, +1 DR et plus révèle l'Intégrité et le prix, +0 l'Intégrité seule (DSLF 096 l.25-26). DSLF ne renvoie pas à la règle du LDB et ne dit pas laquelle prime.

Points laissés ouverts : la Difficulté du Test ; l'effet d'un pot-de-vin payé au procureur (*the Prosecution*, DSLF 096 l.5) sur l'issue du procès ; le degré *Trivial*, non défini (voir [Crimes par Carrière](#crimes-par-carrière-crimes-by-career)).

Défauts du texte : *Incorruptable* et *Henious* (DSLF 096 l.16-18), *navagational* (DSLF 096 l.20) ; l'exemple écrit *(3D10 times 4) 12D10* (DSLF 096 l.20), deux tirages de même moyenne mais de dispersion différente ; la table dit *Status times 4*.

Autre emploi : les mêmes règles servent au chasseur de primes pour délier les langues (DSLF 104 l.9).

**Implémente :** [État calculé](../implemente.generated.md#4ejusticepot-de-vin-bribery)

---

## Hors-la-loi (Outlaws)

**Source :** DSLF 097 l.3-17

### Règle

#### Hors-la-loi › Le devenir

**Tu fuis la justice, tu t'évades, ou tu ne paies ni tes impôts ni tes dettes.** Un noble peut aussi te déclarer hors-la-loi chez lui. (DSLF 097 l.5-7)

**On te poursuit peu** hors de la ville. Sauf si ta victime peut payer un bon chasseur de primes. (DSLF 097 l.7)

#### Hors-la-loi › Revenir sur les lieux

**Chaque jour, Test de Discrétion Intermédiaire (+0) opposé à la Perception.** Raté, on t'a reconnu. Un déguisement ou un nouveau nom t'aide. (DSLF 097 l.15-17)

#### Hors-la-loi › Être gracié

- **Un procès** qui te dit innocent. (DSLF 097 l.9)
- **L'Empereur**, partout. **Un comte électeur**, dans sa province. (DSLF 097 l.9)

### Preuves

**Qui le devient** (DSLF 097 l.5-7) : fugitif accusé, évadé, mauvais payeur ; un noble peut déclarer hors-la-loi un résident de son fief.

> « Many outlaws in the Empire are fugitives, evading justice when accused of a crime, or escaping after being convicted. Failure to pay taxes or debts can also lead to this fate, especially when the Electors need coin to field an army. » — DSLF 097 l.5

> « Nobles can declare a resident of their fief an outlaw, although many of them would consider it beneath their station and refer the matter to the nearest court. » — DSLF 097 l.7

**Poursuite** (DSLF 097 l.7) :

> « Watch sergeants aren't concerned with pursuing convicts beyond the city walls, and road wardens usually consider their job done after wanted bills are posted. Fugitives are rarely caught, unless the victim or their family can afford to hire a competent bounty hunter. » — DSLF 097 l.7

**Grâce** (DSLF 097 l.9) :

> « Outlaws can be pardoned by reporting for trial and being found not guilty. The Emperor can grant pardons to any citizen of Sigmar's lands, and Elector Counts are empowered to pardon outlaws within their provinces. » — DSLF 097 l.9

**Life Outside the Law** (DSLF 097 l.11-15) : le MJ fixe avec le joueur où et comment le Personnage est devenu hors-la-loi.

> « If they come within reach of the authorities they crossed, there is a risk of them being recognised. Disguises and a new identity will allay this risk. » — DSLF 097 l.15

> « Most outlaw characters' background should have an infrequent, moderate impact on the game – it's fun for it to come up every now and again, but constant pursuit and conflict would interrupt the flow of the game. » — DSLF 097 l.15

**Règle** (DSLF 097 l.17) :

> « **Rules:** When returning to a location where an outlaw (allegedly) committed their crimes, make an **Opposed Challenging (+0) Stealth/Perception** Test each day. If this is failed, they have been recognised and the GM can decide the consequences of this. Is the watch tipped off, or is it old friends who notice and are delighted to help the outlaw. » — DSLF 097 l.17

Test opposé : [Tests opposés](tests.md#tests-opposés). Le texte ne dit pas qui oppose sa Perception, ni de combien déguisement et identité nouvelle allègent le risque (DSLF 097 l.15).

Autres sources du statut dans cette fiche : peine sérieuse (DSLF 090 l.27), évasion (DSLF 095 l.17), libération du poste (DSLF 085 l.19). La vie de bande, le fief et les chasseurs de primes (DSLF 098 à 105) ne sont pas couverts ici.

**Implémente :** [État calculé](../implemente.generated.md#4ejusticehors-la-loi-outlaws)

---

## Gouverner une ville : conseils, seigneurs, impôts

Aucun livre ne donne une règle générale : chaque ville décrite tranche à sa manière.

| Ville | Qui décide | Comment |
|---|---|---|
| Diesdorf | le Baronnet ; sans lui, le conseil | présent, il décide et le conseil l'avise ; absent, la majorité de ceux qui sont dans la chambre [EERC 100 l.63] |
| Middenheim | le Graf seul édicte les lois | onze personnes ou groupes pèsent 17 votes d'influence ; 9 l'emportent [PDT 22 l.37-53] |
| Kemperbad | un Conseil des treize, élu par les guildes et les familles les plus puissantes | l'Empereur peut nommer un conseiller ou lui mettre son véto, ce qu'il n'a jamais fait [MSR 22 l.21] ; les conseils des villes libres réunissent les plus anciens des guildes et des cultes [EDOC 016 l.7] |
| Bögenhafen | un conseil de 15 sièges, une fois par mois | 8 aux marchands, 5 à d'autres guildes, 1 à un artisan, 1 au culte de Sigmar ; le Premier magistrat siège sans voter [EDO 74 l.9-16] |

**Peser sur une voix** (Diesdorf) : un Test de Charme ou d'Intimidation Accessible (+20), de plus en plus dur à chaque reprise ; qui y a trop recours se rend le conseiller hostile. Le capitaine Hayek ne vote qu'en cas de blocage [EERC 100 l.63].

**Peser autrement** : les règles générales de la persuasion valent au conseil.
- *Le discours* gagne d'un Test de Charme un nombre de cibles égal au Bonus de Sociabilité + DR, à commencer par celles à la plus faible Force Mentale ; une foule non réceptive s'oppose, à 35 en général ; un Échec Stupéfiant la met en colère [LDB 09 l.91-93]. Orateur multiplie ce nombre [LDB 10 l.862-880], Grand orateur ajoute des DR [LDB 10 l.518].
- *Le mensonge* est un Test opposé à l'Intuition de qui écoute : [Tests sociaux courants](../5e/carrieres.md#tests-sociaux-courants) ; à qui a le Talent Menteur, nul ne s'oppose [LDB 10 l.792].
- *Le pot-de-vin* suit [ses propres règles](#pot-de-vin-bribery).
- Un siège à plusieurs vote d'un bloc : au discours comme au pot-de-vin, il suit quand la majorité des siens est gagnée. Valeur maison, le livre comptant des personnes [LDB 09 l.91].

**Le vote** est secret, sur un papier mis en corbeille [EERC 102 l.17].

**L'humeur de la rue** suit les décisions : [préparer une ville à un siège](combat.md#eerc--préparer-une-ville-à-un-siège). Un couvre-feu de nuit réduit les tensions s'il occupe cinquante soldats ; sans eux, il a l'effet inverse [EERC 108 l.39].

**Les alliances de Bögenhafen** : les conducteurs suivent les guildes d'artisans, les médecins, les tisserands et les tailleurs soutiennent les marchands, les débardeurs votent toujours contre les conducteurs [EDO 74 l.34].

**L'impôt** : dans la plupart des domaines, une taxe annuelle d'au moins 10 pistoles par personne d'au moins dix ans qui a reçu sa prédiction ; les conseils municipaux paient de leurs taxes les armées, les patrouilleurs, les murs, les bâtiments et les services [EDOC 027 l.5-7].

**Les rues** : à Middenheim, la Komission pour les Travaux Publics entretient les rues, les parcs, les monuments et les égouts, et emploie plusieurs travailleurs [MCLB 30 l.38] ; un balayeur est de Statut Bronze 3 [NADJ 16 l.284].

> « Mais quand il ne l'est pas, ceux qui sont présents dans la chambre peuvent voter et une majorité est requise pour qu'une décision soit adoptée. » — `EERC 100 l.63`

> « Cinquante soldats doivent être affectés à superviser le couvre-feu, quel qu'il soit. » — `EERC 108 l.39`

**Sources RAW** :
- `EERC 100 l.63` — le conseil de Diesdorf, le vote, le Test sur une voix.
- `LDB 09 l.91-93`, `LDB 10 l.518, l.792, l.862-880` — le discours, le mensonge et leurs Talents.
- `PDT 22 l.37-53` — les votes d'influence sur le Graf de Middenheim.
- `MSR 22 l.21-25` — le Conseil des treize et les impôts de Kemperbad.
- `EDO 74 l.5-34` — le conseil de Bögenhafen et les alliances de ses guildes.
- `EDOC 016 l.3-11, EDOC 027 l.5-7` — seigneurs et villes libres, impôts.
- `MCLB 30 l.38` — les travaux publics de Middenheim ; `NADJ 16 l.284` — le Statut des balayeurs.

**Implémente :** [État calculé](../implemente.generated.md#4ejusticegouverner-une-ville-conseils-seigneurs-impots)

---

## Vassaux, fiefs et mariages entre maisons

**Prêter serment.** Le territoire du Grand Prince du Reikland est divisé en fiefs, dont les seigneurs lui prêtent directement serment [LDB 54 l.5]. Chaque vassal en fait ce qu'il veut et en répartit les fiefs entre sa famille et ses amis ; un nouveau titre
héréditaire demande l'accord du Prince et de la Diète [LDB 54 l.84].

**Ce que doit un vassal.** Au moins un régiment levé et entretenu pour l'Armée d'État, employé en temps de paix comme veilleurs, patrouilleurs routiers ou gardes [LDB 54 l.86].

**Le mariage** renforce deux maisons, marchandes comme nobles [MSR 80 l.73].

**Louer ses épées.** Des mercenaires se louent à qui les paie, pour la durée d'un contrat [AA 21 l.5] ; des compagnies entières se sont formées un peu partout [AA 19 l.5]. Leur loyauté va souvent à la bourse la mieux remplie, certains changent de camp en pleine campagne, et l'employeur qui viole son contrat s'expose à leur vengeance [AA 19 l.11].

**La licence de recrutement.** Dans l'Empire, qui veut lever plus de quelques hommes d'armes l'achète au dirigeant local, un noble ou le conseil d'une ville franche ; elle vaut sur son territoire [AA 21 l.35-37]. En Tilée, le contrat se signe à la guilde des mercenaires, au temple de Myrmidia, qui en garde un exemplaire [AA 21 l.33].

**Commander des mercenaires.** Un combat peut décider qui mène : à Alteberg, l'ogre Ulfug, insulté de devoir rendre des comptes au capitaine Trott, le défiera s'il entend quoi que ce soit de fâcheux à son sujet [AU2 55 l.83].

**Devoir plutôt que payer.** Les puissants préfèrent souvent qu'on leur doive une Faveur plutôt que de l'argent [LDB 23 l.141] : une Faveur promise emporte un accord refusé, valeur maison. La Faveur elle-même : [Faites-moi une Faveur !](activites.md#faites-moi-une-faveur-).

**Non chiffré.** Aucun livre ne donne la durée d'une trêve, le montant d'un tribut, le terme d'un contrat ni ce qu'une faction exige d'un allié : valeurs maison, règle optionnelle `diplomatie` ; ni le prix d'une compagnie entière ou d'une licence : valeurs maison, règle optionnelle `compagnies-franches`. La loyauté d'un vassal hors la loi : [un fief de bandes](hors-la-loi.md).

> « La plupart des Domaines du Reikland sont féodaux, composés de plus petits fiefs dirigés par des vassaux, dont beaucoup portent des titres héréditaires séculaires. » — `LDB 54 l.86`

> « La famille Haagen pourrait faire partie des contacts commerciaux des Blucher à Marienburg, et un mariage entre un fils Blucher et une fille Haagen renforcerait ces deux maisons. » — `MSR 80 l.73`

**Sources RAW** :
- `LDB 54 l.5, l.84-86` — les Domaines du Reikland, leurs vassaux et leurs obligations.
- `MSR 80 l.73` — un mariage entre deux maisons marchandes.
- `AA 19 l.5, l.11, AA 21 l.5, l.33-37` — les mercenaires, leur contrat, leur loyauté et leur licence.
- `AU2 55 l.83` — un mercenaire qui défie son capitaine.
- `LDB 23 l.141` — une Faveur plutôt que de l'argent.

**Implémente :** [État calculé](../implemente.generated.md#4ejusticevassaux-fiefs-et-mariages-entre-maisons)
