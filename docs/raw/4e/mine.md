# Atlas RAW — Mine (Salzenmund: City of Salt & Silver)

> Référentiel **autosuffisant** des règles du cœur **4e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> ⚠️ Agent-généré, citations et tables extraites du livre par script. Chaque champ **Implémente** référence
> le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Mine : droit de l'exploiter (Legitimate or Illegal)](#mine--droit-de-lexploiter-legitimate-or-illegal)
- [Prospecter un filon (How Large a Strike)](#prospecter-un-filon-how-large-a-strike)
- [Personnel de la mine (Staff)](#personnel-de-la-mine-staff)
- [Équipement de la mine (Mining Equipment)](#équipement-de-la-mine-mining-equipment)
- [Événements de la mine (Mine Events)](#événements-de-la-mine-mine-events)

---

## Mine : droit de l'exploiter (Legitimate or Illegal)

**Source :** Salzenmund 65 l.23-29

### Règle

#### Trouver un filon › À qui est la terre

**Le droit de creuser** appartient à l'Électeur, à l'autorité du coin, ou au premier qui se déclare, selon la province. Au Nordland, l'Électeur le délègue à la Guilde des Orfèvres. (Salzenmund 65 l.25)

**Sans licence**, là où il en faut une : une forte amende et tous tes biens saisis, au mieux. (Salzenmund 65 l.27)

**Sur une terre naine**, un tribunal ou une commission commune règle les litiges, comme la Court of Equity d'Altdorf pour les Montagnes Grises. Pour qui creuse en cachette, la justice des Nains est rapide et définitive. (Salzenmund 65 l.29)

### Preuves

Le droit minier change d'une province à l'autre (Salzenmund 65 l.25) :

> « In some Grand Provinces, mining rights are the property of the elector, who licences them to others. This is the case in Nordland, although the elector historically delegates mining and licensing rights to the Silversmiths' Guild. » — Salzenmund 65 l.25

> « In others, mining rights belong to the local authority, or even to whoever can register a claim first. » — Salzenmund 65 l.25

Là où une licence existe, qui s'en passe risque une amende et la confiscation, sans valeur chiffrée (Salzenmund 65 l.27) :

> « A miner caught in such a situation is lucky to get off with a stiff fine and the confiscation of all his goods. » — Salzenmund 65 l.27

Les litiges avec une forteresse naine se tranchent devant des cours ou des commissions communes (Salzenmund 65 l.29). Le livre ne donne ni prix de licence ni durée d'instruction.

**Implémente :** [État calculé](../implemente.generated.md#4eminemine-droit-de-l-exploiter-legitimate-or-illegal)

---

## Prospecter un filon (How Large a Strike)

**Source :** Salzenmund 65 l.35-66

### Règle

#### Trouver un filon › Prospecter

1. **Cherche une semaine au moins**, là où le MJ juge qu'il peut y avoir quelque chose. (Salzenmund 65 l.37)
2. **Test de Perception (−30)**, avec ces DR en plus ou en moins : (Salzenmund 65 l.37)

| Ce qui joue | DR |
|---|---|
| Test de Savoir (Géologie) (+0) réussi | +1 |
| Test de Savoir (Local) (−10) réussi | +1 |
| Test de Ragot (−20) réussi | +1 |
| Seconde vue, et reconnaître Chamon | +1 |
| 2 semaines de plus, ou davantage | +1 |
| L'entité appelée Gnistre est passée par là | +2 |
| D'autres prospecteurs cherchent dans le coin | −1 |
| Des prospecteurs ont déjà fouillé | −2 |
| Des prospecteurs nains ont déjà fouillé | −4 |

(Salzenmund 65 l.41-51)

Un compagnon peut faire les Tests de Savoir et de Ragot, ou prêter sa Seconde vue. (Salzenmund 65 l.43, Salzenmund 65 l.44, Salzenmund 65 l.45, Salzenmund 65 l.46)

#### Trouver un filon › Ce que tu trouves

| DR | Le filon | Mineurs |
|---|---|---|
| +6 ou plus | Filon mère | 20 au plus |
| +4 ou +5 | Riche veine | 10 au plus |
| +2 ou +3 | Coup de chance | 5 au plus |
| +0 ou +1 | Maigre filon | 2 au plus |
| −0 ou −1 | rien | |
| −2 ou −3 | rien, et un outil cassé | |
| −4 ou −5 | rien, un outil cassé, et une chute de 1d10 mètres | |
| −6 ou moins | rien, et te voilà chez des Hommes-bêtes, des Gobelins ou des Nains | |

(Salzenmund 65 l.57-66)

### Preuves

Une semaine au moins passée à explorer un terrain susceptible d'être riche ouvre un Test de Perception (Salzenmund 65 l.37) :

> « A Character spending at least a week exploring an area — assuming it is an area the GM thinks could hold mineral wealth — can make a **Very Hard (–30) Perception** Test to see if they find something. The Perception Test can be modified by various factors. » — Salzenmund 65 l.37

**Facteurs de prospection** (Salzenmund 65 l.41-51), reproduits tels quels :

| Factor | Modifier |
|---|---|
| Character (or accompanying friend) passes an initial **Challenging (+0) Lore (Geology)** Test. | +1 SL |
| Character (or accompanying friend) possesses the *Second Sight* Talent and can recognise Chamon. | +1 SL |
| Character (or accompanying friend) passes an initial **Difficult (–10) Lore (Local)** Test. | +1 SL |
| Character (or accompanying friend) passes an initial **Challenging (–20) Gossip** Test. | +1 SL |
| The entity known as Gnistre has been in (or under) the vicinity recently. | +2 SL |
| Additional 2 weeks or more spent searching. | +1 SL |
| Other prospectors are searching around the vicinity. | –1 SL |
| Area has been picked over by prospectors before. | –2 SL |
| Area has been picked over by Dwarf prospectors before. | –4 SL |

**Taille du filon** (Salzenmund 65 l.57-66), reproduite telle quelle :

| SL | Result |
|---|---|
| +6 or more | Motherlode. Up to twenty miners can work the mine. |
| +4 to +5 | Rich Vein. Up to ten miners can work the mine. |
| +2 to +3 | Lucky Strike. Up to five miners can work the mine. |
| +0 to +1 | Hardscrabble. Up to two miners can work the mine. |
| –0 to –1 | Nothing. Try elsewhere. |
| –2 to –3 | Nothing. Broken tool. |
| –4 to –5 | Nothing. Broken tool. Suffer a fall of d10 yards. |
| –6 or more | Nothing. Prospectors stray into the territory of Beastmen, Goblins, or Dwarfs. Run! |

Ambiguïté : le facteur *Gossip* est imprimé *Challenging (–20)* (Salzenmund 65 l.46), alors que *Challenging* vaut (+0) à la ligne de *Lore (Geology)* (Salzenmund 65 l.43). Le livre ne tranche pas entre le mot et le nombre.

Le livre ne chiffre ni l'outil brisé ni la rencontre hostile (Salzenmund 65 l.64-66) ; la fuite qu'elle impose suit les règles de poursuite (LDB 15 l.88-108).

**Implémente :** [État calculé](../implemente.generated.md#4emineprospecter-un-filon-how-large-a-strike)

---

## Personnel de la mine (Staff)

**Source :** Salzenmund 65 l.68-80, Salzenmund 63 l.73-85

### Règle

#### Faire tourner la mine › Ce qu'elle rapporte

**Chaque mineur sort 1d10 − 1 CO de minerai d'argent par semaine.** Tu le paies là-dessus. (Salzenmund 65 l.76)

**Un maigre filon** se creuse seul, sans employé. (Salzenmund 65 l.70)

**Tu creuses seul, ou pour un patron ?** Prends plutôt l'Activité *Revenus*. (Salzenmund 65 l.33)

#### Faire tourner la mine › Le personnel

| | Par semaine | Ce qu'il apporte |
|---|---|---|
| Mineur | 1 CO 10 pistoles | son minerai |
| Contremaître | 12 CO | 70 en Commandement pour les Événements |
| Ingénieur | 6 CO | plus d'entretien à payer, et 65 en Métier (Ingénieur) pour les Événements |
| Alchimiste | 6 CO | 10 pistoles de minerai en plus par mineur et par semaine, et 65 en Savoir (Géologie) pour un nouveau filon |
| Juriste | 3 CO 12 pistoles | plus de Procès, et l'entretien de la guilde divisé par deux |

(Salzenmund 65 l.74-80)

**Chacun ne travaille que dans une mine.** (Salzenmund 65 l.70)

**Remplacer un mineur** blessé, corrompu ou paresseux : 3 CO la première semaine. (Salzenmund 65 l.76)

**Avec les employés d'*Aux Armes !***, le contremaître veille à ce que tous les mineurs travaillent bien. (Salzenmund 65 l.77)

**Quand un mineur fait un Test** : Escalade 40, Natation 50, Résistance 45, Perception 40, Calme 45. (Salzenmund 63 l.81)

### Preuves

Le revenu d'un mineur seul, ou salarié, relève de l'Activité *Income* ; les règles qui suivent valent pour la mine d'un Personnage (Salzenmund 65 l.33) :

> « The *Income* Endeavour (**WFRP,** page 198) suffices to determine the income of a single miner operating on their own or working as an employee. » — Salzenmund 65 l.33

Un maigre filon se creuse sans personnel, et un employé ne sert qu'une mine (Salzenmund 65 l.70) :

> « Running a mine costs money, except for a hardscrabble mine, which can be worked by the owner alone. Each member of staff only works a single mine, so if you own several mines but only employ one foreman you must choose which mine the foreman works at. » — Salzenmund 65 l.70

**Personnel** (Salzenmund 65 l.74-80), reproduit tel quel :

| Hireling  | Weekly Cost | Benefit                                                                                                                                                                                                                                              |
|-----------|-------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Miner     | 1 GC 10/–   | Each week the Miner produces d10–1 GC of silver ore. Their own wages must be paid out of this. An injured, corrupt, or unproductive Miner may be replaced, though this costs 3 GC for the first week as the new Miner is hired and learns the ropes. |
| Foreman   | 12 GC       | If using the Hireling rules from Up in Arms, a Foreman can ensure all Miners have a productive work ethic. Any events that require a Leadership Test may be made against the Foreman’s Leadership of 70.                                             |
| Engineer  | 6 GC        | Maintenance costs for equipment no longer have to be paid. Any events that require a Trade (Engineering) Test may be made against the Engineer’s Trade (Engineering) Skill of 65.                                                                    |
| Alchemist | 6 GC        | Each Miner produces 10 shillings extra of ore per week. The owner may also benefit from the Alchemist’s Lore (Geology) of 65 if a new find is discovered.                                                                                            |
| Lawyer    | 3 GC 12/–   | You may ignore the Legal Entanglements Event and the Maintenance spent on Guild Membership is halved.                                                                                                                                                |

Le profil du mineur, qui porte les Tests des Événements, est au même livre (Salzenmund 63 l.73-85) ; ses Compétences utiles ici :

> « **Skills:** Climb 40, Cool 45, Consume Alcohol 45, Endurance 45, Intuition 40, Lore (Local) 40, Melee (Two-Handed) 45, Outdoor Survival 40, Perception 40, Swim 50 » — Salzenmund 63 l.81

La Conscience professionnelle de chaque employé se tire aux règles des mercenaires d'*Aux Armes* (Salzenmund 65 l.72 ; [économie](economie.md#mercenaires--conscience-professionnelle)) :

> « The Hireling rules in **Up in Arms** can be used to quickly generate personality quirks and work ethics for individual members of staff. » — Salzenmund 65 l.72

Le contremaître rend productif tout mineur que cette table dit improductif (Salzenmund 65 l.77).

**Implémente :** [État calculé](../implemente.generated.md#4eminepersonnel-de-la-mine-staff)

---

## Équipement de la mine (Mining Equipment)

**Source :** Salzenmund 65 l.82-91

### Règle

#### Faire tourner la mine › L'équipement

| | Prix | Par mois | Ce qu'il apporte |
|---|---|---|---|
| Soufflets | 20 CO | 1 CO | plus d'Air épuisé |
| Canaris en cage | 1 CO | – | aide contre le Mauvais air |
| Monte-charge | 20 CO | 1 CO | 10 pistoles de minerai en plus par mineur et par semaine |
| Fortifications | 40 CO | – | plus d'Attaque |
| Pompes | 40 CO | 2 CO | plus d'Inondation |
| Guilde | 20 CO | 20 % des profits | aide contre plusieurs Événements |

(Salzenmund 65 l.84-91)

**Membre de la guilde**, ton Statut monte d'un Échelon pour les Tests de Charme et de Ragot. Tu peux apprendre Langue (Guilde), Signes secrets (Guilde) et *Étiquette (Guildes)* comme si ta Carrière les donnait. (Salzenmund 65 l.90)

### Preuves

**Équipement** (Salzenmund 65 l.84-91), reproduit tel quel :

| Item | Cost | Maintenance | Benefit |
|---|---|---|---|
| Bellows | 20 GC | 1 GC each Month | You may ignore the Suffocation Event. |
| Caged Canaries | 1 GC | — | Helps to mitigate the Bad Air Event. |
| Elevator | 20 GC | 1 GC each Month | Each Miner produces 10 shillings extra of ore per week. |
| Fortification | 40 GC | — | You may ignore the Attack! Event. |
| Guild Membership | 20 GC | 20% of profits | Mitigates certain Events. Your status improves by 1 Tier for the purpose of Charm and Gossip Tests and you may take the Skills Language (Guilder), Secret Signs (Guilder), and the *Etiquette (Guilders)* Talent as if they were available to your career. |
| Pumps | 40 GC | 2 GC each Month | You may ignore the Flooding Event. |

L'adhésion à la guilde figure dans la même table ; elle prend une part des profits au lieu d'un entretien fixe (Salzenmund 65 l.90).

**Implémente :** [État calculé](../implemente.generated.md#4emineequipement-de-la-mine-mining-equipment)

---

## Événements de la mine (Mine Events)

**Source :** Salzenmund 65 l.93-151

### Règle

#### Faire tourner la mine › Événements

**Lance 1d100 à la fin de chaque mois**, ou à chaque intermède. (Salzenmund 65 l.95)

| 1d100 | Ce qui arrive |
|---|---|
| 01–50 | **Mois calme.** Rien. |
| 51–53 | **Le filon s'épuise.** Il baisse d'un cran. Un maigre filon ne donne plus rien. |
| 54–55 | **Une découverte.** Si tu diriges la mine toi-même, Test de Perception (+0) pour trouver un nouveau filon. Sinon, un de tes employés le prend et devient ton concurrent. |
| 56–65 | **Inondation.** Sans pompes, 1d10 mineurs font un Test de Natation (+0) ou se noient, et la mine ferme deux semaines. |
| 66–68 | **Du cœur à l'ouvrage.** Chaque mineur sort 1 CO de minerai en plus ce mois-ci. |
| 69–74 | **Attaque !** Des voleurs de concession, des barons pillards ou des Peaux-Vertes. Sans fortifications, tu perds 2d10 employés. S'il n'en reste aucun, la mine est prise. La guilde aide à lever une troupe pour la reprendre, si tu es à jour. |
| 75–78 | **Procès.** On conteste ta mine. Rien si tu as un juriste ou la guilde. Sinon, 1d10 mois sans rien sortir, et il te faut engager un juriste dans ce délai, ou réussir un Test de Charme (−30), pour garder la mine. |
| 79–83 | **Grève.** Avec la guilde, les meneurs sont vite remplacés. Sinon, Test de Commandement (+0), par toi ou le contremaître. Raté : plus de travail sans 6 sous de plus par semaine et par mineur. |
| 84–87 | **Un voleur.** Un employé au hasard te prend 2d10 pistoles de minerai par semaine. À la fin du mois suivant, Test de Ragot (−20) pour savoir qui. Raté : il l'apprend et file avec 1d10 CO de minerai. |
| 88–90 | **Mauvais air.** Chaque mineur fait un Test de Résistance (−10), ou (+20) avec des canaris. Raté : le gaz l'emporte. |
| 91–94 | **Air épuisé.** Sans soufflets, tu perds 1d10 mineurs. |
| 95–97 | **Éboulement.** Test de Métier (Ingénieur) (−10), par toi ou l'ingénieur. Réussi : une semaine de travail perdue à étayer. Raté : 2d10 mineurs sont coincés, et font un Test d'Escalade (−10) ou meurent. |
| 98–99 | **Une panne.** Un équipement au hasard. Test de Métier (Ingénieur) (−20), par toi ou l'ingénieur. Raté : il faut le racheter. |
| 00 | **Nouvelle veine.** Cinq mineurs de plus peuvent y travailler. |

(Salzenmund 65 l.99, Salzenmund 65 l.103, Salzenmund 65 l.107, Salzenmund 65 l.111, Salzenmund 65 l.115, Salzenmund 65 l.119, Salzenmund 65 l.123, Salzenmund 65 l.127, Salzenmund 65 l.131, Salzenmund 65 l.135, Salzenmund 65 l.139, Salzenmund 65 l.143, Salzenmund 65 l.147, Salzenmund 65 l.151)

### Preuves

À la fin de chaque mois, ou à chaque intermède, le propriétaire tire un Événement (Salzenmund 65 l.95) :

> « At the end of every month, or during any period of downtime, the owner of the mine must roll to see if any event occurs at the mine. » — Salzenmund 65 l.95

Le jet est un d100 dont les bandes sont les titres des rangées (Salzenmund 65 l.97-149).

**01–50: Quiet Month** (Salzenmund 65 l.97) :

> « Nothing occurs this month, and the mine operates as it usually does. » — Salzenmund 65 l.99

**51–53: Petering Out** (Salzenmund 65 l.101) :

> « It isn't possible to draw as much wealth from the mine as it was previously. If the strike was a Motherlode, it becomes a Rich Vein. If it was a Rich Vein, it becomes a Lucky Strike. If it was a Lucky Strike, it becomes Hardscrabble. If it was Hardscrabble, it stops producing altogether. » — Salzenmund 65 l.103

**54–55: New Find** (Salzenmund 65 l.105) :

> « Another promising area is discovered. If the owner is actively managing the site they may make a **Challenging (+0) Perception** Test to discover a new strike. If they are not, then one of their employees claims the area and sets themself up as a competitor. » — Salzenmund 65 l.107

**56–65: Flooding** (Salzenmund 65 l.109) :

> « Unless the mine is equipped with pumps, it floods; d10 Miners must make **Challenging (+0) Swim** Tests or be drowned, and the mine cannot be worked for two weeks. » — Salzenmund 65 l.111

**66–68: Inspired Workforce** (Salzenmund 65 l.113) :

> « Everyone seems to be getting on well with their work this month. Each miner produces an extra 1 GC worth of ore. » — Salzenmund 65 l.115

**69–74: Attack!** (Salzenmund 65 l.117) :

> « Claim jumpers, robber barons, or Greenskins try to seize the mine. If the mine is fortified, the attackers seek easier pickings elsewhere. Otherwise 2d10 employees are lost. If this reduces the employees to zero the mine is overrun by the attackers. The guild help organise a military force to retake the mine if you are a paid-up member. » — Salzenmund 65 l.119

**75–78: Legal Entanglements** (Salzenmund 65 l.121) :

> « Someone contests your claim in court. If you have a Lawyer as an employee, or are a member of a guild, this is settled without further consequence. If not, d10 months of productivity are lost and you must either hire a Lawyer during this time or lose the mine unless you pass a **Very Hard (–30) Charm** Test. » — Salzenmund 65 l.123

**79–83: Labour Strike** (Salzenmund 65 l.125) :

> « The Miners want to be paid more money. If you are a member of a guild then mutinous elements of the workforce are easily replaced. Otherwise you (or the Foreman) must make a **Challenging (+0) Leadership** Test. If the Test is failed the Miners stop working unless their pay is increased by –/6 per week. » — Salzenmund 65 l.127

**84–87: Corruption** (Salzenmund 65 l.129) :

> « Randomly determine a member of the workforce. They steal 2d10 shillings worth of ore from you each week. At the end of the next month, you may make a **Hard (–20) Gossip** Test to work out which member of staff it is, but if the Test is failed they learn of your investigation, and abscond with d10 GC worth of ore. » — Salzenmund 65 l.131

**88–90: Bad Air** (Salzenmund 65 l.133) :

> « Noxious and explosive gasses seep into the mine. Each Miner must make a **Difficult (–10) Endurance** Test or succumb to the gas. If you have equipped the mine with Caged Canaries this becomes an **Average (+20) Endurance** Test. » — Salzenmund 65 l.135

**91–94: Suffocation** (Salzenmund 65 l.137) :

> « Miners in the deepest parts of the mine use up their air supply. If the mine is equipped with bellows, there is no detrimental effect. If not, d10 Miners are lost. » — Salzenmund 65 l.139

**95–97: Cave In** (Salzenmund 65 l.141) :

> « A large section of the mine collapses. The owner of the mine, or an Engineer employed at the mine, can take a **Difficult (–10) Trade (Engineer)** Test. If this is passed, the early signs of the cave-in are spotted in time and the only consequence is a lost week of work as Miners are employed in excavating earth and placing props. If not, 2d10 Miners are trapped and must pass a **Difficult (–10) Climb** Test or are lost. » — Salzenmund 65 l.143

**98–99: Equipment Malfunction** (Salzenmund 65 l.145) :

> « A randomly determined piece of equipment wears out. The owner of the mine, or an Engineer employed at the mine, can take a **Hard (–20) Trade (Engineer)** Test. If this is passed, running repairs rescue the equipment in time; if not, a new piece of equipment must be sourced. » — Salzenmund 65 l.147

**00: New Seam** (Salzenmund 65 l.149) :

> « Another seam of ore is discovered in the mine. An additional five Miners may be employed to work the site. » — Salzenmund 65 l.151

**Implémente :** [État calculé](../implemente.generated.md#4emineevenements-de-la-mine-mine-events)
