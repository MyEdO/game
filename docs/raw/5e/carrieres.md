# Atlas RAW — Classes, Carrières & Statut

> Référentiel **autosuffisant** des règles du cœur **5e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> Rédigé pour #4898 ; chaque réf est relevée par script dans `Source/`.

Cette fiche couvre l'**anatomie d'une carrière** en 5e (niveaux, *Advance Scheme*, Compétences, Talents, dotations) et l'**index des 64 carrières du livre de base**, chacune avec ses quatre niveaux, son Statut et l'étendue de son texte. La dépense de PX, les cases de carrière et le changement de carrière vivent dans [`avancement.md`](avancement.md) ; le tirage de la carrière à la création dans [`creation.md`](creation.md). Du **Statut**, cette fiche couvre l'effet sur les Tests sociaux ; ses revenus et son entretien n'y sont pas.

## Sommaire

- [Anatomie d'une carrière](#anatomie-dune-carrière)
- [Index des carrières du livre de base](#index-des-carrières-du-livre-de-base)
- [Dotations des carrières absentes de la v4](#dotations-des-carrières-absentes-de-la-v4)
- [Statut et Tests sociaux](#statut-et-tests-sociaux)
- [Tests sociaux courants](#tests-sociaux-courants)

---

## Anatomie d'une carrière

Chaque carrière appartient à une Classe (`CRB 018 l.13`) et a **quatre niveaux** ; à la création, on entre toujours au premier (`CRB 018 l.37`). Son *Advance Scheme* ouvre trois Caractéristiques au premier niveau, puis une de plus à chaque niveau ; toute Caractéristique d'un niveau inférieur ou égal au niveau courant reste achetable (`CRB 018 l.41-43`).

Les Compétences et les Talents du niveau courant **et des niveaux inférieurs** sont achetables (`CRB 018 l.63`, `l.73`). Une Compétence du premier niveau, en gras italique, est celle du Test de revenu (`CRB 018 l.65`). À la création, le personnage reçoit les dotations du premier niveau en plus de celles de sa Classe (`CRB 018 l.77`). Le Statut d'un niveau s'applique tant que le personnage garde au moins une dotation de ce niveau (`CRB 018 l.79-81`).

## Index des carrières du livre de base

Les 64 carrières, par Classe. Chaque ligne donne le nom de jeu, l'id de la donnée (`careers.json`, ses niveaux `<id>-1` à `<id>-4` dans `careerLevels.json`), les quatre niveaux avec leur Statut, et l'étendue du texte de la carrière dans le chapitre. Les Caractéristiques de chaque niveau, du premier au quatrième, se lisent aux icônes de l'*Advance Scheme*, que l'extraction Markdown du chapitre ne garde pas : elles sont relevées à la page du PDF indiquée, une couleur de case par niveau.

### Courtisans — *Courtier*

| Carrière | id | Niveaux (VO) | Caractéristiques par niveau | Source |
|---|---|---|---|---|
| **Conseiller** — *Adviser* | `conseiller-5e` | Aide — Silver 1 · Adviser — Silver 3 · Counsellor — Silver 5 · Chancellor — Gold 3 | Dex Int Soc · I · FM · Ag (PDF p.45) | `CRB 018 l.83-139` |
| **Artiste** — *Artist* | `artiste-5e` | Apprentice Artist — Brass 2 · Artist — Silver 1 · Master Artist — Silver 4 · Maestro — Gold 2 | F I Dex · Soc · Int · FM (PDF p.49) | `CRB 018 l.321-375` |
| **Duelliste** — *Duellist* | `duelliste-5e` | Fencer — Silver 3 · Duellist — Silver 4 · Duelmaster — Gold 1 · Judicial Champion — Gold 2 | CC I Ag · CT · F · FM (PDF p.57) | `CRB 018 l.805-863` |
| **Émissaire** — *Envoy* | `emissaire-5e` | Herald — Silver 2 · Envoy — Silver 4 · Diplomat — Gold 2 · Ambassador — Gold 5 | E Int Soc · I · FM · Dex (PDF p.60) | `CRB 018 l.979-1039` |
| **Noble** — *Noble* | `noble-5e` | Scion — Gold 1 · Noble — Gold 2 · Grandee — Gold 5 · Noble Lord — Gold 7 | CC Ag Soc · Int · FM · I (PDF p.76) | `CRB 018 l.1929-1987` |
| **Serviteur** — *Servant* | `serviteur-5e` | Menial — Brass 3 · Servant — Brass 4 · Attendant — Silver 3 · Steward — Gold 1 | F E Ag · Soc · I · Int (PDF p.93) | `CRB 018 l.2963-3025` |
| **Espion** — *Spy* | `espion-5e` | Informer — Brass 4 · Spy — Silver 3 · Agent — Gold 1 · Spymaster — Gold 3 | I Ag Soc · Dex · FM · Int (PDF p.97) | `CRB 018 l.3211-3271` |
| **Intendant** — *Warden* | `intendant-5e` | Custodian — Brass 4 · Warden — Silver 3 · Seneschal — Gold 1 · Governor — Gold 4 | E I Int · CC · Soc · FM (PDF p.102) | `CRB 018 l.3519-3579` |

### Citadins — *Burgher*

| Carrière | id | Niveaux (VO) | Caractéristiques par niveau | Source |
|---|---|---|---|---|
| **Agitateur** — *Agitator* | `agitateur-5e` | Pamphleteer — Brass 1 · Agitator — Brass 2 · Rabble Rouser — Brass 3 · Demagogue — Brass 5 | Ag Int Soc · I · CC · FM (PDF p.46) | `CRB 018 l.141-201` |
| **Artisan** — *Artisan* | `artisan-5e` | Apprentice Artisan — Brass 2 · Artisan — Silver 1 · Master Artisan — Silver 3 · Guildmaster — Gold 1 | F E Dex · Soc · Int · FM (PDF p.48) | `CRB 018 l.263-319` |
| **Mendiant** — *Beggar* | `mendiant-5e` | Pauper — Brass 0 · Beggar — Brass 1 · Master Beggar — Brass 4 · Beggar King — Silver 2 | E Ag Soc · I · FM · CC (PDF p.51) | `CRB 018 l.439-499` |
| **Enquêteur** — *Investigator* | `enqueteur-5e` | Enquirer — Silver 1 · Investigator — Silver 2 · Sleuth — Silver 3 · Detective — Silver 5 | I Ag Soc · Int · FM · Dex (PDF p.68) | `CRB 018 l.1451-1511` |
| **Marchand** — *Merchant* | `marchand-5e` | Trader — Silver 2 · Merchant — Silver 5 · Master Merchant — Gold 1 · Merchant Prince — Gold 3 | Ag Int Soc · FM · I · CC (PDF p.72) | `CRB 018 l.1691-1749` |
| **Ratier** — *Rat Catcher* | `ratier-5e` | Rat Hunter — Brass 3 · Rat Catcher — Brass 5 · Sewer Jack — Silver 2 · Exterminator — Silver 3 | CC E Dex · I · FM · F (PDF p.86) | `CRB 018 l.2535-2593` |
| **Bourgeois** — *Townsman* | `bourgeois-5e` | Clerk — Brass 5 · Townsman — Silver 1 · Proprietor — Silver 3 · Burgomeister — Gold 3 | F Int Soc · I · FM · Dex (PDF p.100) | `CRB 018 l.3397-3455` |
| **Milicien** — *Watchman* | `milicien-5e` | Watch Recruit — Brass 3 · Watchman — Silver 1 · Watch Sergeant — Silver 3 · Watch Captain — Gold 1 | CC F I · Ag · FM · Soc (PDF p.104) | `CRB 018 l.3639-3699` |

### Lettrés — *Academic*

| Carrière | id | Niveaux (VO) | Caractéristiques par niveau | Source |
|---|---|---|---|---|
| **Apothicaire** — *Apothecary* | `apothicaire-5e` | Apothecary's Apprentice — Brass 3 · Apothecary — Silver 1 · Master Apothecary — Silver 3 · Apothecary General — Gold 1 | I Dex Int · Soc · E · FM (PDF p.47) | `CRB 018 l.203-261` |
| **Ingénieur** — *Engineer* | `ingenieur-5e` | Student Engineer — Brass 4 · Engineer — Silver 3 · Master Engineer — Silver 5 · Chartered Engineer — Gold 2 | F Dex Int · CT · I · FM (PDF p.58) | `CRB 018 l.865-921` |
| **Juriste** — *Lawyer* | `juriste-5e` | Student Lawyer — Brass 4 · Lawyer — Silver 3 · Barrister — Gold 1 · Judge — Gold 2 | I Int Soc · FM · Dex · E (PDF p.71) | `CRB 018 l.1629-1689` |
| **Nonne** — *Nun* | `nonne-5e` | Novice — Brass 1 · Nun — Silver 1 · Abbess — Gold 1 · Prioress General — Gold 4 | Dex Int Soc · FM · E · I (PDF p.77) | `CRB 018 l.1989-2047` |
| **Médecin** — *Physician* | `medecin-5e` | Physician's Apprentice — Brass 4 · Physician — Silver 3 · Doktor — Silver 5 · Court Physician — Gold 1 | Dex Int Soc · E · I · FM (PDF p.80) | `CRB 018 l.2171-2225` |
| **Prêtre** — *Priest* | `pretre-5e` | Initiate — Brass 2 · Priest — Silver 2 · High Priest — Gold 1 · Lector — Gold 4 | Int FM Soc · Ag · E · I (PDF p.83) | `CRB 018 l.2351-2411` |
| **Érudit** — *Scholar* | `erudit-5e` | Student — Brass 3 · Scholar — Silver 1 · Fellow — Silver 5 · Professor — Gold 1 | Dex Int FM · Soc · I · E (PDF p.91) | `CRB 018 l.2839-2899` |
| **Sorcier** — *Wizard* | `sorcier-5e` | Wizard's Apprentice — Brass 3 · Wizard — Silver 3 · Master Wizard — Gold 1 · Wizard Lord — Gold 2 | I Int FM · CC · Ag · Dex (PDF p.107) | `CRB 018 l.3819-3877` |

### Ruraux — *Peasant*

| Carrière | id | Niveaux (VO) | Caractéristiques par niveau | Source |
|---|---|---|---|---|
| **Bailli** — *Bailiff* | `bailli-5e` | Tax Collector — Silver 1 · Bailiff — Silver 5 · Reeve — Gold 1 · Magistrate — Gold 2 | CC F I · Soc · FM · Int (PDF p.50) | `CRB 018 l.377-437` |
| **Sorcier de village** — *Hedge Witch* | `sorcier-de-village-5e` | Hedge Apprentice — Brass 1 · Hedge Witch — Brass 4 · Hedge Master — Brass 5 · Hedgewise — Silver 2 | I Dex Int · FM · Soc · Ag (PDF p.65) | `CRB 018 l.1279-1337` |
| **Herboriste** — *Herbalist* | `herboriste-5e` | Herb Gatherer — Brass 1 · Herbalist — Brass 4 · Herb Master — Brass 5 · Herbwise — Silver 2 | Ag Dex Int · E · I · Soc (PDF p.66) | `CRB 018 l.1339-1393` |
| **Chasseur** — *Hunter* | `chasseur-5e` | Trapper — Brass 2 · Hunter — Brass 4 · Tracker — Silver 1 · Huntsmaster — Silver 4 | I Ag Int · CT · E · FM (PDF p.67) | `CRB 018 l.1395-1449` |
| **Mineur** — *Miner* | `mineur-5e` | Prospector — Brass 2 · Miner — Brass 3 · Master Miner — Brass 5 · Mine Foreman — Silver 3 | F E I · FM · Dex · Soc (PDF p.74) | `CRB 018 l.1809-1865` |
| **Mystique** — *Mystic* | `mystique-5e` | Fortune Teller — Brass 1 · Mystic — Brass 3 · Augur — Silver 1 · Seer — Silver 2 | I Dex Soc · Int · FM · CT (PDF p.75) | `CRB 018 l.1867-1927` |
| **Éclaireur** — *Scout* | `eclaireur-5e` | Guide — Brass 3 · Scout — Brass 5 · Pathfinder — Silver 1 · Explorer — Silver 5 | E I Ag · CT · Int · Dex (PDF p.92) | `CRB 018 l.2901-2961` |
| **Villageois** — *Villager* | `villageois-5e` | Peasant — Brass 2 · Villager — Brass 3 · Councillor — Brass 5 · Village Elder — Silver 2 | F E Ag · Dex · Soc · Int (PDF p.101) | `CRB 018 l.3457-3517` |

### Riverains — *Riverfolk*

| Carrière | id | Niveaux (VO) | Caractéristiques par niveau | Source |
|---|---|---|---|---|
| **Batelier** — *Boatman* | `batelier-5e` | Boathand — Brass 3 · Boatman — Silver 1 · Bargeswain — Silver 2 · Barge Master — Silver 5 | F E Ag · I · Dex · Int (PDF p.52) | `CRB 018 l.501-563` |
| **Nautonier** — *Pilot* | `nautonier-5e` | Riverguide — Brass 4 · Pilot — Silver 1 · Navigator — Silver 3 · Master Pilot — Silver 5 | F I Int · Ag · Soc · FM (PDF p.81) | `CRB 018 l.2227-2287` |
| **Patrouilleur fluvial** — *Riverwarden* | `patrouilleur-fluvial-5e` | River Recruit — Brass 4 · Riverwarden — Silver 2 · Shipsword — Silver 3 · Shipsword Master — Gold 1 | CC F Soc · CT · I · Int (PDF p.87) | `CRB 018 l.2595-2653` |
| **Femme du fleuve** — *Riverwoman* | `femme-du-fleuve-5e` | Greenfish — Brass 2 · Riverwoman — Brass 3 · Riverwise — Brass 5 · River Elder — Silver 2 | E Ag Dex · Soc · F · Int (PDF p.88) | `CRB 018 l.2655-2715` |
| **Marin** — *Sailor* | `marin-5e` | Landsman — Brass 4 · Sailor — Silver 2 · Boatswain — Silver 3 · Ship's Master — Gold 2 | F Ag Dex · CC · I · Int (PDF p.90) | `CRB 018 l.2777-2837` |
| **Contrebandier** — *Smuggler* | `contrebandier-5e` | River Runner — Brass 4 · Smuggler — Silver 1 · Master Smuggler — Silver 5 · Smuggler King — Gold 3 | F I Ag · FM · Soc · Int (PDF p.95) | `CRB 018 l.3091-3151` |
| **Débardeur** — *Stevedore* | `debardeur-5e` | Dockhand — Brass 3 · Stevedore — Brass 5 · Foreman — Silver 3 · Dock Master — Silver 5 | F E Ag · CC · Soc · FM (PDF p.98) | `CRB 018 l.3273-3333` |
| **Naufrageur** — *Wrecker* | `naufrageur-5e` | Cargo Scavenger — Brass 2 · Wrecker — Brass 3 · River Pirate — Brass 5 · Wrecker Captain — Silver 5 | CC F Ag · CT · FM · Soc (PDF p.108) | `CRB 018 l.3879-3935` |

### Itinérants — *Ranger*

| Carrière | id | Niveaux (VO) | Caractéristiques par niveau | Source |
|---|---|---|---|---|
| **Chasseur de primes** — *Bounty Hunter* | `chasseur-de-primes-5e` | Thief-taker — Silver 1 · Bounty Hunter — Silver 3 · Master Bounty Hunter — Silver 5 · Bounty Hunter General — Gold 1 | CC F Ag · CT · E · FM (PDF p.53) | `CRB 018 l.565-625` |
| **Cocher** — *Coachman* | `cocher-5e` | Postilion — Silver 1 · Coachman — Silver 2 · Coach Master — Silver 3 · Route Master — Gold 2 | E Ag FM · CT · I · Soc (PDF p.56) | `CRB 018 l.745-803` |
| **Saltimbanque** — *Entertainer* | `saltimbanque-5e` | Busker — Brass 3 · Entertainer — Brass 5 · Troubadour — Silver 3 · Troupe Leader — Gold 1 | Ag Dex Soc · CC · CT · E (PDF p.59) | `CRB 018 l.923-977` |
| **Flagellant** — *Flagellant* | `flagellant-5e` | Penitent — Brass 0 · Flagellant — Brass 0 · Zealot — Brass 0 · Prophet of Doom — Brass 0 | CC E FM · F · Ag · Soc (PDF p.62) | `CRB 018 l.1103-1157` |
| **Messager** — *Messenger* | `messager-5e` | Runner — Brass 3 · Messenger — Silver 2 · Courier — Silver 3 · Courier-captain — Silver 5 | E I Ag · FM · F · CC (PDF p.73) | `CRB 018 l.1751-1807` |
| **Colporteur** — *Pedlar* | `colporteur-5e` | Vagabond — Brass 1 · Pedlar — Brass 4 · Carter — Silver 2 · Wandering Trader — Silver 3 | E Ag Soc · Dex · I · Int (PDF p.79) | `CRB 018 l.2111-2169` |
| **Patrouilleur routier** — *Roadwarden* | `patrouilleur-routier-5e` | Toll Keeper — Brass 5 · Roadwarden — Silver 3 · Road Sergeant — Silver 5 · Road Captain — Gold 1 | CC E I · CT · Soc · Ag (PDF p.89) | `CRB 018 l.2717-2775` |
| **Répurgateur** — *Witch Hunter* | `repurgateur-5e` | Interrogator — Silver 1 · Witch Hunter — Silver 3 · Witch Hunter Captain — Gold 1 · Witchfinder General — Gold 2 | CC I FM · CT · E · Int (PDF p.106) | `CRB 018 l.3761-3817` |

### Guerriers — *Warrior*

| Carrière | id | Niveaux (VO) | Caractéristiques par niveau | Source |
|---|---|---|---|---|
| **Cavalier** — *Cavalryman* | `cavalier-5e` | Horseman — Silver 3 · Cavalryman — Silver 4 · Cavalry Sergeant — Gold 1 · Cavalry Officer — Gold 2 | CC CT Ag · F · I · Soc (PDF p.54) | `CRB 018 l.627-683` |
| **Garde** — *Guard* | `garde-5e` | Sentry — Brass 5 · Guard — Silver 2 · Honour Guard — Silver 4 · Guard Officer — Gold 1 | CC F I · E · FM · Ag (PDF p.64) | `CRB 018 l.1221-1277` |
| **Chevalier** — *Knight* | `chevalier-5e` | Squire — Silver 3 · Knight — Silver 5 · First Knight — Gold 2 · Knight of the Inner Circle — Gold 4 | CC F Ag · E · FM · Soc (PDF p.70) | `CRB 018 l.1573-1627` |
| **Gladiateur** — *Pit Fighter* | `gladiateur-5e` | Pugilist — Brass 4 · Pit Fighter — Silver 2 · Pit Champion — Silver 5 · Pit Legend — Gold 2 | CC F E · I · Ag · Soc (PDF p.82) | `CRB 018 l.2289-2349` |
| **Spadassin** — *Protagonist* | `spadassin-5e` | Braggart — Brass 3 · Protagonist — Brass 5 · Hitman — Silver 4 · Assassin — Gold 1 | CC F E · Ag · CT · Soc (PDF p.84) | `CRB 018 l.2413-2473` |
| **Tueur** — *Slayer* | `tueur-5e` | Troll Slayer — Brass 2 · Giant Slayer — Brass 2 · Dragon Slayer — Brass 2 · Daemon Slayer — Brass 2 | CC F FM · E · Ag · I (PDF p.94) | `CRB 018 l.3027-3089` |
| **Soldat** — *Soldier* | `soldat-5e` | Recruit — Brass 5 · Soldier — Silver 2 · Sergeant — Silver 3 · Officer — Gold 1 | CC CT F · FM · E · I (PDF p.96) | `CRB 018 l.3153-3209` |
| **Prêtre guerrier** — *Warrior Priest* | `pretre-guerrier-5e` | Neophyte — Brass 2 · Warrior Priest — Silver 3 · Priest Sergeant — Silver 5 · Priest Captain — Gold 1 | CC FM Soc · F · E · I (PDF p.103) | `CRB 018 l.3581-3637` |

### Roublards — *Rogue*

| Carrière | id | Niveaux (VO) | Caractéristiques par niveau | Source |
|---|---|---|---|---|
| **Charlatan** — *Charlatan* | `charlatan-5e` | Swindler — Brass 3 · Charlatan — Brass 5 · Con Artist — Silver 2 · Scoundrel — Silver 4 | I Dex Soc · Int · Ag · FM (PDF p.55) | `CRB 018 l.685-743` |
| **Receleur** — *Fence* | `receleur-5e` | Broker — Brass 5 · Fence — Silver 1 · Trafficker — Silver 3 · Black Marketeer — Gold 1 | I Int Soc · Dex · FM · CC (PDF p.61) | `CRB 018 l.1041-1101` |
| **Pilleur de tombes** — *Grave Robber* | `pilleur-de-tombes-5e` | Penny Thief — Brass 2 · Grave Robber — Brass 4 · Tomb Robber — Silver 3 · Treasure Hunter — Silver 5 | F I Ag · Dex · FM · CC (PDF p.63) | `CRB 018 l.1159-1219` |
| **Entremetteur** — *Knave* | `entremetteur-5e` | Hustler — Brass 2 · Knave — Brass 3 · Procurer — Silver 1 · Ringleader — Silver 3 | I Int Soc · Ag · CC · FM (PDF p.69) | `CRB 018 l.1513-1571` |
| **Hors-la-loi** — *Outlaw* | `hors-la-loi-5e` | Brigand — Brass 3 · Outlaw — Brass 5 · Outlaw Chief — Silver 3 · Bandit King — Gold 1 | CC F Ag · CT · E · Soc (PDF p.78) | `CRB 018 l.2049-2109` |
| **Rançonneur** — *Racketeer* | `ranconneur-5e` | Thug — Brass 3 · Racketeer — Brass 5 · Gang Boss — Silver 3 · Crime Lord — Gold 1 | CC F E · I · FM · Int (PDF p.85) | `CRB 018 l.2475-2533` |
| **Voleur** — *Thief* | `voleur-5e` | Prowler — Brass 3 · Thief — Brass 4 · Master Thief — Brass 5 · Cat Burglar — Silver 3 | F Ag Dex · I · Int · Soc (PDF p.99) | `CRB 018 l.3335-3395` |
| **Sorcier dissident** — *Witch* | `sorcier-dissident-5e` | Dabbler — Brass 3 · Witch — Silver 1 · Enchanter — Silver 4 · Warlock — Gold 1 | I Int FM · Soc · CC · E (PDF p.105) | `CRB 018 l.3701-3759` |
## Dotations des carrières absentes de la v4

Cinq dotations des listes du CRB n'ont pas de jumelle dans la donnée v4 :

| Dotation | id | Source |
|---|---|---|
| *Rat Poison* | `poison-a-rats` | `CRB 096 l.17` |
| *Remedy* | `remede` | `CRB 097 l.37` |
| *Basket* | `panier` | `CRB 018 l.2145` |
| *Rune Axe* | `hache-runique` | `CRB 018 l.3089` |
| *Calling Card* | `carte-de-visite` | `CRB 018 l.3395` |

---

## Statut et Tests sociaux

### Règle

#### Ton Statut › Échelon et Standing

**Un Échelon et un chiffre.** Argent 3, par exemple : Échelon Argent, Standing 3. Il vient de ton niveau de Carrière. (CRB 028 l.19, CRB 028 l.25)

| Échelon | Qui |
|---|---|
| Or | Dirigeants, leurs conseillers, gens riches |
| Argent | Artisans, marchands, métiers qualifiés |
| Bronze | Paysans, métiers modestes, criminels |

(CRB 028 l.21-23)

**À Échelon égal**, on s'incline devant le meilleur Standing. Il a rarement un effet sur les Tests. (CRB 028 l.84)

**Il change** avec ta Carrière, quand tu perds les Possessions qui vont avec, ou quand le MJ le décide après un événement. (CRB 028 l.70)

#### Ton Statut › Sur les Tests

| Test | Effet |
|---|---|
| Charme, Ragot et la plupart des Tests de Sociabilité | −1 DR par Échelon d'écart, vers le haut comme vers le bas |
| Intimidation | Un Avantage pour l'Échelon Or face à un Statut plus bas. Pas en pleine nature, ni une fois que l'on se bat |
| Commandement | Un Avantage face à un Statut plus bas |

(CRB 028 l.78-82)

#### Train de vie › Tenir ton rang

**Garde au moins une Possession de ton niveau de Carrière.** Sinon, on te traite selon le plus haut niveau dont tu as encore les Possessions. (CRB 018 l.81, CRB 028 l.66)

#### Train de vie › Gagner de l'argent

**Avec l'Activité *Revenus***, entre deux aventures. (CRB 028 l.76)

### Preuves

| Compétence | Effet | Source |
|---|---|---|
| *Charm*, *Gossip* et la plupart des autres Tests de *Fellowship* | −1 SL par Échelon d'écart, dans un sens comme dans l'autre | `CRB 028 l.78` |
| *Intimidate* | *Advantage* pour un personnage *Gold* face à un Statut inférieur, en pays civilisé et tant que la violence n'a pas commencé | `CRB 028 l.80` |
| *Leadership* | *Advantage* pour commander un Statut inférieur | `CRB 028 l.82` |
| *Standing* | Rarement un effet mécanique | `CRB 028 l.84` |

Implémenté en donnée : la variante 5e de la règle `statut` de `regles.json`, une rangée par effet, lue sur l'interlocuteur que le Test déclare (`vsStatus`).

**Talents qui changent le Statut compté**

| Talent | Phrase du livre | Réf |
|---|---|---|
| *Noble Blood* | « Assuming you are dressed appropriately, you are always considered to be at least one Status Tier higher than others unless they also have the *Noble Blood* Talent, where Status is compared as normal. » | `CRB 021 l.440` |
| *Supportive* | « You not only ignore the penalty to using Charm on those of a higher Status Tier, but also gain Advantage on Charm Tests made to ingratiate yourself with those of higher Status. » | `CRB 021 l.672` |

**Arbitrages maison** (révisables, #7376) :

- *Noble Blood* : le Statut compté est l'Échelon au-dessus de l'interlocuteur, *Gold* au plus, et l'écart reste d'un Échelon au moins face à un *Gold*. Qui est du Groupe `noble` porte le Talent. La tenue ne se vérifie pas : le jeu tient le porteur pour vêtu à son rang.
- *Supportive* : tout Test de *Charm* face à un Échelon supérieur compte pour « made to ingratiate yourself ».

Lectures maison, révisables à la revue du module :

- « most other *Fellowship Tests* » : Charme, Ragot, Marchandage et Subornation. Le Divertissement en est retiré, car un noble goûte volontiers le spectacle d'un artiste *Brass* (`CRB 028 l.74`) ; la Prière s'adresse aux dieux.
- « In the wilds » : une scène d'environnement « sauvage » (`Scene.environment`) ; une scène qui n'en déclare aucun compte pour civilisée.
- « once violence has already begun » : un combat est engagé.

**Preuve d’implémentation :** CRB 028 l.78

**Implémente :** [État calculé](../implemente.generated.md#5ecarrieresstatut-et-tests-sociaux)

---

## Tests sociaux courants

Table **COMMON SOCIAL TESTS** (`CRB 028 l.27-41`), ce qu'elle dit de qui pèse sur un conseil :

| Action | Test | Source |
|---|---|---|
| *Convince someone to do what you want* | *Charm* opposé au *Cool* de la cible ; *Intimidate* obtient à court terme, et laisse un problème à long terme | `CRB 028 l.34` |
| *Inspire a crowd* | *Charm* opposé au plus bas *Cool* de ceux qui écoutent | `CRB 028 l.36` |
| *Lying* | *Cool*, *Charm* ou *Entertain (Acting)* opposé à l'*Intuition* de qui écoute | `CRB 028 l.38` |

Talents : *Cat-tongued* a l'*Advantage* au *Charm* pour mentir (`CRB 021 l.113`), *Public Speaker* au *Charm* devant un groupe (`CRB 021 l.490`).

Le Talent *Briber* dit, sans Test, qui s'achète et à quel prix (`CRB 021 l.93`).

Lectures maison, révisables à la revue du module : au conseil, la Difficulté Accessible (+20) que la campagne pose à ce Test (`EERC 100 l.63`) tient lieu du *Cool* opposé au *Charm* ; le mensonge se joue au Charme ; un notable vaut 45 en Intuition et en Calme ; le livre ne dit pas combien écoutent, et le discours gagne le nombre de personnes du livre de base 4e.

**Preuve d’implémentation :** CRB 028 l.36

**Implémente :** [État calculé](../implemente.generated.md#5ecarrierestests-sociaux-courants)
