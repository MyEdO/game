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

## EXCLU des règles

**Boîte d'Initiation WFRP 4e** (`Boite d'Initiation WFRP 4e Edition VF/`, `WH4_FR_BI_Livre_Aventure/`,
`WH4_FR_BI_Livre_Ubersreik/`, `Warhammer v4 - Boite d'Initiation Personnages/` — fiche « À lire en premier » et
six personnages prétirés, abrév. **BI**) — **Starter Set à ruleset simplifié divergent** du LDB.
**JAMAIS** une source de règles ni de stats.
