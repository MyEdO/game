# Atlas RAW — Forteresses naines (Lords of Stone and Steel)

> Référentiel **autosuffisant** des règles du cœur **4e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> ⚠️ Agent-généré + vérifié (passe adversariale). Chaque champ **Implémente** référence
> le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Les forteresses et leur relevé](#les-forteresses-et-leur-relevé)
- [Hospitalité naine : un non-Nain en forteresse](#hospitalité-naine--un-non-nain-en-forteresse)
- [Événements de karak (table 1d100)](#événements-de-karak-table-1d100)
- [Activité : personnaliser un objet](#activité--personnaliser-un-objet)
- [Activité : brasser une fournée](#activité--brasser-une-fournée)
- [Activité : concocter du feu-dragon](#activité--concocter-du-feu-dragon)
- [Activité : jurer un serment](#activité--jurer-un-serment)
- [Bière de brassin : force et particularités](#bière-de-brassin--force-et-particularités)
- [Activité : prononcer le Serment de Tueur](#activité--prononcer-le-serment-de-tueur)
- [Humeur des Nains (table 1d10)](#humeur-des-nains-table-1d10)
- [Tueurs : devoirs du rang et Gardes de Grimnir](#tueurs--devoirs-du-rang-et-gardes-de-grimnir)
- [Savoir (Runes)](#savoir-runes)
- [Canon des Barbe-de-Bronze](#canon-des-barbe-de-bronze)
- [Engloutisseur (Ogre Gorger)](#engloutisseur-ogre-gorger)
- [Dragon de magma et son feu de soufre](#dragon-de-magma-et-son-feu-de-soufre)
- [Idole sauvage de Gork (ou Mork) et son Rituel](#idole-sauvage-de-gork-ou-mork-et-son-rituel)
- [Maladies du Clan Morbidus](#maladies-du-clan-morbidus)
- [Activités de forteresse — LSS 42, 48](#activités-de-forteresse--lss-42-48)
- [Rancunes — DPG 22](#rancunes--dpg-22)
- [Gromril — DPG 23](#gromril--dpg-23)

---

## Les forteresses et leur relevé

**Source :** LSS 15 l.65-144

### Règle

#### Les forteresses et leurs environs › Lire les tables

- **T/R** : la Taille (1 hameau, 2 village, 3 ville, 4 forteresse), puis la Richesse, comme pour le *Commerce sur les fleuves*. (LSS 15 l.138)
- **Soldats** : la garnison, toujours prête, puis la milice, levée au besoin. « a », bien entraînés et équipés ; « b », moyens ; « c », mal entraînés, avec parfois leur propre équipement. (LSS 15 l.140, LSS 15 l.142, LSS 15 l.144)

#### Les forteresses et leurs environs › Montagnes du Bord du Monde

| Lieu | T/R | Produits | Soldats |
|---|---|---|---|
| **Karaz-a-Karak** | = | = | = |
| **Zhufbar** | = | = | = |
| **Karak Kadrin** | = | = | = |
| Khazid Rhyn | = | = | = |
| **Karak aux Huit Pics** | = | = | = |
| **Karak Azul** | = | = | = |
| **Kazad Migdhal** | = | = | = |
| **Barak Varr** | = | = | = |
| Khazid Varrwyndak | = | = | = |

(LSS 15 l.70-78)

#### Les forteresses et leurs environs › Montagnes Noires

| Lieu | T/R | Produits | Soldats |
|---|---|---|---|
| **Karak Hirn** | = | = | = |
| Grung Rakadem | = | = | = |
| Khazid Grentaz | = | = | = |
| Khazid Svarkungor | = | = | = |
| **Karak Angazbar** | = | = | = |
| Grung Tepskaf | = | = | = |
| Kazad Nardak | = | = | = |
| Migdhal Vongalbavak | = | = | = |
| **Karak Gantuk** | = | = | = |
| Grung Trag | = | = | = |
| Khazid Hafak | = | = | = |
| Kazad Zhum | = | = | = |

(LSS 15 l.80-91)

#### Les forteresses et leurs environs › Voûtes

| Lieu | T/R | Produits | Soldats |
|---|---|---|---|
| **Karak Izor** | = | = | = |
| Grung Byrn | = | = | = |
| Hochstadt | = | = | = |
| Khazid Algikarag | = | = | = |
| Khazid Nekewukaz | = | = | = |
| **Karak Eksfilaz** | = | = | = |
| Grung Mizpal | = | = | = |
| Kazad Frukund | = | = | = |
| **Karak Bhufdar** | = | = | = |
| **Karak Kaferkammaz** | = | = | = |
| Grung Wyruvalk | = | = | = |
| Mont Grace | = | = | = |
| **Karak Grom** | = | = | = |
| Domatburg | = | = | = |
| Kazad Sedazund | = | = | = |
| Khazid Urbaz | = | = | = |

(LSS 15 l.93-108)

#### Les forteresses et leurs environs › Montagnes Grises

| Lieu | T/R | Produits | Soldats |
|---|---|---|---|
| **Grimhold** | = | = | = |
| **Karak Norn** | = | = | = |
| Bergheim | = | = | = |
| Khazid Grimaz | = | = | = |
| Khazid Thran | = | = | = |
| **Karak Azgaraz** | 4/4 | Luxe (argent), Métal, Commerce | 200 a ; 3 200 b |
| Comptoir d'Azgaraz | = | = | = |
| Grimbringrungaz | = | = | = |
| Auberge de la Croix d'argent | = | = | = |
| **Karak Ziflin** | 4/? | Métal, Commerce | 180 a ; 2 800 b |
| Grung Ardzufak | = | = | = |
| Kazad Elgazund | = | = | = |

(LSS 15 l.110-121)

#### Les forteresses et leurs environs › Norsca

| Lieu | T/R | Produits | Soldats |
|---|---|---|---|
| **Kraka Drak** | = | = | = |
| Grung Kuldungor | = | = | = |
| Khazid Ravik | = | = | = |
| **Kraka Ravnsvake** | 4/4 | Luxe (okrinaduraz), Métal, Commerce | 2 000 a ; 14 000 b |
| Grung Stekbrud | = | = | = |
| Khazid Bordkarag | = | = | = |
| Sjoktraken | = | = | = |
| **Kraka Dorden** | = | = | = |
| Grung Dobekzhuf | = | = | = |
| **Grung Trakekarag** | = | = | = |
| Khazid Fneldurk | = | = | = |
| **Kraka Ornsmotek** | = | = | = |
| Grung Diratduraz | = | = | = |
| Kazad Dumund | = | = | = |

(LSS 15 l.123-136)

### Preuves

Le relevé donne à chaque place sa Taille, son souverain, sa population, sa Richesse, ses produits et sa garnison (LSS 15 l.67-136), avec sa légende (LSS 15 l.138-144) :

> « **Size:** 1 = Hamlet, 2 = Village, 3 = Town, 4 = Hold **W** = Wealth (see **Death on the Reik Companion**, page 71) » — LSS 15 l.138

> « **Garrison/Militia** = A Garrison is made up of Dwarf warriors, available at all times. A Militia is raised from the local populace, and available only when the need arises. The letter after the number refers to quality. » — LSS 15 l.140

> « **a** — properly drilled, well trained and equipped soldiers. **b** — average troops, moderately well trained » — LSS 15 l.142

> « **c** — poorly trained troops, possibly required to bring their own equipment » — LSS 15 l.144

Le Projet en fait des lieux de `locations.json`. Karak Ravnsvake y est déjà un port (`naval-ports.json`).

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesles-forteresses-et-leur-releve)

---

## Hospitalité naine : un non-Nain en forteresse

**Source :** LSS 40 l.5-11

### Règle

#### Séjourner › Si tu n'es pas un Nain

**Tu n'as aucune Activité** tant que tu séjournes dans une forteresse naine, pas même celles qui gardent ton niveau de Carrière ou ton Statut. (LSS 40 l.7)

Le MJ peut faire exception pour ce que tu fais seul, comme *Entraînement au combat*, ce qui rend service aux Nains, comme *Artisanat* ou certains *Revenus*, et ce que tes hôtes t'offrent par courtoisie, comme *Consulter un expert*. (LSS 40 l.7)

- **Tire quand même ton événement** sur la table de la forteresse. Il compte pour les Nains du groupe, mais ne te touche pas, sauf avis contraire du MJ. (LSS 40 l.9)
- **Certaines forteresses accueillent mieux** : Barak Varr reçoit les marchands, Karak Kadrin a un petit quartier humain, Karak aux Huit Pics recrute des mercenaires. Les amis des Nains sont bienvenus partout. (LSS 40 l.11)

### Preuves

Un non-Nain n’a par défaut aucune Activité dans une forteresse, sauf exceptions laissées au MJ (LSS 40 l.7) :

> « By default, a non-Dwarf Character cannot take any Endeavours whilst stationed in a Dwarf hold, not even those necessary to maintain their Career level or Status. GMs can make exceptions for Endeavours practised in isolation (e.g. *Combat Training*), performed as a service to the Dwarfs (e.g. *Crafting*, certain kinds of *Income*), or received as a courtesy from their hosts (e.g. *Consult an Expert*). » — LSS 40 l.7

Il tire quand même l’Événement, qui ne l’atteint pas (LSS 40 l.9) :

> « Non-Dwarf Characters should still roll for a Karak Event, as the result might be relevant for Dwarf Characters in the party. However, non-Dwarf Characters are not affected by Events themselves unless the GM rules otherwise — they are sheltered from harm, and deprived of opportunity. » — LSS 40 l.9

Certaines forteresses accueillent mieux (LSS 40 l.11) :

> « Some holds are less restrictive for certain kinds of visitors. Barak Varr is more open to traders, Karak Kadrin has a small Human quarter with architecture sized for them, and Karak Eight Peaks actively solicits mercenaries to be part of the ongoing effort to liberate the hold from Goblins and Skaven. Dwarf-friends are welcome in general. » — LSS 40 l.11

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-naineshospitalite-naine-un-non-nain-en-forteresse)

---

## Événements de karak (table 1d100)

**Source :** LSS 41 l.3-133

### Règle

#### Séjourner › Ton événement

**Dans une forteresse ou un grand avant-poste nain**, lance 1d100 ici, et non sur la table ordinaire : (LSS 41 l.5)

| 1d100 | Ce qui arrive |
|---|---|
| 01–04 | **Infestation.** Gobelins ou Skavens attaquent par en dessous. La Classe Guerrier doit se battre et y passe une Activité *Revenus*. Les autres peuvent se battre aussi : *Revenus* avec un Corps à corps ou un Projectiles, au Statut Argent 1. Personne ne fait d'autres *Revenus*. Le combat peut durer encore à la prochaine aventure |
| 05–07 | **Éboulement.** Un PNJ allié est sous les décombres. Une Activité et un Test Difficile (−20) de Résistance ou de Savoir (Géologie) le sauvent. Si personne ne réussit, il meurt |
| 08–10 | **Trolls au garde-manger.** Test d'Esquive Intermédiaire (+0), ou toutes tes armes et armures prennent 1 Dégât. Puis Test de Résistance Intermédiaire (+0), ou tu perds une Activité à te remettre |
| 11–13 | **Honte familiale.** Un des tiens est accusé de vol, de paresse ou de lâcheté. Deux Activités lavent son nom. Sinon, ta réputation et celle du clan en souffrent des années |
| 14–16 | **Portes closes.** Les *Revenus* des Classes Itinérant, Riverain et Marin sont divisés par deux. Quitter la forteresse peut être difficile |
| 17–20 | **Offense.** Tu as vexé un Nain, qui t'en tient rancune. Deux Activités d'excuses, ou 1d10 CO, ou il te nuira plus tard |
| 21–23 | **Mentalité de siège.** Des pillards rôdent. La Classe Paysan ne fait pas de *Revenus*, sauf les Mineurs. La nourriture coûte le double jusqu'à la fin de la prochaine aventure |
| 24–26 | **Bagarre d'ivrognes.** À la prochaine aventure, la première attaque qui te touche inflige +3 Dégâts |
| 27–29 | **Décret royal.** Un impôt, par point de Standing : 10 sous en Bronze, 5 pistoles en Argent, 1 CO en Or. Qui ne paie pas doit au roi une Faveur à la mesure de sa dette |
| 30–31 | **Bête malade.** Test de Soin aux animaux Accessible (+20), et un de tes animaux guérit pour le prochain intermède. Sinon, il meurt. Sans animal, tu t'ébrèches une dent |
| 32–34 | **C'était mieux avant.** Tu râles tout l'intermède |
| 35–38 | **Aux armes.** Un Guerrier qui fait ses *Revenus* peut partir en guerre : Test Intermédiaire (+0) de Corps à corps ou de Projectiles. Réussi, on lui doit une Faveur Majeure. Raté, c'est lui qui la doit. Sa paie monte de 50 % |
| 39–41 | **Serments à tenir.** Un PNJ réclame une Faveur que tu dois. Paie-la en Activités, ou à la prochaine aventure. Refuser fait de toi un parjure, et ton Standing baisse |
| 42–45 | **Sombres nouvelles.** Jusqu'à la fin de la prochaine aventure, ton maximum de Chance baisse de 1 |
| 46–48 | **Jugement rendu.** Le roi tranche une rancune entre ton clan et un autre. Test de Savoir (Loi) Intermédiaire (+0) pour l'emporter, ou une chance sur deux. Gagné : 25 PX. Perdu : tu perds une Activité à réparer |
| 49–51 | **Rien à redire.** Une bonne semaine |
| 52–55 | **Une rancune à porter.** Un Nain t'offense gravement. Avec les règles de Rancunes, inscris-le dans ton livre |
| 56–58 | **Jours sombres.** Les torches manquent. Pendant la prochaine aventure, tu as un niveau de plus de *Vision nocturne* |
| 59–60 | **Du neuf.** Un ingénieur invente un objet. Défends-le : tes aînés t'en estimeront peut-être moins, mais tu peux inverser les dés de tes Tests pour le fabriquer ou le commander |
| 61–63 | **Respecte tes aînés.** Un ancien te raconte sa vie. Tu perds une Activité, mais tu as réussi *Consulter un expert* |
| 64–66 | **Un apprenti.** Tu perds une Activité à corriger ses erreurs. Il te doit une Faveur Mineure et t'aide dès qu'il peut |
| 67–69 | **Chasse aux Gobelins.** Test de Projectiles (Arbalète) Accessible (+20). Réussi : 1 CO, et 1 pistole par DR. Raté : tu dois 1 CO, ou une Faveur Mineure |
| 70–73 | **Au travail.** Tu gagnes 20 % de plus cet intermède, ou 50 % de plus si ta Compétence de revenu est Résistance ou Métier |
| 74–76 | **Belle trouvaille.** Un riche filon. Les Mineurs doublent leurs *Revenus*. Les matières premières pour fabriquer ou réparer coûtent moitié prix jusqu'à la fin de la prochaine aventure |
| 77–80 | **Satisfaction.** Quelqu'un à qui tu gardes rancune te donne réparation. Avec les règles de Rancunes, prends les PX et raye son nom |
| 81–83 | **Une bonne cuvée.** Tu commences la prochaine aventure de bonne humeur |
| 84–85 | **Digne d'un Nain.** Un forgeron de ton clan répare un de tes objets, ou, s'il est intact, lui ajoute un Atout choisi par le MJ, voire une rune |
| 86–88 | **Banquet.** Tu perds une Activité. Test de Résistance à l'alcool Intermédiaire (+0) : réussi, tu retiens une rumeur ou une piste, et davantage par DR |
| 89–91 | **Nouveaux tunnels.** À la prochaine aventure, inverse les dés d'un Test fait en voyageant sous terre |
| 92–94 | **Runes propices.** Inverse les dés des Tests de Forge runique faits pour graver une rune cet intermède |
| 95–97 | **Vieux maître.** Inverse les dés d'un Test de ta Compétence de revenu avant la fin de la prochaine aventure |
| 98–00 | **Les ancêtres sont vengés.** Une rancune de ton seigneur ou de ton clan est réglée. Avec les règles de Rancunes, ceux qui l'avaient inscrite prennent les PX et la rayent |

(LSS 41 l.7-133)

### Preuves

La table remplace celle du livre de base quand le groupe passe son intermède dans un karak (LSS 41 l.5) :

> « When the party spends their downtime in a Dwarf karak or major Dwarf outpost, roll on the **Karak Events Table** instead of using the table in **WFRP** pages 193–194. The Events below are most suitable for Dwarf Characters — if a non-Dwarf Characters spends downtime in the karaks, see the Dwarf Hospitality sidebar on page 60. » — LSS 41 l.5

**01–04: Infestation** (LSS 41 l.9)

> « The hold is assaulted from below by Goblins or Skaven. All Characters from the Warrior Class are obliged to join the fighting and must spend an Endeavour on *Income*. Any other Character can choose to fight, as an *Income* Endeavour that uses any Melee or Ranged Skill, whilst counting their Status as Silver 1. No other *Income* Endeavours can be undertaken this downtime. The conflict might be ongoing at the start of the next adventure. » — LSS 41 l.9

**05–07: Cave-in** (LSS 41 l.13)

> « A great tremor shakes the mountains and parts of the hold are buried in rockfall. The GM chooses which halls have been lost, and selects an NPC ally of the party who is trapped in the rubble. Any Character can spend an Endeavour making a **Hard (−20) Endurance**  or **Lore (Geology)** Test to help dig the NPC out. Unless a Character succeeds on the Endeavour during this downtime, the NPC perishes. » — LSS 41 l.13

**8–10: Trolls in the Pantry** (LSS 41 l.17)

> « You have an unfortunate encounter with a nauseous Troll loose in the lower deeps. Unless you succeed on a **Challenging (+0) Dodge** Test, you are doused in corrosive bile, which inflicts 1 Damage on all your weapons and armour. Furthermore, you must succeed on a **Challenging (+0) Endurance** Test or lose an Endeavour recovering from injuries inflicted by the Troll's vomit. By your hand or your allies, the Troll is quickly slain. » — LSS 41 l.17

**11–13: Family Shame** (LSS 41 l.21)

> « One of your kin is accused of disreputable conduct — theft, sloth, incompetence, or cowardice. Their dishonour reflects upon your entire clan. You can spend two Endeavours clearing their name, or helping them atone for the failing. If you do not, the reputational damage to yourself and your clan could persist for years to come. » — LSS 41 l.21

**14–16: The Gates Are Shut** (LSS 41 l.25)

> « Enemies are abroad, and the great gates of the karak are sealed as a defensive measure. Rangers, Riverfolk, and Seafarers earn half of what they usually would from *Income* Endeavours this downtime, as access to hidden routes in and out of the hold is strictly controlled. Exiting the karak in the next adventure could also be a challenge. » — LSS 41 l.25

**17–20: Offence Taken** (LSS 41 l.29)

> « Your words or actions insult another Dwarf, intentionally or otherwise, and the NPC bears a grudge. You can apologise and make amends (two Endeavours), settle the grudge with gold (1d10 GC), or stubbornly refuse and weather the NPC's antagonism in future adventures. » — LSS 41 l.29

**21–23: Siege Mentality** (LSS 41 l.33)

> « Messengers and refugees from the hold's outer dominion warn of raiders prowling the mountains, razing isolated farms and intercepting trade caravans. Peasant Class Characters, except for Miners, cannot use the *Income* Endeavour this downtime, as they focus on making precautions. Food prices in the area are doubled until the end of the next adventure. » — LSS 41 l.33

**24–26: Rough and Tumble** (LSS 41 l.37)

> « You get in a drunken brawl with other Dwarfs. It is all in good fun, but you are left feeling sore. The first time an attack hits you in the next adventure, it inflicts +3 Damage. » — LSS 41 l.37

**27–29: King's Decree** (LSS 41 l.41)

> « The lord of the karak raises taxes to fund a new settlement or military expedition. Each Character must pay 10 brass pennies per Standing if Brass Tier, 5 silver shillings per Standing if Silver Tier, or 1 gold crown per Standing if Gold Tier. Characters that do not pay their taxes by the end of downtime owe the karak's monarch a Favour instead, proportionate to their outstanding debt. » — LSS 41 l.41

**30–31: Four-legged Frailty** (LSS 41 l.45)

> « One of your pets, steeds, or beasts of burden falls ill, as animals are prone to do. If you succeed on an **Average (+20) Animal Care** Test, the animal returns in good health at the start of the next downtime — otherwise the poor creature dies. If you do not have any animals, you instead notch a tooth on an unexpectedly tough meat bone. » — LSS 41 l.45

**32–34: Not Like the Good Old Days** (LSS 41 l.49)

> « Ale tastes thin, food barely satisfies, and there is no good foe around for you to test your mettle against. You grumble your way through your supposed leisure time, complaining that the Everlasting Realm has truly gone to the dogs. » — LSS 41 l.49

**35–38: Call to Arms** (LSS 41 l.53)

> « The horns of the hold summon the clans to war! Characters from the Warrior Class who undertake *Income* Endeavours this downtime may choose to follow the throng into battle. These Characters make a **Challenging (+0) Melee** or **Ranged** Test. If you succeed, you help a fellow fighter out of a tight spot, and they owe you a Major Favour. If you fail, you are the one owing a Major Favour to an NPC. Either way, their normal wages are supplemented by 50%. » — LSS 41 l.53

**39–41: Oaths to Fulfil** (LSS 41 l.57)

> « An NPC owed a Favour comes calling. Depending on the severity, you can pay off the Favour with Endeavours, or deal with it in the next adventure. If you refuse to honour the debt at this time, you are decried as an oathbreaker, which reduces your Standing and has profound ramifications amongst fellow Dwarfs. » — LSS 41 l.57

**42–45: Grim Tidings** (LSS 41 l.61)

> « Every day brings more bad news — mines tapping out, runes fading away, outposts lost to the enemy. You are not immune to the slow decline of the Dwarfen empire's fortunes. For the duration of the next adventure, you reduce your maximum Fortune points by 1, to a minimum of 0. » — LSS 41 l.61

**46–48: Judgement Rendered** (LSS 41 l.65)

> « A long-standing mutual grudge between your clan and another is finally presided over by your monarch. You can attempt a **Challenging (+0) Lore (Law)** Test to convince your lord to settle in your clan's favour; otherwise you have a 50% chance. If your clan wins, you gain 25 XP. If your clan loses, you lose one Endeavour making restitution. » — LSS 41 l.65

**49–51: Not Much to Complain About** (LSS 41 l.69)

> « Whilst some Dwarfs love to make a fuss about nothing, you have a tolerably satisfactory downtime working your trade, filling your stomach, maintaining your weapons, and toasting your ancestors. It is not a bad week. » — LSS 41 l.69

**52–55: A Grudge to Bear** (LSS 41 l.73)

> « Another Dwarf 's brash boasts, drunken antics, unfounded accusations, or personal insults constitute a grave offence. Agree with the GM how this NPC has insulted you. If you are using the rules for Grudges (**Dwarf Player's Guide**, pages 82–84), add the Grudge to your book. » — LSS 41 l.73

**56–58: Dark Days** (LSS 41 l.77)

> « Due to a shortage of lighting fuel, many of the hold's torches and braziers are extinguished. You spend your downtime scrabbling in the dark, which at least trains your eyesight to adapt. For the duration of the next adventure, you count as having an extra level of *Night Vision* (**WFRP**, page 141). » — LSS 41 l.77

**59–60: New Tricks** (LSS 41 l.81)

> « An NPC engineer invents a new kind of trapping, outraging traditionalists who insist the old way of doing things was fine. If you speak up in favour of the new novelty, you might lose respect from your elders — but you can reverse any Tests made whilst crafting or commissioning the trapping this downtime. » — LSS 41 l.81

**61–63: Respect Your Elders** (LSS 41 l.85)

> « A longbeard corners you in a tavern and spends most of the next week telling you their life story. You are obliged to listen attentively, which is tedious, but their experience could be valuable. You lose an Endeavour, but count as having successfully *Consulted an Expert* (**WFRP**, page 197). » — LSS 41 l.85

**64–66: Beardling Apprentice** (LSS 41 l.89)

> « A young Dwarf asks to shadow you and pick up the tricks of your trade. Your duty to your people obliges you to accept, at least for the duration of this downtime. You lose an Endeavour correcting the beardling's many, many mistakes. Your apprentice now owes you a Minor Favour, and will offer Assistance on your Tests whenever they can. » — LSS 41 l.89

**67–69: Goblin Hunt** (LSS 41 l.93)

> « You indulge in the classic Dwarf pastime of hunting Goblins in nearby tunnels, competing to see who can shoot the most. Make an **Average (+20) Ranged (Crossbow)** Test. On a success, you win a wager with your hunting companions, and earn 1 gold crown + 1 silver shilling per SL. On a failure, you owe 1 gold crown to the better shooter, or a Minor Favour if you cannot pay. » — LSS 41 l.93

**70–73: Nose to the Grindstone** (LSS 41 l.97)

> « By Valaya's grace, you are granted the opportunity to knuckle down to some proper work. You increase any earnings you make during this downtime by +20%. If your Earning Skill is the *Endurance* or *Trade* Skill, your earnings instead increase by +50%. » — LSS 41 l.97

**74–76: Promising Find** (LSS 41 l.101)

> « The mining clans discover a rich vein of previously undiscovered minerals — perhaps something especially precious like brightstone, oathgold, or gromril. Miners double their earnings on any *Income* Endeavours this downtime. The cost of raw materials for crafting gear or repairing damaged trappings is halved until the end of the next adventure. » — LSS 41 l.101

**77–80: Personal Satisfaction** (LSS 41 l.105)

> « Someone you bear a grudge against approaches you and makes fair amends. Perhaps they felt guilty, or perhaps they heard what happened to the last person who crossed you. In any case, you gain the restitution you wanted, earn XP if using the rules for Grudges in the **Dwarf Player's Guide**, pages 82–84, and cross their name out of your book. » — LSS 41 l.105

**81–83: A Fine Batch** (LSS 41 l.109)

> « Truly the brewmasters have outdone themselves! It is hard to stay ornery when the ale is this agreeable. You begin the next adventure in a decent mood, after enjoying a week or so of pleasant inebriation. » — LSS 41 l.109

**84–85: Fit for a Dwarf** (LSS 41 l.113)

> « An elder smith in your clan cannot abide the lamentable quality of your gear and decides to do something about it. Choose one of your trappings. If it is damaged, your kin repairs the damage for free. If it is undamaged, it gains a new Item Quality chosen by the GM, or perhaps even a rune! » — LSS 41 l.113

**86–88: Eat, Drink, and Make Merry** (LSS 41 l.117)

> « You attend a great feast, sharing tall tales with other Dwarfs and forging friendships through games and drinking songs. You lose an Endeavour attending the feast and sleeping off the hangover. Make a **Challenging (+0) Consume Alcohol** Test — if you succeed, you learn a lead, rumour, or other piece of intel, and still remember it the following morning. Extra SL provide additional pieces of information, or suggest how that information could be directly useful in the next adventure. » — LSS 41 l.117

**89–91: New Tunnels** (LSS 41 l.121)

> « The ceaseless labour of the mining clans have opened new routes (or re-opened old routes) out of the karak. Underground travel should be a little bit safer. You may reverse a single Test you make as part of a delve in the next adventure. » — LSS 41 l.121

**92–94: Auspicious Runes** (LSS 41 l.125)

> « Many runes are best forged in specific weathers, lunar cycles, or times of the year, and right now the circumstances are just right. Any Characters may reverse Runesmithing Tests they make as part of the *Forge Rune* Endeavour this downtime. » — LSS 41 l.125

**95–97: Wise Old Mentor** (LSS 41 l.129)

> « An elder master of your craft decides to take you under their wing. Their barrage of criticism teaches you a few things worth passing on. You may reverse a single Test of your Earning Skill before the end of the next adventure. » — LSS 41 l.129

**98–100: Ancestral Satisfaction** (LSS 41 l.133)

> « Your kin report a grudge borne by your lord or clan has finally been satisfied. If you are using the rules for Grudges in the **Dwarf Player's Guide**, pages 82–84, you earn XP and cross their name out of your book. If other Characters had the Grudge recorded in their book too, they also cross out the Grudge and earn XP. » — LSS 41 l.133

**Lecture retenue**, pour les Rancunes : *A Grudge to Bear* donne une place de plus au carnet du héros, que le joueur remplit d'une Rancune ordinaire de la campagne. *Personal Satisfaction* règle la plus ancienne Rancune en cours du héros, jamais une de sang ; *Ancestral Satisfaction* règle la plus ancienne, de sang ou non, chez tous ceux qui la portent (`LSS 41 l.73`, `LSS 41 l.105`, `LSS 41 l.133`, maison).

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesevenements-de-karak-table-1d100)

---

## Activité : personnaliser un objet

### Règle

#### Si tu es un Nain › Retoucher un objet

**Ajoute des Atouts à un objet que tu as déjà.** Il faut les outils du métier, mais ni atelier ni matières premières. Le MJ dit quels Atouts conviennent. (LSS 42 l.93)

**Test étendu de Métier**, un jet par Activité, 5 DR à réunir : (LSS 42 l.95)

| Disponibilité de l'objet | Difficulté |
|---|---|
| Commune | Accessible (+20) |
| Limitée | Intermédiaire (+0) |
| Rare | Complexe (−10) |
| Exotique | Très difficile (−30) |

(LSS 42 l.99-104)

**La même Activité répare** 1 point de Dégâts par DR, ou change l'apparence de l'objet pour 1 DR ou plus. (LSS 42 l.106)

### Preuves

> « You can use this Endeavour to add new Qualities to an existing trapping. Which Qualities are and are not applicable for specific trappings are left to the GM's discretion. To customise a trapping, you require access to the appropriate Trade Tools, but do not have to pay for raw materials or access a Workshop. » — `LSS 42 l.93`

> « Customising a trapping is an Extended Test of the relevant Trade Skill, Testing once per Endeavour, with 5 SL required to succeed. The Difficulty of the Test is set by the Availability of the trapping: » — `LSS 42 l.95`

> « This Endeavour can also be used to repair a damaged trapping (removing 1 Damage point per SL), or make cosmetic changes to a trapping (requiring 1 or more SL, at the GM's discretion). » — `LSS 42 l.106`

Difficulté selon la Disponibilité : `LSS 42 l.99-104`.

---

## Activité : brasser une fournée

### Règle

#### Si tu es un Nain › Brasser une bière

1. **Paie 6 sous d'ingrédients.** Il faut une brasserie et les outils du métier. (LSS 42 l.50)
2. **Choisis sa force** : la Difficulté du Test de Résistance à l'alcool de qui la boira. Un Nain qui se respecte ne descend pas sous Intermédiaire (+0). (LSS 42 l.50)
3. **Ajoute jusqu'à trois particularités**, si tu veux. Chacune change le total de DR, jamais sous 1. (LSS 42 l.52, LSS 42 l.56)
4. **Test étendu de Métier (Brasseur) (+20)**, un jet par Activité, 5 DR à réunir. (LSS 42 l.50)

| Test de Résistance à l'alcool réussi | DR |
|---|---|
| **Inspirante** : pendant 1 + DR heures, inverse les dés de tes Tests de Calme | +2 |
| **Reconstituante** : regagne deux fois ton Bonus d'Endurance en Blessures | +4 |
| **Fortifiante** : ton Bonus d'Endurance compte double contre la première attaque reçue dans les 1 + DR heures ; un verre de plus, une attaque de plus | +6 |

(LSS 42 l.63-65)

| Test raté, mais moins grave | DR |
|---|---|
| **Vivifiante** : aucun malus en CC ni en Ag. Ivre, « la pièce tourne » ne te fait rien | +2 |
| **Stabilisante** : aucun malus en CT ni en Dex. Ivre, « je vais tous vous prendre » ne te fait rien | +2 |
| **Clémente** : +20 aux Tests qui disent combien de temps durent l'ivresse et la gueule de bois | +4 |

(LSS 42 l.67-69)

| Test raté, et plus grave | DR |
|---|---|
| **Sévère** : les malus de Caractéristiques doublent, sans passer le maximum habituel. Ton Bonus d'Endurance compte pour moitié avant d'être ivre | −4 |
| **Indigeste** : perds 4 Blessures, sans armure ni Bonus d'Endurance | −4 |
| **Ruineuse** : la gueule de bois dure 5 − DR jours, et non des heures | −4 |

(LSS 42 l.71-73)

### Preuves

> « Dwarfs are masters of brewing ale, traditionally uncasking their new creations at the festival of Brodag each year. This Endeavour prepares a batch of ale for personal use. Dwarf Brewers (**Dwarf Player's Guide**, page 60) use the *Income* Endeavour if brewing batches for sale. » — `LSS 42 l.48`

> « Brewing a batch of ale costs 6d to acquire ingredients, and requires access to a Brewery and appropriate Trade Tools. It is an Extended Test, requiring 5 SL to succeed. You can make one **Average (+20) Trade (Brewer)** Test per Endeavour. When you brew the batch, decide on its strength, which determines what modifiers apply on Consume Alcohol Tests to drink it. No self-respecting Dwarf would brew a batch of lesser strength than **Challenging (+0)**, and ales of **Hard (−20)** strength are not uncommon. » — `LSS 42 l.50`

> « You may also choose to apply additional Quirks during the brewing process. » — `LSS 42 l.52`

> « **Enrichments** provide additional advantages if you succeed on the Consume Alcohol Test made after drinking them. » — `LSS 42 l.54`

> « **Balms** reduce the penalties for failing Consume Alcohol Tests after drinking them. » — `LSS 42 l.55`

> « **Side Effects** are additional ways the drink can make your life difficult. A batch of ale can have no more than three Quirks applied to it. Each modifies the number of SL required to brew the batch successfully, to a minimum of 1. » — `LSS 42 l.56`

Table des particularités : `LSS 42 l.60-73`.

---

## Activité : concocter du feu-dragon

**Source :** LSS 42 l.75-79

### Règle

#### Si tu es un Nain › Préparer du feu-dragon

1. **Paie 2 pistoles d'ingrédients**, de Disponibilité Commune. Il faut un laboratoire, ou le Talent *Concocter*. (LSS 42 l.79)
2. **Test de Métier (Alchimiste) ou (Ingénieur) (+0).** (LSS 42 l.79)
3. **Réussi** : 12 + DR tirs. (LSS 42 l.79)
4. **Maladresse** : tout explose. 1d10 + 4 Dégâts à un endroit au hasard, et un laboratoire à réparer. (LSS 42 l.79)

**Tout prêt** : 1 CO les 12 tirs, de Disponibilité Rare. (DPG 25 l.41)

### Preuves

> « Drakefire is an alchemical liquid, created by the Engineers Guild as a weapon for the irondrake corps. When discharged from a firearm, it lances forward as a bolt of energy ignited by the air and punches clean through enemy armour. Suffice to say, such a volatile substance can be dangerous to mix safely. » — LSS 42 l.77

> « To *Concoct Drakefire*, you require chemical ingredients worth 2/– (*Common* Availability), and either access to a laboratory or the *Concoct* Talent (**WFRP**, page 135). Make a **Challenging (+0) Trade (Alchemist** or **Engineer)** Test. If you succeed, you produce enough drakefire for 12 + SL shots. If you Fumble, the mixture explodes — you take 1d10 + 4 Damage to a random location, and are probably looking at some expensive laboratory repairs. » — LSS 42 l.79

Le Guide du joueur nain le vend aussi tout prêt, douze tirs à la fois (DPG 25 l.41) :

> « For ease of use, the effects that ammunition have on the Range, Damage, Qualities, and Flaws of ranged weapons have been included in the weapon profiles listed in this chapter. When replacing spent ammunition for personal weapons, Dwarfs can buy 12 bullets and powder for 3/3, and 12 crossbow bolts for 5/- (both have Common Availability). 12 shots of Drakefire can either be purchased for 1GC (Rare Availability), or concocted as an Endeavour. » — DPG 25 l.41

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesactivite-concocter-du-feu-dragon)

---

## Activité : jurer un serment

**Source :** LSS 42 l.112-120

### Règle

#### Les Activités des Nains › Prêter serment

- **Qui** : tout le groupe, pendant le même intermède, si vous jouez avec les Rancunes de groupe. (LSS 42 l.116)
- **Ce que vous gagnez** : une nouvelle Rancune de groupe, de sang si vous voulez. (LSS 42 l.118)
- **À qui** : à un PNJ présent, qui accepte votre aide pour régler ses griefs, ou à un mort dont vous achevez l'œuvre. (LSS 42 l.120)

### Preuves

| Point | Règle | Réf |
|---|---|---|
| Condition | le groupe suit les Rancunes de groupe, pas les Ambitions de groupe | LSS 42 l.116 |
| Prise | tous les Personnages du groupe la choisissent pendant le même intermède | LSS 42 l.116 |
| Effet | une Rancune de groupe de plus, de sang ou non, aux avantages ordinaires | LSS 42 l.118 |
| Contenu | les griefs d'un PNJ présent, qui accepte le service du groupe, ou l'affaire laissée par un mort | LSS 42 l.120 |

**Lecture retenue** : le serment lie tous les Nains du groupe, seuls à qui l'Activité s'offre (maison). Juré par une partie d'entre eux avant la fin de l'intermède, il est à refaire.

> « The Endeavours below are new downtime options available exclusively for Dwarf Characters. As befitting such an industrious people, most are variants of the *Crafting* Endeavour, with special rules specific to what precisely is being fabricated. » — LSS 42 l.5

> « You practise the magical runecraft of your people, infusing a physical object with arcane power. The full rules for crafting runes can be found in the **Dwarf Player's Guide**, pages 123–124. » — LSS 42 l.110

> « Dwarfs swear oaths to kith, kin, clan, and lord, to accept another's grudges as their own, and commit to avenging them. However fierce a scorned Dwarf might be, they can never match the combined wrath of a Dwarf band united in pursuit of restitution. » — LSS 42 l.114

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesactivite-jurer-un-serment)

---

## Bière de brassin : force et particularités

**Source :** LSS 42 l.46-73

Un brassin se fait pour soi ; un brasseur nain qui vend le sien passe par l’Activité *Revenus* (LSS 42 l.48). Sa force se choisit au brassage : c’est la Difficulté du Test de Résistance à l’alcool de qui le boit. Aucun Nain qui se respecte ne brasse en dessous d’Intermédiaire (+0), et Difficile (−20) n’a rien de rare (LSS 42 l.50).

Le brasser est une Activité d'interlude : 6 sous d'ingrédients, une brasserie et des outils de brasseur, un Test étendu de 5 DR, un Test de **Métier (Brasseur) Accessible (+20)** par Activité (LSS 42 l.50). Chaque particularité change les DR à réunir, 1 au moins (LSS 42 l.56).

Un brassin a trois particularités au plus (LSS 42 l.56). Un enrichissement joue au Test réussi (LSS 42 l.54), un baume allège l’échec (LSS 42 l.55), un effet secondaire complique la vie du buveur (LSS 42 l.56).

| Particularité | Effet | DR | Réf |
|---|---|---|---|
| Exaltante | Test réussi : les Tests de Calme s’inversent pendant 1 + DR heures | +2 | LSS 42 l.63 |
| Réparatrice | Test réussi : deux fois le Bonus d’Endurance en Blessures | +4 | LSS 42 l.64 |
| Fortifiante | Test réussi : Bonus d’Endurance doublé contre la première attaque qui touche, dans les 1 + DR heures ; une chope de plus vaut une attaque de plus | +6 | LSS 42 l.65 |
| Vivifiante | Aucun malus de CC ni d’Agilité ; « la pièce tourne » ignoré au Tableau d’Ivresse | +2 | LSS 42 l.67 |
| Stabilisante | Aucun malus de CT ni de Dextérité ; « tous vous prendre un par un » ignoré | +2 | LSS 42 l.68 |
| Clémente | +20 aux Tests qui fixent la durée de l’ivresse et de la gueule de bois | +4 | LSS 42 l.69 |
| Punitive | Malus de Caractéristique doublés, plafond −30 ; moitié du Bonus d’Endurance pour devenir Ivre | −4 | LSS 42 l.71 |
| Indigeste | Test raté : 4 Blessures, sans Endurance ni armure | −4 | LSS 42 l.72 |
| Ruineuse | L’Exténué de la gueule de bois dure 5 − DR jours, non des heures | −4 | LSS 42 l.73 |

**Lecture retenue** : un brassin donne huit pintes, dont les ingrédients valent le quart du prix (LDB 23 l.74), au prix de la bière du Livre de base, et ne se revend pas (l.48) ; la brasserie est l'atelier du lieu ; la force va d'Intermédiaire (+0) à Très difficile (−30), sans DR de plus (maison).

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesbiere-de-brassin-force-et-particularites)

---

## Activité : prononcer le Serment de Tueur

**Source :** LSS 42 l.122-128

### Règle

#### Les Activités des Nains › Prononcer le Serment de Tueur

- **Ce que tu fais** : pendant une semaine, tu quittes ton clan et ta famille, tu règles tes affaires et tu donnes tes biens. (LSS 42 l.126)
- **Ce que tu deviens** : un Tueur de Trolls, premier niveau de la Carrière de Tueur. Cela coûte 0 PX, même si tu viens d'une autre Classe ou n'as pas fini ta Carrière. (LSS 42 l.128)
- **Si le MJ te laisse entrer à un niveau plus haut** : 100 PX. (LSS 42 l.128)

### Preuves

> « When you choose this Endeavour, you spend the week severing your links to clan and kin, resolving all outstanding business, shedding your worldly possessions, and dedicating yourself to the path of redemption by way of glorious doom. » — LSS 42 l.126

> « At the end of the week, you change to level 1 of the Slayer Career (**WFRP**, page 114), becoming a Troll Slayer. This costs 0 XP, even if you are from a different Class, or have failed to complete your Career. If your GM permits you to enter the Slayer Career at a higher Career level — either using the normal Career Path for a Slayer, or the alternate Slayer Career levels in the **Dwarf Player's Guide**, page 58 — this transition costs 100 XP instead. » — LSS 42 l.128

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesactivite-prononcer-le-serment-de-tueur)

---

## Humeur des Nains (table 1d10)

**Source :** LSS 48 l.39-48

### Règle

#### Séjourner › L'humeur de la forteresse

**Quand vous réparez des torts faits aux Nains, tout le monde s'en ressent.** À chaque intermède, après les événements, le MJ lance 1d10. Si la dernière aventure tournait autour de rancunes, il ajoute ou retire jusqu'à 2, selon la réparation obtenue. L'effet dure jusqu'à la fin de la prochaine aventure. (LSS 48 l.39)

| 1d10 | Les Nains du coin |
|---|---|
| −1 | **C'en est trop.** −10 aux Tests sociaux avec eux. Un PNJ que vous connaissez devient Tueur |
| 0–2 | **En colère.** −5 aux Tests sociaux avec eux |
| 3–9 | **Ils ronchonnent.** Rien |
| 10–12 | **Satisfaits.** Ils ont 5 de plus en Sociabilité, et votre maximum de Chance monte de 1 |

(LSS 48 l.43-48)

### Preuves

Entre deux aventures, après les Événements, 1d10 dit l'humeur des Nains du lieu, plus ou moins 2 au plus selon que le groupe a satisfait ou non leur honneur. Elle dure jusqu'à la fin de la prochaine aventure (LSS 48 l.39).

| 1d10 | Humeur | Effet | Réf |
|---|---|---|---|
| −1 | *A Grudge Too Far* | −10 aux Tests sociaux envers les Nains du lieu ; un PNJ connu du groupe se fait Tueur | LSS 48 l.45 |
| 0-2 | *Angry* | −5 aux Tests sociaux envers les Nains du lieu | LSS 48 l.46 |
| 3-9 | *Grumbling* | aucun | LSS 48 l.47 |
| 10-12 | *Satisfied* | +5 en Sociabilité aux Nains du lieu ; +1 Point de Chance au maximum de chaque Personnage | LSS 48 l.48 |

**Lecture retenue** : la règle est optionnelle, active par défaut, et se tire dans un lieu que tiennent les Royaumes nains. Chaque Rancune réglée depuis le dernier intermède ajoute un point au dé, chaque Rancune perdue en retire un, dans la limite de deux ; le malus vaut, pendant la prochaine aventure, sur tout Test de Sociabilité dont l'interlocuteur est dit Nain (`vsGroups`) (maison). Le PNJ qui se fait Tueur et les +5 en Sociabilité des Nains du lieu restent au récit, sans effet chiffré (maison).

| 1d10 | Effects | LSS 48 l.43 |
|---|---|---|
| –1 | **A Grudge Too Far:** Grimnir’s beard! The Dawi will avenge this atrocity and damn the cost! *All social Tests involving local Dwarfs suffer a –10 penalty and one NPC known to the Characters becomes a Slayer.* | LSS 48 l.45 |
| 00–02 | **Angry:** Insults upon insults have the Dawi in a mighty foul mood. *All social Tests involving local Dwarfs suffer a –5 penalty.* | LSS 48 l.46 |
| 03–09 | **Grumbling:** The shame of unresolved grudges weighs on the Dawi, but they endure as they must. *No effect.* | LSS 48 l.47 |
| 10–12 | **Satisfied:** A shrinking list of extant grudges heartens the Dawi and honours the ancestors. *All local Dwarfs gain +5 Fellowship and each Character gains +1 maximum Fortune.* | LSS 48 l.48 |

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-naineshumeur-des-nains-table-1d10)

---

## Tueurs : devoirs du rang et Gardes de Grimnir

**Source :** LSS 50 l.23-47

### Règle

#### Les Tueurs › À l'écart

- **Tu as renoncé au clan, à la guilde et à la forteresse.** Les Nains t'évitent, mais te vendent à manger, à boire, un lit et des armes. Seul Karak Kadrin accueille vraiment les Tueurs, dans un quartier à part. (LSS 50 l.25, LSS 50 l.27)
- **Le MJ peut te dispenser des devoirs de ton niveau de Carrière** : tu n'as plus de rang à perdre. (LSS 50 l.29)

#### Les Tueurs › Les Gardes de Grimnir

**Des tatouages qui protègent de la magie.** On ne les donne qu'aux prêtres du destin et aux Tueurs qui ont déjà trompé la mort face à plusieurs ennemis notables. Les rares tatoueurs capables se trouvent au sanctuaire de Grimnir, à Karak Kadrin. (LSS 50 l.33, LSS 50 l.35)

Le tatoueur réussit trois Tests, dans cet ordre : (LSS 50 l.37)

1. **Savoir (Théologie) Très Difficile (−30).** (LSS 50 l.39)
2. **Savoir (Runes) Difficile (−20).** (LSS 50 l.40)
3. **Art (Tatouage) Intermédiaire (+0).** (LSS 50 l.41)

- **Durée** : 10 + 2d10 heures, moins le Bonus de Dextérité du tatoueur. (LSS 50 l.43)
- **Les trois réussis** : +2 niveaux à ton Talent *Résistance à la Magie*, si tu l'as. Son maximum passe à ton Bonus d'Endurance + 2. (LSS 50 l.47)
- **Un Savoir raté** : les tatouages ont belle allure, et comptent comme possession de ta Carrière, sans autre effet. (LSS 50 l.45)
- **Art raté** : ils sont flous ou inachevés, et il faut les reprendre. (LSS 50 l.45)

### Preuves

Le MJ peut dispenser un Tueur des devoirs de son rang (LSS 50 l.29) :

> « These social challenges can create rewarding roleplay experiences, and at the GM's discretion, Slayers can ignore the With Great Power… rule (**WFRP**, page 195) as they have no real social status to lose anyway. » — LSS 50 l.29

Les Gardes de Grimnir se gravent par trois Tests à la suite (LSS 50 l.37-47) :

> « Wards of Grimnir are protective tattoos that ward away harmful magics. They are painstaking to apply, and by tradition are only given to doom priests or to Slayers who have already cheated death against a series of notable opponents. It might be technically possible for another Dwarf to bear similar designs, but to provide Wards of Grimnir to a less deserving subject would shame both the tattooist and the recipient. » — LSS 50 l.33

> « - **Very Hard (–30) Lore (Theology)** Test » — LSS 50 l.39

> « - **Hard (–20) Lore (Runes)** Test » — LSS 50 l.40

> « - **Challenging (+0) Art (Tattooing)** Test » — LSS 50 l.41

> « The process takes 10 + 2d10 hours, minus a number of hours equal to your Dexterity Bonus. » — LSS 50 l.43

> « If you fail either Lore Test, the tattoos may look impressive, and count as Wards of Grimnir for the purposes of satisfying the requirement for a trapping. However, they will grant no special benefit. If you fail the Art Test, the tattoos are indistinct, incomplete, or poorly designed, and more work is required to fix them. » — LSS 50 l.45

> « If you pass all Tests, the tattoos not only look impressive but grant an additional 2 levels to any *Magic Resistance* Talent the Character possesses. The maximum number of levels of the *Magic Resistance* Talent the Character can take is also increased to Toughness Bonus + 2. » — LSS 50 l.47

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainestueurs-devoirs-du-rang-et-gardes-de-grimnir)

---

## Savoir (Runes)

**Source :** DPG 21 l.11-17

### Règle

#### Forger une rune › Connaître les runes

**Savoir (Runes)**, Compétence avancée d'Intelligence, réservée aux Nains sauf avis contraire du MJ. (DPG 21 l.5, DPG 21 l.13)

- **Ce qu'elle permet** : reconnaître une rune et ses pouvoirs, savoir quels matériaux il faut et où les trouver, connaître les grands Forgerons des runes et leurs œuvres, faire apparaître une inscription effacée ou cachée. (DPG 21 l.15)
- **Elle ne s'apprend pas dans les livres**, seulement de la bouche d'un membre de la guilde. (DPG 21 l.17)
- **Un apprenti doit la posséder à fond** avant qu'on le laisse forger sa première rune. (DPG 21 l.17)

### Preuves

Une Spécialisation avancée de Savoir, que les Gardes de Grimnir demandent (LSS 50 l.40) :

> « Runelore covers a Dwarf 's knowledge of the history, processes, and effects of magical runes (page 121). Characters can use the Skill to anticipate what materials are useful for crafting a rune, and where those materials can be found. It covers knowledge of famous Runesmiths — what their masterworks were, and the sagas of their original creation. Besides identifying runes and their powers, the Specialisation also covers knowledge of Dwarf magical secrets, such as how to reveal faded or invisible inscriptions. » — DPG 21 l.15

> « By convention, a Runesmith's Apprentice must demonstrate encyclopaedic knowledge of their craft before they are allowed to actually forge their first rune. Unlike most Lore Specialisations, runelore cannot be learned from books. The Runesmiths Guild are forever paranoid that their secrets will fall into unworthy hands, so pass on their lore directly via oral tradition. » — DPG 21 l.17

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainessavoir-runes)

---

## Canon des Barbe-de-Bronze

**Source :** LSS 32 l.41-43

### Règle

#### Artillerie naine › Commander un canon aux Barbe-de-Bronze

**1 000 CO, à Karak Norn.** Un canon nain, *Solide 2* et *Raffiné 2*, sans aucun malus à Portée Longue ou Extrême. (LSS 32 l.43)

### Preuves

> « Should a Character commission a cannon from the Bronzebeards, it will possess the following qualities in addition to those normally possessed by a Dwarf cannon (**Dwarf Player's Guide** page 99): *Durable 2, Fine 2*. The cannon also suffers no penalties to hit targets at Long or Extreme Range. The asking price for such an engine of destruction is 1,000 GC. » — LSS 32 l.43

Le « Field Cannon » du *Dwarf Player’s Guide* (DPG 27) en donne le profil de base.

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainescanon-des-barbe-de-bronze)

---

## Engloutisseur (Ogre Gorger)

**Source :** LSS 53 l.3-37

> « | 6 | 30 | – | 55 | 55 | 20 | 35 | 15 | 15 | 30 | 5 | 46 | » — LSS 53 l.27

> « **Traits:** Bite +8, Dark Vision, *Hardy*, Hungry, Immunity to Psychology, Infected, Infestation, Size (Large), Tracker, Weapon (Claws) +9 (Impale) **Options:** Fury, Mutation, Painless, Territorial, Wallcrawler » — LSS 53 l.29

> « **Skills:** Athletics 50, Climb 75, Dodge 45, Endurance 85, Intimidate 75, Intuition 40, Melee (Brawling) 50, Outdoor Survival 40, Perception 45, Stealth (Underground) 55, Track 50 » — LSS 53 l.31

> « **Talents:** Acute Sense (Hearing, Smell, Taste), Catfall, Contortionist, Enclosed Fighter, Implacable 2, Shadow, Strider (Rocky), Tenacious, Tunnel Rat » — LSS 53 l.33

> « **Distendable Jaws:** Gorgers may distend their jaws in the same way snakes do to swallow larger prey. Should a Gorger wish to employ their jaws in this way, their Bite Attack benefits from the *Entangling* Quality. » — LSS 53 l.35

> « **Replaceable Teeth:** Should a Gorger lose teeth to a Critical Wound or disease, they will grow back in 1d10 days. » — LSS 53 l.37

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesengloutisseur-ogre-gorger)

---

## Dragon de magma et son feu de soufre

**Source :** LSS 54 l.3-33

> « Magma Dragons are rare monsters of the Dark Lands, but the volcanoes of the Worlds Edge Mountains could make a suitable home for one where they to be driven from their territories. » — LSS 54 l.5

> « | 6 | 65 | 60 | 65 | 75 | 60 | 25 | 15 | 45 | 85 | 15 | 112 | » — LSS 54 l.17

> « **Traits:** Armour 6 (13), Bite +10, Breath +17 (Brimstone Fire), Flight 80, Grim 3, Immunity (Fire, Smoke), Night Vision, Size (Enormous), Tail +9, Weapon (Obsidian Claws) +10 (Hack, Penetrating) **Options:** Magical, Mental Corruption, Size (Monstrous), Spellcaster (Fire) » — LSS 54 l.19

> « **Breath (Brimstone Fire):** Magma Dragons breathe a sulphurous, poisoned flame that inflicts horrific injuries and is said to be the most powerful of all Dragons' deadly exhalations, blinding and burning the great beasts that are often their prey. » — LSS 54 l.29

> « By spending 2 Advantage, a Magma Dragon they can activate their *Breath* as a Free Attack. Choose 1 target they can see within 20 + TB yards. The Magma Dragon makes an **Opposed Ballistic Skill/Dodge** Test against all creatures within SB yards of that target (the Magma Dragon's single roll Opposed by each individual target). Losing targets take Damage equal to the attack's rating, ignoring Armour, and gain an *Ablaze* Condition, a *Blinded* Condition, and two *Poisoned* Conditions. » — LSS 54 l.31

> « The Magma Dragon is immune to their own *Breath*. This attack is magical. » — LSS 54 l.33

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesdragon-de-magma-et-son-feu-de-soufre)

---

## Idole sauvage de Gork (ou Mork) et son Rituel

**Source :** LSS 55 l.3-59

> « | 6 | 45 | – | 70 | 65 | 20 | 10 | – | – | – | – | 52 | » — LSS 55 l.17

> « **Traits:** Armour 4 (10), Construct, Die Hard, Infected, Painless, Size (Large), Stupid (assume an *Intelligence* of 50 for the purpose of testing for stupidity), Unstable, Weapon (Fists) +11 (Pummel) » — LSS 55 l.19

> « **Options:** Size (Enormous, Monstrous) » — LSS 55 l.21

Le Rituel « Rouse Idol of Gork (or Mork) » s’apprend pour 0 PX (LSS 55 l.29-33) :

> « Of course, getting to an Orc or Goblin shaman before they complete such a ritual could make for a tense scenario. » — LSS 55 l.27

> « **CN:** 100 **Type:** Waaagh! Magic » — LSS 55 l.31

> « **Conditions:** The spellcaster requires an inanimate idol of Gork (or Mork) of suitable size and mass. » — LSS 55 l.37

> « **Sacrifices:** Each Round of Channelling, the spellcaster must make an **Average (+20) Endurance** Test or permanently lose a point of either *Strength* or *Toughness*. **Consequences:** The ritual fails. » — LSS 55 l.39

> « If the ritual is successful, a Rogue Idol of Gork (or Mork) of *Size (Large)* is created. » — LSS 55 l.41

> « If the shaman is attempting to create a Rogue Idol of *Size (Enormous),* the CN is raised to 200. If the shaman is attempting to create a Rogue Idol of Size *(Monstrous)*, the CN is raised to 400. » — LSS 55 l.43

> « The Rogue Idol behaves much like an Orc would behave if he found himself to be 12 feet tall and made of solid rock. It will probably prefer to take out its aggression on nearby Dwarfs, Humans, and Skaven, but may occasionally attack nearby Orcs and Goblins if they are in the way. It may prefer to smash up inanimate objects than kill hostile enemies. This errant behaviour is in addition to the effects of the Idol's *Stupid* Trait. » — LSS 55 l.45

> « The shaman who awakened the Idol can attempt to guide it by taking a **Challenging (+0) Leadership** Test each Round. If the Test is a success, the Idol will behave according to the shaman's whim. Otherwise, it will behave as it pleases. » — LSS 55 l.47

> « If the shaman who created the Idol dies, roll on the table below to see what happens to the Idol. » — LSS 55 l.49

> « | 1–2 | **Destroyed:** The Idol collapses into a pile of inert rock and detritus. | » — LSS 55 l.55

> « | 3–4 | **Idol of Gork (or Mork):** The Rogue Idol calmly sits down and reassumes the shape of an effigy of an Orc god. If a shaman decides to use it to create a Rogue Idol in the future, the CN of any *Rouse Idol of Gork (or Mork)* ritual is halved. | » — LSS 55 l.56

> « | 5–6 | **Temporary Rampage:** The Rogue Idol continues to rampage for 1d10 days before sitting down as per the *Idol of Gork (or Mork)* result above. | » — LSS 55 l.57

> « | 7–8 | **Persistent Rampage:** The Rogue Idol continues to rampage for 1d10 months before sitting down as per the *Idol of Gork (or Mork)* result above. | » — LSS 55 l.58

> « | 9–10 | **Possessed:** The spirit of the dead shaman inhabits the Idol. The Idol gains the *Intelligence* and *Willpower* of the shaman, who directs it as he wills. The Idol may not use any of the shaman’s other abilities; controlling the effigy requires all the shaman’s focus and he is likely driven mad by the effort, but it now acts with a greater degree of purpose. | » — LSS 55 l.59

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesidole-sauvage-de-gork-ou-mork-et-son-rituel)

---

## Maladies du Clan Morbidus

**Source :** LSS 61 l.95-113

### Règle

#### Maladies › Fièvre du ventre noir

- **Contraction** : Test de Résistance Intermédiaire (+0), après avoir bu de l'eau infectée. (LSS 61 l.103)
- **Incubation** : 1d10 jours. (LSS 61 l.103)
- **Durée** : 2d10 jours. (LSS 61 l.103)
- **Symptômes** : *Toxine* (Grave), *Persistant* (Intermédiaire), *Fièvre*, *Malaise*, *Nausée*. (LSS 61 l.103)
- **Presque inconnue** : −3 DR aux Tests pour la reconnaître ou la soigner. La magie et les miracles la guérissent sans malus. (LSS 61 l.101)
- **Une fiole** reste active 13 mois. Versée dans un puits, elle l'infecte pour 6 mois. (LSS 61 l.97)

#### Maladies › Poumon écumant

- **Contraction** : Test de Résistance Accessible (+20), au contact d'un malade, ou à chaque heure près de quelqu'un qui tousse. (LSS 61 l.111)
- **Incubation** : 1d10 jours. (LSS 61 l.111)
- **Durée** : 1d10 + 7 jours. (LSS 61 l.111)
- **Symptômes** : *Toux et éternuements*, *Persistant* (Intermédiaire), *Malaise*, *Blessé*. Un skaven n'a pas *Blessé*. (LSS 61 l.113, LSS 61 l.109)
- **Une seule fois** : qui l'a eu ne l'attrape plus. (LSS 61 l.113)

### Preuves

**Blackbelly Fever** (LSS 61 l.95-103) :

> « A dangerous and debilitating disease concocted in the laboratories of Clan Morbidus and (fortunately) unknown to occur unless their secret pathogens and reagents are employed. Vials of Blackbelly Fever remain potent for 13 months before the concoction breaks down into harmless (but noisome) sludge. Added to a water source such as a pond or well, the disease flourishes briefly, making all water from the source dangerous to drink for the following 6 months. » — LSS 61 l.97

> « As a disease known only to Clan Morbidus, healers are unfamiliar with it. Any Tests made to identify the malady or treat it or its symptoms suffer from –3 SL. This penalty does not apply to spells or Miracles that cure disease. » — LSS 61 l.101

> « **Contraction:** If you fail a **Challenging (+0) Endurance** Test after drinking infected water **Incubation:** 1d10 days **Duration:** 2d10 days **Symptoms:** Blight (Severe), Lingering (Challenging), Fever, Malaise, Nausea » — LSS 61 l.103

**Foaming Lungrot** (LSS 61 l.105-113) :

> « The disease affects Skaven (and rats) as well as their enemies — though to a lesser extent. Skaven suffering the disease do not suffer the *Wounded* Symptom, but they do suffer the *Coughs and Sneezes* and *Malaise* Symptoms. » — LSS 61 l.109

> « **Contraction:** If you fail an **Average (+20) Endurance** Test when contact is made with an infected individual or fail the same Test when an infected individual coughs or sneezes in your immediate vicinity (one Test per hour of exposure) **Incubation:** 1d10 days **Duration:** 1d10 + 7 days » — LSS 61 l.111

> « **Symptoms:** Coughs and Sneezes, Lingering (Challenging), Malaise, Wounded **Permanent:** Once the disease is contracted, you become immune to catching it again. » — LSS 61 l.113

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesmaladies-du-clan-morbidus)

---

---

## Activités de forteresse — LSS 42, 48

**Source :** LSS 42 l.5, LSS 42 l.11, LSS 42 l.15-19, LSS 42 l.23-40, LSS 42 l.42, LSS 42 l.44, LSS 42 l.85-87, LSS 42 l.110, LSS 42 l.114-120, LSS 48 l.39, LSS 48 l.43-48

### Règle

#### Les Activités des Nains › Ton Standing monte plus vite

**Une Activité qui augmente ton Standing pour un temps**, comme *Réputation*, l'augmente deux fois plus. (LSS 42 l.11)

#### Les Activités des Nains › Creuser un tunnel

**Un tunnel court** : saper un rempart, sortir d'un siège, atteindre un filon, surprendre une armée. (LSS 42 l.15)

1. **Test étendu de Résistance Accessible (+20)**, un jet par Personnage et par Activité. À plusieurs, l'un de vous peut lancer Savoir (Géologie) Accessible (+20) à la place. (LSS 42 l.17)
2. **Additionne les DR à réunir** : (LSS 42 l.19)

| Le tunnel | DR à réunir |
|---|---|
| **Place** : trou de rat | 5 |
| Couloir bas | 10 |
| Grande caverne, avec des machines à vapeur | 20 ou plus |
| **Lumière** : noir complet | rien de plus |
| Lueur lointaine, avec une ou deux lampes ou puits de jour | 5 de plus |
| Éclairé, avec des torches tout du long | 10 de plus |
| **Solidité** : fragile | rien de plus |
| Usé | 5 de plus |
| À toute épreuve | 10 de plus |
| **Court ou peu profond**, une fosse par exemple | la moitié |
| **Très long** | 5 de plus, ou davantage |
| **En secret** | 5 de plus |

(LSS 42 l.23-40)

- **Des mineurs t'aident** : +1 DR par PNJ d'expérience, au début de la prochaine aventure. Leur nombre n'est pas limité, et cela remplace l'aide ordinaire. (LSS 42 l.44)
- **Un tunnel qui existe déjà** peut être renforcé ou affaibli de la même façon. L'affaiblir ne demande aucun DR pour la Solidité, mais la Place, le secret et la longueur comptent. (LSS 42 l.42)

#### Les Activités des Nains › Consulter les archives

- **Il te faut l'accès aux annales de la forteresse.** (LSS 42 l.85)
- **Test Accessible (+20)** de Recherche, ou du Savoir qui convient. Tu apprends autant d'éléments que tes DR le permettent, comme avec *Recherche de savoir*. (LSS 42 l.85)
- **À la prochaine aventure** : +20 au Test social quand tu cites ces archives pour convaincre un autre Nain. (LSS 42 l.87)

### Preuves

> « A Dwarf Character using an Endeavour to temporarily increase their Standing (e.g. the *Reputation* Endeavour, **WFRP** page 201) doubles any increases to their Standing they gain from a successful Test. » — LSS 42 l.11

> « This Endeavour can be used to dig new, relatively short, underground routes — enough to undermine a fortress wall, escape an encircling enemy, access a new mineral deposit, or intercept an approaching army. Long-distance construction projects are beyond the scope of this Endeavour, as they involve the participation of whole mining clans. » — LSS 42 l.15

> « Digging a tunnel is an Extended Test. By default, it requires **Average (+20) Endurance** Tests, and each Character can make one Test per Endeavour. If multiple Characters are working on the same tunnel, one of them can make an **Average (+20) Lore (Geology)** Test instead, but all other Characters must use the *Endurance* Skill. » — LSS 42 l.17

> « The number of SL required to complete the tunnel vary according to its Space, Visibility, Integrity, and other factors. » — LSS 42 l.19

| Tunnel Features | SL Required | LSS 42 l.23 |
|---|---|---|
| Rathole | 5 | LSS 42 l.26 |
| Underpass | 10 | LSS 42 l.27 |
| Grand Cavern (only engineering steamcraft can produce tunnels of this scale) | 20+ | LSS 42 l.28 |
| Pitch Black | +0 | LSS 42 l.30 |
| Distant Light (one or two lamps or light shafts installed) | +5 | LSS 42 l.31 |
| Illuminated (lined with torches) | +10 | LSS 42 l.32 |
| Flimsy | +0 | LSS 42 l.34 |
| Weathered | +5 | LSS 42 l.35 |
| Rock Solid | +10 | LSS 42 l.36 |
| Excavations are short, shallow, or not extensive (e.g. digging a pit instead of a tunnel) | Halve SL | LSS 42 l.38 |
| Excavations are unusually extensive (e.g. digging as far as an encircling enemy’s officer tent or baggage train) | +5 or more | LSS 42 l.39 |
| Digging must be conducted in utmost secrecy | +5 | LSS 42 l.40 |

> « This Endeavour can also be used to increase or decrease the Integrity Rating of an existing tunnel (see page 64). The former can be achieved in secret through deliberate undermining, the latter by installing supports to reinforce crumbling foundations. No additional SL is required to decrease the Integrity Rating of a particular stretch of the tunnel, though the area of space that is being undermined, the need for secrecy, and other factors must still be considered. » — LSS 42 l.42

> « Digging a tunnel is much easier with a trained team of miners to help you do it. For each NPC excavator with relevant experience that helps you work on *Advancing Underground*, you gain an additional +1 SL towards the Extended Test, at the start of the next adventure. This replaces the usual rule for Assistance — you do gain any bonuses on your own Test, but there are no restrictions on the number of NPCs who can help you. » — LSS 42 l.44

> « *Consult the Archives* is a modified version of the *Research Lore* Endeavour, for Characters who have access to the annals of a Dwarf hold. Make an **Average (+20) Research** or relevant **Lore** Test — you acquire pieces of relevant information proportionate to your SL, as normal. » — LSS 42 l.85

> « Because your information is gleaned from the most venerable ancestors, it is held in especially high regard by your kinsfolk. When you disclose the information you learned through this Endeavour to persuade another Dwarf in the upcoming adventure, take a +20 bonus on any relevant social Skill Test. » — LSS 42 l.87

---

## Rancunes — DPG 22

**Source :** DPG 22 l.7, DPG 22 l.11-21, DPG 22 l.29, DPG 22 l.33, DPG 22 l.35, DPG 22 l.39-45, DPG 22 l.49, DPG 22 l.53-55, DPG 22 l.59-67, DPG 22 l.73, DPG 22 l.79-85

### Règle

#### Le livre des rancunes › À la place des Ambitions

**Un Nain peut tenir des Rancunes au lieu d'Ambitions**, pas les deux. Il gagne toujours les PX de fin de séance et d'aventure. (DPG 22 l.7)

**Au départ** : trois Rancunes, dont une seule de sang au plus. (DPG 22 l.33)

#### Le livre des rancunes › En inscrire une

Écris dans ton livre : (DPG 22 l.11)

1. **L'offense.** Inutile si on t'a déjà donné réparation. (DPG 22 l.11)
2. **Le coupable** : une personne, un groupe, parfois une chose. (DPG 22 l.13)
3. **La réparation que tu exiges.** À toi de la choisir, à la mesure de l'offense. (DPG 22 l.15)
4. **La date**, avec la place d'écrire celle du règlement. (DPG 22 l.19)

- **Quand** : à la fin de chaque séance, une Rancune contre quelqu'un qui t'a offensé. Si personne ne l'a fait, tu peux inscrire une vieille histoire. (DPG 22 l.39, DPG 22 l.43)
- **Plusieurs à la fois** : avec l'accord du MJ. Chacune en plus te retire 1 point de Chance au début de la prochaine séance. (DPG 22 l.45)
- **Pour l'effacer**, il n'y a qu'un moyen : la régler. Leur nombre n'est pas limité. (DPG 22 l.21, DPG 22 l.41)

#### Le livre des rancunes › Quelle réparation exiger

| Offense | Réparation d'usage |
|---|---|
| On a sali ton honneur | Des excuses, aussi publiques que l'insulte. De l'argent si tu as perdu des gains |
| On a sali tes ancêtres | Des excuses publiques, de l'or, et des efforts pour rétablir leur honneur |
| Vol, tromperie, dégâts | Tout rembourser, de l'or en plus, et réparer ou remplacer |
| Blessure | La même blessure, et de l'or pour les gains perdus |
| Serment tenu mais manqué | Excuses et argent du clan du coupable. Il peut être banni ou prêter le Serment de Tueur |
| Mort, torture, mutilation, barbe coupée | La mort du coupable |
| Parjure volontaire | La mort du coupable |

(DPG 22 l.79-85)

**Un Nain condamné à mort** peut choisir sa mort en prêtant le Serment de Tueur. (DPG 22 l.84)

#### Le livre des rancunes › Rancune de sang

**Elle exige la mort du coupable** : blessure atroce, parjure voulu, créature monstrueuse. (DPG 22 l.29)

| Devant le coupable | Ce que tu subis |
|---|---|
| Rancune | *Animosité* |
| Rancune de sang | *Haine* |

(DPG 22 l.49)

#### Le livre des rancunes › La régler

| Une fois réglée | PX |
|---|---|
| Rancune | 25 |
| Rancune de sang | 50 |

(DPG 22 l.55)

- **Réglée** quand tu reçois la réparation écrite. (DPG 22 l.53)
- **Une Rancune de sang** ne l'est que si le coupable meurt de ta main, ou de celle d'un allié ou d'un parent qui agit pour toi. (DPG 22 l.53)
- **Le coupable meurt sans payer** : la Rancune passe à son plus proche parent adulte, son seigneur ou son maître. (DPG 22 l.53)

#### Le livre des rancunes › Rancunes de groupe

**Un groupe fait surtout de Nains** peut les prendre à la place des Ambitions de groupe : trois au départ, toutes de sang si vous voulez. (DPG 22 l.59, DPG 22 l.61)

- **Réglée** quand tous les joueurs sont d'accord : 25 PX, ou 50 si elle est de sang, pour chacun de ceux qui l'ont dans leur livre. (DPG 22 l.63)
- **En prendre une nouvelle** : vous inscrivez tous la même comme Rancune personnelle de la séance. (DPG 22 l.63)
- **Ceux qui ne sont pas Nains** gagnent les PX aussi, sans tenir de livre ni subir *Animosité* ou *Haine*. Ils gardent leurs Ambitions personnelles. (DPG 22 l.65, DPG 22 l.67)

#### Le livre des rancunes › Mourir sans les régler

**Ton prochain Personnage reçoit la moitié des PX** gagnés en jeu par le Nain mort, moins 25 PX par Rancune non réglée, ou 50 si elle est de sang. (DPG 22 l.73)

**S'il est de sa famille**, il hérite des Rancunes qui restent. (DPG 22 l.73)

### Preuves

> « Grudges are an alternate system for Dwarf Characters to generate XP. They supersede the rules for Ambitions detailed in **WFRP Core Rulebook**. A Dwarf Character can track either Grudges or Ambitions, but not both — and a party of mostly Dwarf Characters must decide if they will be using Party Grudges or Party Ambitions. Though Dwarf Characters cannot gain XP through Ambitions, they still gain XP through end-of-session rewards, adventure rewards, or bonuses at the GM's discretion. » — DPG 22 l.7

> « A Grudge is a record of words or actions taken by another creature which have impugned a Dwarf 's honour. Each Dwarf Character records their Grudges in a personal log, referred to as a Book of Grudges (or simply "book"). When recorded, a Grudge should specify the following: **A summary of the offence** which warranted the Grudge, e.g. spilling my pint; stealing my axe; killing my brother. A Grudge is not worth recording if appropriate restitution has already been obtained, e.g. you were bought a new drink; recovered your axe; or killed the creature responsible. » — DPG 22 l.11

> « **The perpetrator**, in as much as the Dwarf is able to identify them, e.g. Ralfa Facebruiser, the Silver Shakes gang, a goblin from the Red Eye tribe missing two front teeth. Grudges against groups, or very occasionally, inanimate objects, are also acceptable. » — DPG 22 l.13

> « **The restitution necessary to satisfy the Grudge**. Whilst the Grudges of kings and clan leaders carefully consider appropriate restitution with reference to legal precedent, individual Dwarfs (and players) are free to set whatever restitution they consider reasonable and proportionate to the severity of the grudge. » — DPG 22 l.15

> « If restitution is unreasonably low, the Dwarf may acquire a reputation as a pushover (and the player may deprive themselves of restitution benefits); if restitution is unreasonably high, the Dwarf will quickly acquire more Grudges than they are able to settle (and the player may deprive themselves of XP). » — DPG 22 l.17

> « **The date of the offence**. You should also leave space to record the date that the Grudge is satisfied. » — DPG 22 l.19

> « Once a Grudge is entered into your book, it cannot be removed except by satisfying the Grudge. Because Dwarf Characters can accumulate several Grudges over the course of their adventures, they may struggle to record all their Grudges on their character sheet. The Book of Grudges journal, sold separately, is perfect for the purpose of recording these Grudges. » — DPG 22 l.21

> « Some Grudges are much more serious than others. Grudges that demand the death of the perpetrator — those involving grievous harm, deliberate oath breaking, or monstrous creatures like Orcs, Goblins, Skaven, or followers of Chaos — are referred to as Blood Grudges. These Grudges are usually harder to settle, and impose more exacting effects on the Character when forced to interact with their perpetrators, but award more XP to Characters who successfully obtain satisfaction. » — DPG 22 l.29

> « Instead of choosing a Short-term Ambition and Long-term Ambition in Stage 6 of Character Creation, a Dwarf Character can start with three Grudges. Record them in your book according to the process above. No more than one of these starting Grudges can be a Blood Grudge. » — DPG 22 l.33

> « As with Ambitions, it's a good idea to talk to your GM when choosing your Grudges, so your GM can advise if you'll get a reasonable chance to resolve the Grudge during the game. » — DPG 22 l.35

> « At the end of each session, you can choose to gain a new Grudge. Choose an individual that insulted you during the session, and record the Grudge you bear against them per the usual process. » — DPG 22 l.39

> « Unlike Ambitions, you do not need to swap a Grudge for an existing Grudge that you have completed or abandoned. For this reason, it is possible for your book of Grudges to grow over the course of a campaign. » — DPG 22 l.41

> « If the entire session passes without an insult grievous enough to be entered in your book, you may still choose to enter a historic grievance as a Grudge. This refers to an incident that occurred off-screen, during downtime, or before play started, which has until this point not been relevant. As with starting Grudges, players should confer with the GM to ensure this new Grudge will have an opportunity to be pertinent during the game. » — DPG 22 l.43

> « If you should endure a session of such rage-inducing offences that you wish to enter multiple Grudges into your book, you can speak to your GM about adding more than one Grudge. For each additional Grudge you add into your book, you reduce the number of Fortune points you start the next session with by 1. You cannot add more additional Grudges than you have Fortune points to spend — if you find yourself in this situation, your GM may suggest consolidating your many grievances into a single Grudge that accommodates them all. » — DPG 22 l.45

> « Dwarfs take their Grudges extremely personally. When interacting with an individual they bear a Grudge against, they find it difficult to think of anything but getting satisfaction. When interacting with an individual you bear a Grudge against, apply the *Animosity* Psychology trait. When interacting with an individual you bear a Blood Grudge against, apply the *Hatred* Psychology trait instead. See **WFRP Core Rulebook** for details. » — DPG 22 l.49

> « Grudges are resolved when you receive the restitution listed in your book. Update the Grudge by noting the date it was satisfied in your book. If you learn that the Grudge's perpetrator has died without making recompense, the Grudge is inherited by their closest adult relative, liege-lord, den mother, or undead master (as appropriate). A Blood Grudge is only satisfied if the perpetrator is slain by you, or allies and kin satisfying the Grudge on your behalf. » — DPG 22 l.53

> « A satisfied Grudge awards 25 XP. A satisfied Blood Grudges awards an additional +25 XP, for a total of 50 XP. » — DPG 22 l.55

> « If a group consists mostly of Dwarf Characters, they may choose to use Party Grudges rather than Party Ambitions. This reflects the group's commitment to avenge wrongs paid to their party, their clan, their hold, or the Dwarf people as a whole. » — DPG 22 l.59

> « Instead of choosing a Short-term Party Ambition and Long-term Party Ambition in Stage 6 of Character Creation, a group of mostly Dwarf Characters can choose to start with three Party Grudges. Any number of these can be Blood Grudges. Dwarf Characters record Party Grudges in their books individually, in exactly the same way as personal Grudges, and agree between themselves what appropriate restitution should be. » — DPG 22 l.61

> « Party Grudges are resolved in the same way as personal Grudges. When all players agree the Grudge is settled, all Characters with the Grudge in their book earn 25 XP (an additional +25 XP for Blood Grudges), then marks the Grudge as satisfied. To acquire new Party Grudges, the whole group can choose to record the same Grudge as their personal Grudge for a session. » — DPG 22 l.63

> « Non-Dwarf Characters in a group with Party Grudges gain XP when the Party Grudges are satisfied, in the same way as their Dwarf companions. » — DPG 22 l.65

> « They also gain XP from the satisfaction of a Grudge that appears in the books of all Dwarf Characters in their party. However, non-Dwarf Characters do not track Grudges in their own book, do not apply the Psychological traits of interacting with Party Grudge perpetrators, and use personal Ambitions instead of personal Grudges. » — DPG 22 l.67

> « If a Dwarf Character dies, their player's new Character starts with additional XP, equal to half the XP the deceased Character acquired in play. However, this bonus XP is reduced by 25 XP for every outstanding Grudge the deceased Character had upon death, and reduced by an additional 25 XP (50 XP total) for every outstanding Blood Grudge. If the player's new Character considers the deceased Character to be kin, any outstanding Grudges of the deceased Character are transferred directly into the new Character's book of Grudges. » — DPG 22 l.73

| Slander of personal honour (accusing a Dwarf of lying or shoddy craftsmanship) | An apology, as public as the insult, may suffice; compensation if the slander materially impacted earnings | DPG 22 l.79 |
|---|---|---|
| Slander of ancestral honour ( disparaging the work of kinsfolk, or speaking ill of the dead) | A public apology, with a gratuity of gold, and efforts to affirm your ancestor’s honour | DPG 22 l.80 |
| Material misappropriation (stealing, supplying defective goods, property damage) | Full recompense, plus gold to correct the insult, and labour to replace or repair damaged goods | DPG 22 l.81 |
| Personal injury (suffered whilst using machinery crafted with a defect, fighting in a brawl) | Injury in kind (e.g. an eye for an eye), gold to compensate loss of earnings | DPG 22 l.82 |
| Failure when attempting to fulfil an oath (a bodyguard’s failure to protect your kin, or cowardice in battle) | Apology and compensation from the perpetrator’s clan; perpetrator may be exiled from their clan, or swear the Slayer Oath | DPG 22 l.83 |
| Death, torture, violation, attempted murder, or purposeful mutilation (beard trimming) of self or kinsfolk | Death of the perpetrator (see Blood Grudge); Dwarf perpetrators may be granted leniency to choose the manner of their deaths, by swearing the Slayer Oath | DPG 22 l.84 |
| Deliberate oathbreaking (refusing to answer a lord’s call to arms, or kin-slaying) | Death of the perpetrator (see Blood Grudge); see options for leniency above | DPG 22 l.85 |

---

## Gromril — DPG 23

**Source :** DPG 23 l.95-99, DPG 23 l.103-107

### Règle

#### Le gromril › L'armure

- **La pièce** a toujours *Raffiné 1* et *Solide 4*, en plus de ses propres Atouts. (DPG 23 l.97)
- **Un coup Critique** sur un lieu qu'elle protège n'inflige pas de Blessure Critique, sauf s'il amène la cible à 0 Blessure. (DPG 23 l.99)

#### Le gromril › L'arme

| Arme en gromril | Ce qu'elle gagne |
|---|---|
| Toutes | *Solide 4* |
| Hache | aussi *Dévastatrice* |
| Marteau | aussi *Percutante* |

(DPG 23 l.105)

#### Le gromril › Le prix

- **Une arme ou une pièce en gromril** coûte au moins **128 fois** son prix ordinaire : le prix doublé sept fois. Une épée passe de 1 à 128 CO. (DPG 23 l.107)
- **En trouver** : les Nains n'en cèdent presque jamais, et une armure n'est faite pour un étranger que s'il est un ami éprouvé des Nains. (DPG 23 l.95, DPG 23 l.107)

### Preuves

> « Gromril armour is almost always only made for Dwarfs, as giving away Grungni's gift is unthinkable to most. Only once or twice in all Dawi history has a suit been made for an outsider, that person having proven themself a true Dwarf friend. » — DPG 23 l.95

> « Gromril is a legendarily durable material, the most precious metal worked by Dwarfs. Items forged from gromril will not break, corrode, or lose their edge in almost all circumstances. In addition to other qualities possessed by a piece of armour a piece of gromril armour always possesses Fine 1 and Durable 4. » — DPG 23 l.97

> « Any attacks against locations protected by *Gromril* armour do not inflict Critical Wounds if they roll a Critical. An attack can still inflict Critical Wounds if it inflicts the target Character to 0 Wounds, as normal. » — DPG 23 l.99

> « Gromril weapons are the finest known, and only the most skilled Dwarf smiths forge weapons from it. Meant for the Dwarfkings and their elite guards, gromril weapons are also given as gifts to the great heroes of Karaz Ankor after a legendary deed. » — DPG 23 l.103

> « All gromril weapons, regardless of the presence of wounds, have the Durable 4 Quality. Axes will also have Damaging, while hammers have the Impact Quality. » — DPG 23 l.105

> « To work out the price of an item made from gromril double the base cost of the item seven times. So a sword (1 GC) would cost 128 GC if made from gromril. Really, this is a minimum price for an item that somehow made its way to market. Gromril items are regarded by Dwarfs as prized military and cultural assets and they do not part with such things lightly. » — DPG 23 l.107

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesgromril-dpg-23)
