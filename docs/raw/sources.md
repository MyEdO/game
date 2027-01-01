# Atlas RAW — Sources & conventions

Le **RAW** du projet = ces **livres** (VF — sauf le **CRB**, Core Rulebook 5e, en **VO** par arbitrage
utilisateur du 2026-09-18, et les livres VO d’un système manquant, arbitrage du 2026-11-25 — convertis en `.md` sous `Source/`, table complète ci-dessous). Référence exacte
dans [`../../AGENTS.md`](../../AGENTS.md) § *Sources VF*.

## Convention de référence

`<ABRÉV> <NN> l.<début>-<fin>` — exemple `LDB 13 l.142` :
- `<ABRÉV>` = l'abréviation du livre (table ci-dessous) ;
- `<NN>` = le **préfixe numérique** du fichier de chapitre (ex. `13` = `13 - Combat.md`) ;
- `l.<début>-<fin>` = les **numéros de ligne** du `.md` source (numérotation `cat -n` / éditeur).

C'est la même convention que les commentaires de code `// LDB 13 l.142` (1076 occurrences dans `src/`),
donc une ref de l'Atlas pointe le **même** endroit que le code.

## Les livres autorisés

| Abrév. | Livre | Dossier `Source/` | Rôle |
|---|---|---|---|
| **LDB** | Livre de base (version corrigée) | `Warhammer v4 - Livre de base version corrigee/` | Cœur des règles |
| **ADE I** | Les Archives de l'Empire, vol. 1 | `Warhammer v4 - Les archives de l'Empire volume 1/` | Carrières, talents, objets, créatures |
| **ADE II** | Les Archives de l'Empire, vol. 2 | `Warhammer v4 - Les archives de l'Empire volume 2/` | Ogres, carrières, talents, créatures |
| **AA** | Aux Armes (*Up in Arms*) | `WH - V4 - Aux Armes/` | Combat & armes, talents, sièges, montures |
| **ZI** | Le Zoo Impérial (*The Imperial Zoo*) | `WH - V4 - Le zoo imperial/` | Créatures exotiques, trait Redoutable, objets |
| **MCLB** | Middenheim, la cité du Loup Blanc | `Warhammer v4 - Middenheim la cite du Loup Blanc/` | 3 origines humaines, carrière Frère Loup |
| **EDO** | T1 — L'Ennemi dans l'Ombre | `Warhammer v4 - 1.0 L'ennemi dans l'Ombre/` | Sorts Tzeentch, créatures du Chaos, talents/traits |
| **EDOC** | T1 — Compagnon | `Warhammer v4 - 1.0 L'ennemi dans l'Ombre Compagnon/` | Véhicules, règles add. |
| **MSR** | T2 — Mort sur le Reik | `Warhammer v4 - 2.0 Mort sur le Reik/` | Créatures, règles spéciales (eau, navires…) |
| **MSRC** | T2 — Compagnon | `Warhammer v4 - 2.0 Mort sur le Reik Compagnon/` | Créatures, PNJ statblockés |
| **PDT** | T3 — Le Pouvoir derrière le Trône | `Warhammer v4 - 3.0 Le Pouvoir Derriere le Trone/` | Créatures, règles spéciales |
| **PDTC** | T3 — Compagnon | `Warhammer v4 - 3.0 Le Pouvoir Derriere le Trone Compagnon/` | Culte d'Ulric (miracles), Sceptre de Jade, PNJ, aventures secondaires, duché de Middenheim |
| **PDTP** | T3 — Prétirés | `Warhammer v4 - 3.0 Le Pouvoir Derriere le Trone Pretires/` | Deux prétirés (Erina Eberhauer, Golthog) |
| **LRC** | T4 — Le Rat Cornu | `Warhammer v4 - 4.0 Le Rat Cornu/` | Scénario (L'Ennemi Intérieur, tome 4) |
| **LRCC** | T4 — Compagnon | `Warhammer v4 - 4.0 Le Rat Cornu Compagnon/` | Skavens (histoire, clans, arsenal, magie, bestiaire), carrière Brise-fer, Croc Jaune, Montagnes du Milieu, aventures |
| **EER** | T5 — L'Empire en Ruine | `Warhammer v4 - 5.0 L'Empire en Ruine/` | Scénario (L'Ennemi Intérieur, tome 5) ; par passage : créatures et profils génériques, Traits, objets, runes, sorts, dirigeable, *Le Carroburg* |
| **EERC** | T5 — Compagnon | `Warhammer v4 - 5.0 L'Empire en Ruine Compagnon/` | Clan Jabo'fou, Ostlanders impériaux, Nordland, Changelin, aventures ; par passage : créatures, Traits, objets, sorts |
| **ACE** | Aldorf, la Couronne de l'Empire | `Warhammer v4 - Aldorf la Couronne de l'Empire/` | Objets magiques, gangs, règles de cadre |
| **AU1** | Aventures à Ubersreik | `Warhammer v4 - Aventures a Ubersreik/` | Contenu de cadre (peu de règles de combat) |
| **AU2** | Aventures à Ubersreik II | `Warhammer v4 - Aventures a Ubersreik II/` | Scénario (aventures à Ubersreik), duché de Roche noire |
| **ISS** | Les Indispensables Sorts de Sullasara | `Warhammer v4 - Les indispensables sorts de Sullasara/` | Sorts des huit Domaines, cartes de sorts |
| **BDR** | Bâtiments du Reikland | `Warhammer v4 - Batiments du Reikland/` | Cadre : bâtiments types (commerces, habitations, auberges, municipaux, religieux), accroches d'aventure |
| **MDR** | Monuments du Reikland | `Warhammer v4 - Monuments du Reikland/` | Cadre : monuments notables, leurs secrets, accroches d'aventure |
| **NDS** | Nuit de Sang | `Warhammer v4 - Nuit de Sang/` | Scénario |
| **CQF** | Ce qui frappe (*Aventures dans le Vieux Monde*) | `Warhammer v4 - Ce qui frappe/` | Scénario |
| **CSTF** | Ce sont tes funérailles | `Warhammer v4 - Ce sont tes funerailles/` | Scénario, PNJ statblockés |
| **EDSH** | L'Enfer déferle sur Hallt (*Aventures dans le Vieux Monde*) | `Warhammer v4 - L'enfer deferle sur Hallt/` | Scénario |
| **NADJ** | Nuits agitées & dures journées (*Rough Nights & Hard Days*) | `Warhammer v4 - Nuits agitees & dures journees/` | Créatures, jeux de taverne, règles spéciales |
| **MDG** | La Mer des Griffes (*Sea of Claws*) | `WH - V4 - La Mer de Griffe/` | Cadre côtier + règles navales : navires & artillerie, navigation/combat naval, carrières Côtier, cultes Manann/Stromfels, magie des mers, bestiaire marin |
| **VDM** | Les Vents de Magie (*Winds of Magic*) | `Warhammer v4 - Les Vents de Magie/` | Magie des 8 Collèges : règles d'incantation révisées + rituels, sorts par domaine, carrières de sorcier, artefacts magiques, créatures magiques (élémentaires/familiers), sites & lignes de force |
| **CRB** | Warhammer Fantasy Roleplay *5th Edition* — **VO** | `Warhammer Fantasy Roleplay 5e Core Rulebook/` | Cœur des règles de la 5e édition : création de personnage, classes & carrières, compétences & talents, règles générales et de combat, entre-aventures, religion & miracles, magie, direction de jeu, Reikland, équipement, bestiaire |
| **ADE3** | *Archives of the Empire, Volume III* — **VO** (système manquant, #5064) | `Archives of the Empire - Volume III/` | Entreprises : fondation, créanciers, Expansion, Événements, gangs criminels et guerres de territoire ; armures (ch. 22-27, #7468) : armure récupérée, réparation par soi-même, qualités, table des pièces, superposition et casques, le LDB 63 faisant foi par défaut |
| **DSLF** | *Deft Steps, Light Fingers* — **VO** (système manquant, #5064) | `Deft Steps Light Fingers/` | Crime organisé : diriger un gang, guerre des gangs · Chasse, chiens et faucons |
| **Lustria** | *Lustria* — **VO** (système manquant, #5064) | `Lustria/` | Campagne en Lustrie : exploration et pillage des cités-temples, colonies |
| **TT** | *Tribes and Tribulations* — **VO** (système manquant, #6005) | `Tribes and Tribulations/` | Orcs, Gobelins, Ogres et Trolls : gabarits de créature (Soldat, Tirailleur, Élite, Chef, Seigneur de guerre, Chaman), montures, tribus, magie Waaagh!, Némésis |
| **HEPG** | *High Elf Player's Guide* — **VO** (#5400) | `High Elf Player's Guide/` | Haute Magie, prêtres elfes, yenlui, obsessions et rêves, elfes anciens, danse de l'épée, intrigue ; carrières, origines, armurerie, navires |
| **DPG** | *Dwarf Player's Guide* — **VO** (#5400) | `Dwarf Player's Guide/` | forge runique, Rancunes, carrières et origines naines, artillerie, engins à vapeur, aéronefs, submersibles |
| **Salzenmund** | *Salzenmund: City of Salt & Silver* — **VO** (#5400) | `Salzenmund - City Of Salt & Silver/` | mine, contrebande, carrière de contrebandier, esprits du Laurelorn |
| **LSS** | *Lords of Stone and Steel* — **VO** (#5400) | `Lords of Stone and Steel/` | exploration souterraine, état des tunnels, combat souterrain, Activités naines, tatouages · runes d'objets nommés |
| **TOS** | *Temple of Spite* — **VO** (#5400) | `Temple of Spite/` | magie noire elfique, Dons de Khaine, navires tirés par une bête ; bestiaire et équipement elfes noirs |
| **SWC** | *Sea Wardens of Cothique* — **VO** (#5400) | `Sea Wardens of Cothique/` | char de guerre en combat ; bestiaire d'Ulthuan |
| **TAV** | *Taverns of the Old World* — **VO** (#5400) | `Taverns of the Old World/` | générateur de taverne |
| **HOW** | *Hirelings of the Old World* — **VO** (#5400) | `Hirelings of the Old World/` | Activité confiée à un mercenaire, tarifs, profils |
| **GMB** | *GM Screen Booklet* — **VO** (#5400) | `GM Screen Booklet/` | Statut d'un lieu, mort héroïque, Motivations, événements de taverne, emplois, liens entre Personnages, Destinées |
| **GMI** | *GM Screen Individual Pages* — **VO** (#5400) | `GM Screen Individual Pages/` | noms par race ; trait, Motivation, ambition et manie d'un Personnage |
| **EW** | *The Emperor's Wrath* — **VO** (#5400) | `The Emperor's Wrath/` | tank à vapeur, momies du Furdienst |
| **SYL** | *Sylvania: The Cursed County* — **VO** (#5400) | `Sylvania - The Cursed County/` | donnée seule : créatures, armes, bateaux, tables de voyage |
| **FOH** | *Forest of Hate* — **VO** (#5400) | `Forest of Hate/` | donnée seule : créatures, herbes, maladie |
| **CCF** | *The Corsairs of Captain Flariel* — **VO** (#5400) | `The Corsairs of Captain Flariel/` | donnée seule : créatures, objets, attribut et sorts du Domaine de la Magie noire |
| **TNP** | *The Night Parade* — **VO** (#5400) | `The Night Parade/` | donnée seule : créatures, objets et lieux |
| **WBM** | *The Warband of Bayl of Many Eyes* — **VO** (#5400) | `The Warband of Bayl of Many Eyes/` | donnée seule : gabarits du Chaos, Destrier du Chaos, Marque de Nurgle |
| **AU3** | *Ubersreik Adventures III* — **VO** (#5400) | `Ubersreik Adventures III/` | scénarios ; donnée par passage |
| **FOB** | *Feast of Blood* — **VO** (#5400) | `Feast of Blood/` | scénario ; donnée par passage |
| **SHP** | *Skarok and a Hard Place* — **VO** (#5400) | `Skarok and a Hard Place/` | scénario ; donnée par passage |
| **SKC** | *Skeleton Crew* — **VO** (#5400) | `Skeleton Crew/` | scénario ; donnée par passage |
| **SOM** | *Spirit of Mondstille* — **VO** (#5400) | `Spirit of Mondstille/` | scénario ; donnée par passage |
| **RM** | *Reikland Miscellanea* — **VO** (#5400) | `Reikland Miscellanea/` | recueil de livrets déjà au registre : aucune donnée ne le cite |

> **Règle 1 du projet** : toute règle vient de ces livres ; en cas de doute, **lire le `.md` et citer**.
> Les tomes/suppléments sont des **sources de règles** (leur donnée mécanique = RAW) ; seule leur prose
> d'intrigue n'est pas une *règle*. Mine-les aussi sérieusement que le LDB.

## Chapitres de cadre et de scénario

La donnée et le code prennent dans ces chapitres un fait, un profil ou une phrase de règle isolée qu'aucune fiche ne
développe. Chaque ligne nomme le passage et ce qu'il fonde.

### Règles et profils pris au passage

| Passage | Ce qu'il fonde |
|---|---|
| `EDOC 093 l.9`, `EDOC 094 l.7`, `EDOC 095 l.13`, `MSRC 60 l.29` | chances de mutation d'un cultiste (25 %), d'un acolyte (50 %), d'un Magus (50 % à chaque niveau de Carrière) et d'un sorcier du culte ; les tables sont dans [corruption](4e/corruption.md) |
| `EDOC 097 l.3`, `MSRC 60 l.19` | Carrière Magus du Culte de Tzeentch, cultistes supérieurs de la Couronne Rouge |
| `EDOC 104 l.3-187` | sorts du Domaine de Tzeentch et Trait Marque de Tzeentch (l.131-133) ; le lancer du *Dhar* est dans [magie](4e/magie.md) |
| `EDOC 078 l.31` | Trait à cible nommée : Animosité et Effrayé envers une personne |
| `EDOC 086 l.3` | nature de Tzeentch |
| `VDM 84 l.7-11` | un lieu se sature en magie ; les niveaux sont dans [magie](4e/magie.md) |
| `MDG 15 l.9` | quarts et repos à bord |
| `MDG 59 l.9-11` | choix entre navigation des Personnages, navigation d'équipage et longs voyages |
| `MDG 12 l.29-39` | corsaires elfes noirs et arches noires |
| `MSRC 47 l.5`, `MSRC 49 l.5`, `MSRC 50 l.5` | milieu et taille de l'anguille du Reik, de la naïade et du brochet du Stir |
| `EDO 51 l.106` | porte secrète verrouillée et barrée de l'autre côté |
| `EDO 77 l.58`, `MCLB 20 l.107-111`, `MCLB 25 l.124`, `MSR 66 l.67`, `NADJ 47 l.205` | profils qui prouvent une spécialité de Compétence, un Trait ou un Talent |

### Lieux, routes et factions

| Passage | Ce qu'il fonde |
|---|---|
| `EDOC 011 l.13`, `EDOC 012 l.7`, `EDOC 013 l.5`, `EDOC 014 l.5` | rangs d'une région : Province Électrice, Province, Domaine, fief |
| `EDOC 032 l.11`, `EDOC 033 l.5`, `EDOC 034 l.5` | route impériale, route principale, route secondaire |
| `EDOC 035 l.9-19`, `EDOC 036 l.5`, `EDOC 037 l.5`, `EDOC 038 l.5` | compagnies de diligences et leurs lignes |
| `EDOC 056 l.9`, `EDOC 057 l.5-9` | patrouilleurs routiers et leur ronde |
| `EDOC 090 l.3-5`, `EDOC 092 l.3` | la Main Pourpre et son symbole |
| `MSRC 57 l.9`, `MSRC 59 l.5` | la Couronne Rouge |
| `EDO 75 l.297-409`, `EDO 76 l.38` | Bögenhafen et le duché de Saponatheim |
| `ACE 13 l.7`, `ACE 14 l.3-11`, `ACE 15 l.3-7`, `ACE 16 l.9-11`, `ACE 38 l.179`, `ACE 42 l.35` | gangs des quais d'Altdorf, armoiries, Grand Temple, cloître des Sœurs de Sigmar |
| `BIU 04 l.5-27`, `BIU 09 l.11`, `BIU 12 l.16-135`, `BIU 13 l.65-68`, `BIU 14 l.20-63`, `BIU 17 l.16-65`, `BIU 21 l.24-74` | Ubersreik : ses factions, ses quartiers, son duché et ses fiefs ; la Boîte d'initiation ne donne que le cadre |
| `ADE I 14 l.11` | où vivent les halflings du Reikland |
| `MCLB 19 l.85` | grain d'achillée le lutin |
| `MDG 08 l.41` | Grand Phare de L'Anguille |
| `MSRC 12 l.5-9`, `MSRC 13 l.3` | le Plénipotentiaire à Kemperbad |
| `MSR 55 l.123`, `MSR 57 l.94`, `MSR 58 l.13`, `MSR 64 l.30`, `MSR 69 l.7` | hors-la-loi et château von Wittgenstein |
| `NADJ 46 l.31` | la gravin Maria-Ulrike et ses rivaux |

### Chapitres 1 à 6 de L'Ennemi dans l'Ombre

`EDO 06 l.5-7`, `EDO 07 l.7`, `EDO 08 l.3-57`, `EDO 14 l.5-45`, `EDO 16 l.15-68` et `EDO 17 l.5-9` : l'auberge, la route,
le lieu du massacre et l'auberge suivante, que joue la campagne « diligence » (dossiers du projet du jeu de rôle).

| Passage | Ce qu'il fonde |
|---|---|
| `EDO 21 l.17-30` | l'arrivée à Altdorf, et ce que la ville fait aux nouveaux venus et à leur Sixième Sens |
| `EDO 24 l.5-25`, `EDO 26 l.5-119` | la Königsplatz et son chasseur de primes, la soirée au Batelier et ses variantes |
| `EDO 29 l.5`, `EDO 30 l.5-13`, `EDO 31 l.5-33` | le passage gratuit à bord du Bérébéli, le Reik et le canal de Weissbruck : étapes, durées, dangers |
| `EDO 32 l.5-105` | Weissbruck, et l'attaque du Bérébéli : fumée de la cabine, pots d'huile enflammée, amarre |
| `EDO 33 l.5-20`, `EDO 34 l.5-13` | ce que la lettre de « Q.F. » laisse déduire, le sort d'Adolphus, et la Bögen à remonter |
| `EDO 36 l.9-35` | Adolphus Kuftsos et ses hommes de main, que sa blessure et un Commandement raté laissent Brisés |
| `EDO 38 l.5-17`, `EDO 39 l.5-75` | l'arrivée à Bögenhafen, le faux cabinet de Garten Weg et son piège : porte et fenêtres verrouillées (BE 2, B 6), l'entité de la ruelle de derrière |
| `EDO 40 l.7-10` | les récompenses du chapitre 5 |
| `EDO 42 l.5-34` | la Schaffenfest, son enceinte et son Guet : arrestation, plastron réduit aux échauffourées |
| `EDO 43 l.5-76` | les guérisseurs, les rumeurs et Megret la mystique |
| `EDO 43 l.78-199` | les événements de la foire et ses jeux : course à pied, ancre, poteau graissé, marteau, tir à la corde |
| `EDO 44 l.5-51` | le ring de Klaus Schattiger, le marché aux bestiaux et les lices |
| `EDO 44 l.55-87` | le Tribunal des Fêtes, ses jurés, ses amendes et ses heures de pilori ; Gottri |
| `EDO 44 l.89-122` | la Zoocopée, l'évasion du gobelin et sa poursuite jusqu'aux égouts |
| `EDO 45 l.3-12`, `EDO 46 l.5-160` | les récompenses et les profils du chapitre 6 |
| `EDO 75 l.200-232` | l'appontement Haagen, la Dreieckeplatz et le Palais de Justice |

### Mort sur le Reik

Ce que joue la campagne « diligence » au deuxième tome (dossiers `MSR` du projet du jeu de rôle), hors des règles de voyage de
[déplacement](4e/deplacement.md).

| Passage | Ce qu'il fonde |
|---|---|
| `MSR 15 l.5-7` | le péage du canal de Weissbruck et ses trois jours jusqu'à Altdorf |
| `MSR 15 l.15-67` | Altdorf : contrôle du fleuve, avis de recherche (20 % par jour), filature de la Main Pourpre, entraînement |
| `MSR 76 l.5-33` | l'aval ou l'amont au départ de Wittgendorf, et ce qui arrive à qui refuse les Blucher |
| `MSR 77 l.5-35` | l'achat de la cargaison à 15 % au-dessus du prix, et le contrat des Blucher |
| `MSR 78 l.5-49` | l'auberge Le Col du Cygne et ses clients |
| `MSR 83 l.7-19` | Klaus le contremaître |
| `MSR 83 l.23-47` | les quatre façons de perdre le bateau à Altdorf, ou de l'y laisser à quai |

### Le Pouvoir derrière le Trône et son Compagnon

Ce que joue la campagne « diligence » au troisième tome (dossiers `PDT` et `PDTC` du projet du jeu de rôle).

| Passage | Ce qu'il fonde |
|---|---|
| `PDT 24 l.46` | la Main Pourpre, spécialité du Talent Savoir-vivre |
| `PDT 34 l.474` | le médaillon du champion de Middenheim |
| `PDT 47 l.44` | l'or et les parures de la voleuse |
| `PDT 50 l.25`, `PDT 50 l.124` | le sceau de Middenheim, les bijoux et l'amulette du sorcier |
| `PDT 14 l.5`, `ADE I 06 l.19` | la route d'Altdorf à Middenheim et le pays qu'elle traverse |
| `PDTC 11 l.114`, `PDTC 11 l.166` | l'invitation et le menu de la réception du Graf |
| `PDTC 62 l.15`, `PDTC 62 l.23` | la tapisserie et le portrait de la maison Dralst |
| `PDTC 75 l.38` | la bande de toile que le maître chanteur jette au village |

## EXCLU des règles

**Boîte d'Initiation WFRP 4e** (`Warhammer v4 - Boite d'Initiation Personnages/`, fiche « À lire en premier » et six personnages
prétirés, abrév. **BI** ; `Warhammer v4 - Boite d'Initiation Livre d'Aventures/`, **BIA** ; `Warhammer v4 - Boite
d'Initiation Guide d'Ubersreik/`, **BIU**) — **Starter Set à ruleset simplifié divergent** du LDB.
**JAMAIS** une source de règles ni de stats.
