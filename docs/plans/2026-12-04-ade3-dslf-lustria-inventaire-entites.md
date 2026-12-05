# Inventaire de complétude — ADE3, DSLF, Lustria (VO)

Ticket: #5915, #5931, #5934, #5966

> Artefact DATÉ 2026-12-04 — sortie de l'inventaire par TYPE d'entité de `docs/ajouter-un-livre-source.md` § 5 (patron `docs/plans/2026-07-22-vdm-inventaire-entites.md`), un agent par livre, réconcilié contre `src/data/` et `projets/`. Sert de base aux tickets de système (#5358, #5361, #5480, #5481, #5482) et à la curation #5931, soldée par la section « Curation #5931 » ; se supprime quand #5934 et #5966 sont soldés.

Périmètre de chaque ligne (colonne finale ou crochets) : `vf:<livre>` (déjà porté par un livre VF : emplacement ou variante, jamais une seconde entité) · `systeme:#N` (système porté par le ticket N) · `donnee-vo` (entité absente de la VF, à curer en #5931, prose VO verbatim adressée).

## Réconciliation (décisions)

| Livre | Contenu | Couche | Disposition |
|---|---|---|---|
| Lustria | exploration et pillage des cités-temples (ch.84-85) | système | déjà au catalogue (regles, activities, sites, stakes, trappings), #5274 |
| Lustria | campagne en jungle, expéditions, rencontres, événements (ch.80-83, 87-88) | système | #5358 |
| Lustria | la colonie entre expéditions (ch.86) | système | #5480 |
| Lustria | créatures et PNJ, traits, objets et objets magiques, sorts, talents, carrières (skinks compris), maladies, dieux | donnée | #5931 ; variantes du bestiaire BNO et du Zoo : emplacement ou variante |
| ADE3 | Entreprises (ch.05-21) | système | #5481 |
| ADE3 | armures, cultes de Handrich, Khaine, Solkan et Rhya, Hedgecraft, familiers, canalisation alternative et cants, PNJ | donnée | #5931 ; `creatures#blaireau` = variante (profil de familier absent) |
| DSLF | crime organisé (ch.IV, 056-067) | système | #5361, gang #5482 |
| DSLF | miracles de Ranald et de Taal, carrières, outils, contacts, lois, hors-la-loi, chasseurs de primes, voyage | donnée | #5931 ; activités de voyage d'EDOC et PNJ HCVM homonymes = variantes ; `spells#piste-froide` = variante |


## Curation #5931 (dispositions)

Toute entité `donnee-vo` créée porte `source {book, page, note}` et sa prose VO par `descRef` ; chaque chapitre cité est au catalogue de l'Atlas (`scripts/raw/chapitres.json`, `enCatalogue`). Ce qui n'est pas créé l'est pour le motif de sa ligne ci-dessous.

| Famille | Créé | Non créé, motif |
|---|---|---|
| Créatures et PNJ | Lustria : 34 du bestiaire, 15 PNJ nommés (dont Adella, Luthor Harkon, Lord Finrian, Lokhir Fellheart, Anomoq, Tlat'l, Lord Skrolk, Crotaz'l) ; DSLF : 5 chiens et faucons à prix d'achat, 7 PNJ ; ADE3 : 6 familiers, suite de Knopp-Inzel, Grafina Griselda | variantes : Skink, Skink caméléon, Saurus, Kroxigor, Coatl, Slann (et ses générations), Cold One, Salamander, Terradon, Culchan, Jaguar, Giant Bat, Stegadon, Carnosaur, Horned One (`creatures#cornu`), PNJ HCVM (`receleur`, `faussaire`, `racketteur`, `charlatan`, `homme-du-guet`, `sergent-du-guet`, `brigand`, `chef-de-bande`) → #5934 ; Malformed Saurus Spawn (maladie sans forme) → #5966 |
| Traits, qualités | 24 Traits (Télépathie, Caméléon, Attaquant immobile, Dressés de chasse, Traits de compagnon, Facilement confus, Regard vampirique…), qualité Volée ; Redoutable reçoit l'emplacement Lustria (Grim) | Experimental (véhicule absent) → #5966 ; Flammable = variante de `inflammable` → #5934 |
| Objets | 28 objets et objets magiques (armes d'obsinite, Épée de peste, Lame du dragon, Heaume du Kraken, outils de voleur DSLF, Tenue de chasseur…) ; forme 3D des armes de PNJ | armures d'ADE3 22-27 et Soft Kit, sarbacane, Starmetal, véhicules et machines de guerre → #5966 ; armures LDB réimprimées, Liber Bubonicus, Smoke Bomb, Great Helm → #5934 |
| Maladies, symptômes | 4 maladies, 2 symptômes | 8 maladies que `4e/maladies#maladie-type` n'exprime pas → #5966 ; Bleeding Eyerot, Organ Failure → #5934 |
| Sorts, miracles, domaines | 71 sorts et miracles (Ranald par aspect, Taal, Mathlann, Haute Magie, WAAAGH!, Handrich, Solkan, Rhya, Magie naturelle) ; domaine `haute-magie` ; emplacements `waaagh-majeure`, `bonne-volonte`, `charme-protecteur` | variantes : The Heat Is Off (`piste-froide`), 'Eadbutt! (`coup-d-boule`), Mirkride, Nepenthe, Nostrum, Part the Branches → #5934 ; sort sans titre de Lustria 78 l.91-93 (défaut d'extraction) ; 24 cants, Spirit-Bonding → #5966 |
| Dieux | 4 aspects de Ranald (`aspectDe`), Solkan, 26 dieux de Lustria (fiches de saveur) ; Handrich et Rhya complétés | Mathlann elfe (règle à trancher), Vieille Foi, strictures → #5966 |
| Carrières, talents, compétences, espèces | 16 carrières, 3 talents, spécialisations, groupe `haut-elfe`, origines d'Altdorf d'ADE3 | variantes de carrières (Prêtre de Ranald, Pickpocket, Burglar, Embezzler, Prêtre de Taal, Nonne du Cerf blanc, Scout, Sorcier de village) → #5934 ; Skink jouable, Power Familiar → #5966 ; remplacements Lustria (`aLaPlaceDe`) → #5358 |
| Règles, tables, activités | 144 règles (lois, vol, recel, Guet, peines, prison, hors-la-loi, chasseurs de primes, voyage, chasse, hommes-lézards, Slann, Skinks, armures récupérées et réparées, Vieille Foi) ; 13 Activités `blocked` vers #5966 | systèmes de voyage en étapes, Contacts, prison, chasse → #5966 ; Activités de voyage homologues d'EDOC → #5934 ; lignes de scénario (Lustria 26 l.119, 31 l.25, 44 l.31, 47 l.139) → adaptation des aventures |
| Vocabulaire | — | manques nommés aux raisons de `JOURNAL_MJ` (`src/engine/traits/parity.test.ts`) et au stock `SPELL_NARRATIF_STOCK` → #5966 |

## Lustria

Réf nue : `Lustria NN l.X` (NN = préfixe du fichier `Source/Lustria/NN - *.md`, lignes 1-based du fichier).
Colonne périmètre en tête de chaque ligne entre crochets : `vf:<livre>` / `systeme:#5358|#5480|#5274` / `donnee-vo`.
Sondes générales : index TSV (label normalisé FR, grep -i) + `git grep -n -i -E "<radical EN|FR>" -- src/data projets` ; les labels du catalogue sont en français, les radicaux EN seuls ne remontent rien (sonde EN ET FR lancées à chaque fois).
Convention : « (non reconfirmé) » = candidat trouvé par label, valeurs non comparées champ à champ.

### Réconciliation des 10 « book: lustria » déjà au catalogue (ch.84-85 uniquement)
Comptage réel (pas 10) : regles 7, activities 10, sites 8, stakes 1, trappings 9 (+ `raw.manifest.json:179-188` `4e/lustrie`, `books.json:161`).
- `regles.json` : type-de-cite-temple-decouverte (`Lustria 84 l.23`), defenses-et-butin-des-cites-temples (`84 l.42`), consequences-de-l-or (`85 l.27`), -des-gemmes (`85 l.33`), -de-l-obsinite (`85 l.39`), -des-restes-de-monstres (`85 l.45`), -des-tablettes-de-pierre (`85 l.51`).
- `activities.json` : restes-d-expedition, excaver-la-pyramide, plonger-dans-les-ruines, butin-des-profanateurs, fouiller-apres-les-pillards, restes-de-monstres, chercher-les-oeufs, creuser-l-or, fouiller-la-cite, piller-la-cite-vivante (`84 l.44-51`).
- `sites.json` : rien-ne-subsiste, cite-ensevelie, cite-engloutie, cite-profanee, cite-pillee, cite-abandonnee, cite-en-ruine, cite-vivante. `stakes.json` : site-decouverte (`84 l.11`).
- `trappings.json` : or-plat-decoratif, ornements-d-or, gemmes-douze-joyaux, joyau, obsinite-bloc, crane-de-stegadon, oeuf-de-sang-froid, pierre-de-stele, plaque-sacree (`85 l.15-31`).
- Concordance au Source : les 7 lignes de `84 l.44-51` = 10 activités (Abandoned City = 3 : restes-de-monstres, chercher-les-oeufs, creuser-l-or) ; la table `84 l.25-32` et la table `84 l.44-51` sont couvertes. Défauts du Source à connaître : `84 l.23-32` ne donne aucune ligne 46-55 (Plundered City 41-45, puis Abandoned 56-70) ; `84 l.49` la ligne Abandoned City a la cellule « Discovery » vide.
- Tout le reste du livre (ch.50-79, 81-83, 86-88, lieux/PNJ) n'a AUCUNE entrée `lustria`. Le ch.84 `l.34-38` (exemple, « Considérations ») et la phrase Obsinite `85 l.37-39` : non comparés ligne à ligne aux champs `desc` du catalogue (non couvert).

---

### 11-15 - Lieux de pouvoir (Ziggurat of Dawn … Fire Bogs) (5)
- `Lustria 13 l.19-27` **[règle-mécanique·neuf]** Wellsprings of Eternity — boire : apprendre 1 sort (comme Witch!), vision 1d10 (5 paliers de 2), Test Difficile (-10) Cool sinon -3 Blessures permanentes — [donnee-vo, lieu] absent (sonde : `git grep -i -E "Wellsprings|Sources? d.Éternité|Witch!" -- src/data projets` : talent Witch! non retrouvé sous ce nom ; non reconfirmé)
- `Lustria 13 l.21-27` **[table·neuf]** Visions des Wellsprings 1d10 — 5 entrées narratives — [donnee-vo] absent
- `Lustria 14 l.27-31` **[objet/véhicule·neuf]** Terradon Glider — Équipage 2, BE 4, B 23, altitude 200 ft, trait Experimental (2) — [donnee-vo] absent (sonde `Glider|planeur` : rien)
- `Lustria 14 l.31` **[trait·neuf]** Experimental (n) — Test Challenging Trade (Engineering)/heure, doubles = panne jusqu'à n fois — [donnee-vo] absent (`traits.json` : aucun ; sonde `Experimental|Expérimental` : seul `skills.json` hors sujet)
- `Lustria 12 l.17-23`, `11 l.19-29` : Lake Xuhua, Stellar Pyramids, Sentinels, Sky Roads, Sentinel of Time… narratifs, sans valeur mécanique chiffrée (ignorés).

### 16-25 - Skeggi, Quetza (lieux/PNJ) (5)
- `Lustria 18 l.57-65` **[PNJ·neuf]** Adella of the Thousand Mouths — M4 WS62 BS33 S45 T41 I58 Ag38 Dex55 Int68 WP55 Fel64 W18, Armour 2 (6), Distracting, Weapon (Spear/Sword) +8 ; trappings : Magical Sword of Warping (ignore Armure y compris peau écailleuse) — [donnee-vo] absent (sonde `Adella|Mille Bouches|Thousand Mouths`)
- `Lustria 19 l.37-57` **[PNJ·neuf]** Soren Hoarder, Vitki — M4 WS48 BS29 S31 T45 I55 Ag52 Dex40 Int65 WP65 Fel45 W17, Spellcaster (Petty, Tzeentch, Witchcraft) ; sorts Petty/Arcane/Witchcraft/Tzeentch listés — [donnee-vo] absent (sonde `Soren|Hoarder`)
- `Lustria 26 l.21-27` **[créature·neuf]** Serpents of Sotek — M3 WS45 S30 T35 I70 Ag65 Int20 WP35 W45, Armour 2 (5), Swarm, Venom (Hard), Weapon +6 — [donnee-vo] absent (sonde `Serpents? de Sotek`)
- `Lustria 26 l.76-82` **[créature·neuf]** Malformed Saurus Spawn — M3 WS53 S58 T55 I25 Ag35 Dex25 Int11 WP20 W17, Armour 3 (8), Disease (Yellow Skull Fever), Infected, Weapon +9 — [donnee-vo] absent (sonde `Spawn|Rejeton`)
- `Lustria 26 l.145-153` **[créature·neuf]** Uthl'kritchnaak, Exalted Herald of Nurgle — M6 WS75 BS55 S55 T77 … W62, Armour 1 (8), Corruption (Major), Daemonic 8, Fear 3, Regenerate, Spellcaster (Nurgle)… — [donnee-vo] absent (sonde `Uthl` : seul `stars.json` hors sujet)
- `Lustria 26 l.43-54` **[table·neuf]** The Poxes of the Cauldron — 1d100 : Black Plague, Blood Rot, Bloody Flux, Itching Pox, Ratte Fever (LDB), Bilious Ague, Bleeding Eyerot, Choking Lungblight, Yellow Skull Fever ; Test Very Hard (-30) Endurance — [systeme:#5358] absent (`tables.json` ; la table est appelée par `83 l.118` et `87 l.51`)
- `Lustria 26 l.92-111` **[objet magique·neuf]** Pectoral of Qotl — Test Challenging Cool puis d10 (météo : pluie, vent, foudre, brouillard, lumière, chaleur Dmg 8, glace, foudre x3 Dmg 10, ouragan Dmg 11, 2 jets) — [donnee-vo] absent (sonde `Pectoral|Qotl`)
- `Lustria 26 l.129-133` **[objet magique·neuf]** Tecutoltec's Bracer — Test Difficult (-10) WP : séisme 30 yd, Dmg 9, Prone — [donnee-vo] absent (sonde `Tecutoltec|Bracelet de`)
- `Lustria 26 l.155-157` **[objet·neuf]** Horn of Desecration — 1x/Round, nuée de vermine sur 1d10 ennemis, -2 — [donnee-vo] absent
- `Lustria 26 l.159-161` **[arme·neuf]** Plaguesword — blessé : Test Difficult (-10) Endurance sinon Poisoned ; Magical — [donnee-vo] absent
- `Lustria 26 l.119,133` **[règle-mécanique·neuf]** Corrupting Influence Moderate (Autel) / Major (Salle du trône) + Test Hard (-20) Cool, marque de Nurgle — [donnee-vo, scénario Quetza] (non sondé : doctrine scénario)

### 27 - Lord Skrolk (3)
- `Lustria 27 l.19-37` **[PNJ·neuf]** Lord Skrolk, Skaven Plaguelord — Corruption (Moderate), Disease (Ratte Fever), Spellcaster (Petty, Nurgle, Plague), Luck 7, Endurance 105… ; règle : Test Difficult (-10) Lore (Magic) par sort non-petty sinon lecture du Liber Bubonicus — [donnee-vo] absent (sonde `Skrolk`)
- `Lustria 27 l.41` **[objet·neuf]** Liber Bubonicus — grimoire (tous sorts Lore of Nurgle + Skaven Lore of Plague), Corrupting Influence Major — [donnee-vo] absent
- `Lustria 27 l.45-47` **[arme·neuf]** Rod of Corruption — Test Average (+20) Endurance sinon Gangrène ; aura 3 yd, > 3 Rounds : Challenging Endurance sinon maladie (Cauldron) — [donnee-vo] absent

### 28-33 - Côte des Vampires (Harkon, Black Jens, Brine Wife) (7)
- `Lustria 30 l.27-35` **[PNJ·neuf]** Black Jens, Ghoul Chancellor — M4 WS50 BS50 S30 T40 I40 Ag30 Dex30 Int45 WP60 Fel45 W17, Bite +5, Fear (2), Hungry, Infected, Weapon +7 — [donnee-vo] absent (sonde `Black Jens|Jens`)
- `Lustria 32 l.23-35` **[PNJ·neuf]** Luthor Harkon — Bite +8, Corruption (Minor), Die Hard, Fear 2, Frenzy, Undead, Vampiric, Vampiric Gaze, Wall Crawler, Weapon (Rapier +10 / Zweihander +11) ; règle Vampiric Gaze (Opposé WP/Cool, durée 1h x (1+SL)) — [donnee-vo] absent (sonde `Harkon` : creatures.json:18506 mention dans une desc de Syrène, hors entité)
- `Lustria 32 l.37-51` **[table·neuf]** Harkon's Personalities 1d10 (7 personnalités + Test Challenging Cool toutes les d10 h) — [donnee-vo] absent
- `Lustria 33 l.29-51` **[PNJ·neuf]** The Brine Wife (Syreen) — Amphibious, Ethereal, Fury, Spellcaster (Petty, Necromancy, Witchcraft), Terror 3, Undead, Unstable, Weapon +7 ; Brine Wife's Call (Hard -20 Cool, rayon = Initiative, effet Unconscious) — [donnee-vo] homonyme probable : `creatures#syrene-bleue` (mer-des-griffes p.145, non comparée)
- `Lustria 33 l.49` **[objet·neuf]** Mirror of Scrying — donne Psychometry, source mineure de Corruption — [donnee-vo] absent
- `Lustria 31 l.25` **[règle-mécanique·neuf]** Straits of Tlaxot (sargassum) — Test Hard (-20) Boat Handling/Sail/Row sinon Entangled, 2d10 h, passage 5 GC/membre — [donnee-vo, scénario] absent
- `Lustria 31 l.71-75` **[lieu·neuf]** Shrine of Life (Jade stele) — aura 1 mile, créatures non Daemonic/Undead n'attaquent pas ; Jade Wizards : Very Easy (+60) Language (Magick) ; Dhar/Shyish Very Hard (-30) ; séjour 1 semaine — [donnee-vo] absent

### 34-39 - Citadelle du Crépuscule, colonies elfes, arsenal (15)
- `Lustria 35 l.105-113` **[miracle·neuf]** Waterlungs (Mathlann) — Portée Fel yd, 1 cible, Fel BE h ; +1 cible/+2 SL — [donnee-vo] absent (dieu `gods#mathlann` présent LDB ; sonde `Mathlann` : aucun miracle ; `Poumons? d.eau|Waterlungs`)
- `Lustria 35 l.115-121` **[miracle·neuf]** Cloak of Mathlann — navire invisible, Fel minutes, +2 SL/mât supplémentaire — [donnee-vo] absent
- `Lustria 35 l.127-135` **[sort·neuf]** Shroud of Fog (Lore of Shadows) — CN 8, Moi, AoE WP BE miles, WP minutes, visibilité 10 yd — [donnee-vo] absent (sonde `Shroud of Fog|Manteau de brume|Brume` : `spells#brume-mystique-magie-du-marais` homonyme partiel)
- `Lustria 35 l.97-99` **[objet magique·neuf]** Wraith Cylinder Apparatus — effet = Cloak of Mathlann, activé par Lore of Shadows (sort lié) — [donnee-vo] absent
- `Lustria 37 l.15-25` **[PNJ·neuf]** Lord Finrian — Armour 4 (8), Hatred (Dark Elves), Prejudice (Dwarfs), Weapon (Dragon Blade) +8 ; Dragon Blade : trait Champion — [donnee-vo] absent (sonde `Finrian`)
- `Lustria 38 l.9-19` **[créature·neuf]** Swiftfeather Roc — M2 WS45 S40 T40 I50 Ag55 Int25 WP45 W32, Bestial, Bite +6, Flight 160, Size (Large), Weapon (Talons) +8 ; Trained (Broken, Drive, Magic, War) ; règle Skycutter chariot (seul Swiftfeather tire) — [donnee-vo] absent (sonde `Swiftfeather|Roc` : seuls faux positifs sous-chaîne)
- `Lustria 38 l.25-29` **[règle-mécanique·neuf]** Warpdust Typhoon — Batten Down, Challenging Boat Handling, 1d10+1 Dmg/Round, Corruption mineure, Average (+20) S, 5-10 Rounds — [donnee-vo] absent
- `Lustria 38 l.31-33` **[qualité·neuf]** Volley (n) — n tirs à la fois, jets séparés, Dommages -4 en mode Volley — [vf:aux-armes ? non] absent : `qualities#salve` (aux-armes p.126, Salvo = compteur de munitions) est une mécanique DIFFÉRENTE → homonyme proche, à trancher
- `Lustria 38 l.39-44` **[arme/artillerie·neuf]** Eagle Claw Bolt Thrower — 200 GC, Enc 25, Exotic, portée 150, +13, Accurate ou Volley 6, Crewed 2, Reload 3 — [donnee-vo] absent (sonde `Eagle|Aigle` : `siege-engines.json` sans entrée ; `artillery` : aucune)
- `Lustria 38 l.39-44` **[arme/artillerie·neuf]** Eagle Eye Bolt Thrower — 45 GC, Enc 4, Exotic, 90, +11, Damaging, Crewed 1, Reload 1 — [donnee-vo] absent
- `Lustria 38 l.46-54` **[véhicule·neuf]** Hawkship — 300, équipage 18, voile M9(C5), Man +2SL, Taille 20, T45 W120, Carries 150, Shallow Draught/Smoothing/Sturdy 2 — [donnee-vo] absent (sonde `Hawkship|Faucon` : faux positifs)
- `Lustria 39 l.15-33` **[PNJ·neuf]** Lokhir Fellheart — Armour 5 (9), Hatred (High Elves), Regeneration, Terror 2 ; Helm of the Kraken (+2 PA partout, Regeneration, Terror 2) ; The Red Blades (dés inversables pour Dmg, Magical) — [donnee-vo] absent (sonde `Lokhir|Fellheart`)
- `Lustria 39 l.31` **[objet magique·neuf]** Helm of the Kraken ; `39 l.33` **[arme magique·neuf]** The Red Blades — absent
- `Lustria 14 l.77`, `36 l.14-30` : Volcanic Islands, Turtle Isles, Star Tower, Amulet of Sunfire : narratifs.

### 40-48 - Cités-temples, Tlaxtlan (4)
- `Lustria 44 l.31` **[règle-mécanique·neuf]** Tlaxtlan : +2 SL Casting/Channelling Lore of Heavens ; Morrslieb pleine : 8 sur unités = Minor Miscast — [donnee-vo, scénario] absent
- `Lustria 47 l.139` **[règle-mécanique·neuf]** +1 SL Fel avec les Skinks témoins (événement Stegadon) — [donnee-vo, scénario] absent
- `Lustria 48 l.43-61` **[PNJ·neuf]** Tzku'Ta (Skink) — M6 WS24 BS40 S32 T26 I56 Ag60 Dex45 Int67 WP63 Fel58 W10, Leader, Spellcaster (Petty, Heavens) ; sorts Petty Bearings/Dazzle/Dart/Warning, Arcane Aethyric Armour/Flight, Heavens Starcrossed/T'Essla's Arc — [donnee-vo] absent (sonde `Tzku`) ; sorts : `spells#arc-de-t-essla` présent (à confirmer)
- `Lustria 46-47` (défenses, lieux) : sans profil chiffré.

### 50 - The Old Ones (25)
- `Lustria 50 l.30-78` **[dieu·neuf]** Chotec, Tzunki, Tepok, Tlazcotl, Huanchi, Quetzl, Itzl (panthéon principal ; couleurs, domaine, totem) + `Lustria 56 l.19` Sotek — [donnee-vo] absent : `gods.json` ne porte aucun dieu des Anciens (sonde index + `git grep -i -E "chotec|tzunki|tepok|tlazcotl|huanchi|quetzl|itzl|sotek" -- src/data projets` : seulement `raw.manifest.json`/`stars.json` hors sujet)
- `Lustria 50 l.81-98` **[dieu·neuf]** Catalogue des Anciens vénérés (18) : Axlberyn, Caxuatn, Conalxa, Inhamex, Potec, Quatl, Quetli, Rigg, Tlanxa, Tzcalli, Tzcatli, Uxmac, Xapati, Xhotl, Xholanka, Xokha, Xoloc, Yuxa — domaine + info — [donnee-vo] absent

### 51-53 - Slann, Haute Magie (23)
- `Lustria 52 l.37-123` **[créature·modifie]** Slann (5 générations : 5e M4 WS45 BS35 S35 T55 I20 Ag15 Dex30 Int85 WP85 Fel30 W42 … 1re ethéré M– W58) — Spellcaster, Weapon (Claws) +5, talents High Magic/Luck 2-6/Tower of Memories… — [vf:bestiaire-non-officiel] variante:`creatures#slann` (BNO p.14 : M4 WS30 BS30 S35 T50 I25 Ag15 Dex20 Int95 WP65 Fel35 B38 ; génération unique, `lanceur-de-sorts-slann`) + `traits#lanceur-de-sorts-slann` ; 5 profils par génération absents
- `Lustria 52 l.21-31` **[règle-mécanique·neuf]** Sorts connus par génération (Petty + Arcane tous ; 8-20/16-32/20-40/25-50/30+ sorts Colour ; 2/4/8/10/10+ High Magic) — [donnee-vo] absent
- `Lustria 52 l.127` **[règle-mécanique·neuf]** Auger and Scryer (Psychometry compétence de base, Augury) — [donnee-vo] absent
- `Lustria 52 l.129-142` **[règle-mécanique·neuf]** Contemplation (Difficult -10 Perception, table SL : Alive/Detached/Thought Fog/Lost, re-test Challenging/Easy) — [donnee-vo] absent
- `Lustria 52 l.144` Knack for Total Power ; `l.146` Master of Magical Mishaps ; `l.148` Emergency Teleportation (≤10 Blessures) ; `l.152-156` Relic Priest (esprit WP BE yd, 2 sorts/tour, Prone) ; `l.158-163` Telepathy (Slann, Challenging Int, Share Intelligence/Cast a Spell) ; `l.165-167` Palanquin (Fly 16, Ward 8+, couvert) — **[traits spéciaux·neuf]** ×6 — [donnee-vo] absent
- `Lustria 52 l.169-173` **[compétence·neuf]** Channelling (Quaysh) — spécialisation après High Magic — [donnee-vo] absent (sonde `Quaysh|Qhaysh` : `raw.manifest.json` seul ; `skills.json` aucune)
- `Lustria 53 l.15-19` **[talent·neuf]** Blessed by Isha (Max 1, Elfes) — [donnee-vo] absent (sonde `Isha` : gods/domains seulement ; `Béni d.Isha` : rien)
- `Lustria 53 l.33-39` **[talent·neuf]** High Magic (Max Int BE ; sans accès au Vent pour 8 domaines ; +1 sort High Magic par prise) — [donnee-vo] absent
- `Lustria 53 l.27-31` **[règle-mécanique·neuf]** Règles de lancement High Magic (options de surincantation, Slann sans parole) — [donnee-vo] absent
- `Lustria 53 l.45-132` **[sort·neuf]** High Magic généraux ×5 : Apotheosis (CN 4), Arcane Unforging (CN 9), Drain Magic (CN 6), Uproot the Mountains (CN 8), Walk Between Worlds (CN 7) — [donnee-vo] absent (sonde `Apoth|Unforging|Drain Magic|Uproot|Between Worlds` : `spells#apotheose-verdoyante` homonyme partiel (WoM Ghyran), `spells#drain` homonyme petty LDB)
- `Lustria 53 l.138-179` **[sort·neuf]** Slann High Magic ×3 : Earth Line (CN 10), Ruination of Cities (CN 12), Mental Blast (CN 7 ; Deliverance of Itza +6 SL ; Great Leveller +9 SL) — [donnee-vo] absent
- `Lustria 53 l.219-230` **[table·neuf]** Geomantic Nexus Properties 1d10 (10 propriétés) — [donnee-vo] absent ; contexte `arcane-phenomena#nexus-toile-geomantique` (vents-de-la-magie p.197) présent (bonus +2 SL Channelling), table Lustria à y accrocher
- `Lustria 53 l.181-211` Slann Meditations (règles ouvertes, Opposed WP) : narratif lâche.

### 54-55 - Hommes-lézards (rules) (5)
- `Lustria 54 l.29` **[règle-mécanique·neuf]** Hommes-lézards : Animal Care/Training/Charm Animal et Animal Affinity limités aux animaux à sang froid — [donnee-vo]
- `Lustria 54 l.81-93` **[compétence·neuf]** Langues : Saurian (Skinkian, Crude Saurian), Old Slann (Magick) — [donnee-vo] absent
- `Lustria 55 l.35-44` **[règle-mécanique·neuf]** Blessures hommes-lézards (50-100 dents x2 pertes, 3 doigts+pouce, queue touchée 50 % si coup arrière) + table Critique Queue (01-40 Tail Cut / 41-60 / 61-80 Broken -20 Ag / 81-00 Struck Off -20 Ag perm.) — [donnee-vo] absent (`criticals.json` : 168 entrées, aucune queue)
- `Lustria 55 l.48-57` **[table·neuf]** Tempéraments par marque (8 dieux x Skink/Saurus) — [donnee-vo] absent
- `Lustria 69 l.63-74` (voir ch.69) cold/warm-blooded.

### 56 - Skinks (4)
- `Lustria 56 l.25-33` **[créature·modifie]** Skink — M6 WS20 BS35 S30 T25 I40 Ag40 Dex30 Int30 WP25 Fel25 W6, Amphibious, Arboreal, Armour 2 (4), Cold-blooded, Night Vision, Size (Small), Weapon +7 ; optionnels Champion, Stealthy, Swamp-strider ; Melee (Basic) 30, Ranged (Throwing) 45 — [vf:bestiaire-non-officiel] variante:`creatures#skinks` (BNO p.13 : WS25 BS35 S30 T25 I45 Ag55 Dex45 Int30 WP55(force-mentale) Fel30 B9, Armure 1, Nerveux ; `a-distance 4 Sarbacane`, `lanceur-de-sorts cieux`)
- `Lustria 56 l.111-120` **[règle-mécanique·neuf]** Gabarits de caste Skink (Prêtre, Fonctionnaire, Industriel, Martial, Artisan, Élevage : modificateurs + traits/compétences/talents) — [donnee-vo] absent
- `Lustria 56 l.95` **[règle-mécanique·neuf]** Magie Skink (Ghur/Azyr/Ghyran, un seul Vent, vêtements simplifiés) — [donnee-vo] absent
- (`traits` Swamp-strider = `traits#limicole` ; Arboreal=`arboricole` ; Amphibious=`amphibie` ; Cold-blooded=`a-sang-froid` : présents, `Lustria 56 l.29`.)

### 57-61, 63-64 - PNJ/créatures hommes-lézards et Coatl (9)
- `Lustria 57 l.55-71` **[PNJ·neuf]** Anomoq, Skink Priest of Sotek — M6 WS45 BS35 S39 T30 I55 Ag58 Dex35 Int50 WP69 Fel48 W12, Armour 2 (5), Bite +5, Hatred (Skaven), Spellcaster (Beasts), Venom (Challenging), Weapon +10 ; sorts Arcane Blast/Drop/Entangle/Fearsome/Ward + Lore of Beasts Hunter's Hide, Quick Passage, The Amber Spear, Vengeful Hood — [donnee-vo] absent (sonde `Anomoq`) ; sorts : `spells#peau-de-chasseur`, `la-lance-d-ambre`, `capuche-vengeresse` présents (LDB/WoM), Quick Passage non retrouvé
- `Lustria 57 l.47-51` **[créature·neuf]** Anomoq's Serpents (Serpent + Swarm + Venom Challenging) — règle sur profil LDB — [donnee-vo]
- `Lustria 58 l.17-27` **[créature·modifie]** Chameleon Skink — M6 WS20 BS45 S30 T25 I40 Ag45 Dex30 Int30 WP25 Fel20 W6, Acute Sense (Sight), Armour 2 (4), Blowpipe +1 (20), Chameleon, Stealthy ; optionnels Champion, Clever, Swamp-strider, Tracker, Wallcrawler — [vf:bestiaire-non-officiel] variante:`creatures#cameleons` (BNO p.14 : WS25 BS45 I55 Ag50 Dex45, Armure 1, `venin complexe`, Sarbacane 4)
- `Lustria 59 l.21-31` **[créature·modifie]** Saurus — M4 WS35 BS5 S45 T45 I15 Ag20 Dex18 Int25 WP65 Fel20 W18, Armour 3 (7), Bite +4, Tail Attack +7, Weapon +8 ; optionnels Belligerent, Swamp-strider — [vf:bestiaire-non-officiel] variante:`creatures#saurus` (BNO p.13 : M4 WS35 BS25 S40 T40 I25 Ag30 Dex25 B16, Armure 2, massue +7)
- `Lustria 59 l.94-104` **[créature·neuf]** Saurus Temple Guard — WS45 I25, Armour 4 (8), talents Combat Aware/Combat Master/Drilled/Shieldsman ; six rôles (Stone Warden…) — [donnee-vo] absent (sonde `Garde du temple|Temple Guard`)
- `Lustria 60 l.35-47` **[PNJ·neuf]** Crotaz'l, Scar Veteran — M4 WS65 BS5 S60 T57 I36 Ag38 Dex25 Int43 WP81 W24, Armour 4 (9), Belligerent, Bite +6, Die Hard, Weapon +10 ; Twin Obsinite Spiked Mauls — [donnee-vo] absent
- `Lustria 61 l.35-45` **[créature·modifie]** Kroxigor — M6 WS30 BS5 S45 T45 I15 Ag20 Dex20 Int20 WP30 Fel15 W30, Amphibious, Armour 4 (8), Bite +5, Grim 1, Size (Large), Stupid, Tail Attack +7, Weapon +10 ; optionnels Arboreal, Bestial, Distracting, Hungry, Painless, Swamp-strider — [vf:bestiaire-non-officiel] variante:`creatures#kroxigor` (BNO p.13 : M6 WS40 S55 T45 B40, Armure 4, Taille grande)
- `Lustria 63 l.51-59` **[créature·modifie]** Coatl — M2 WS51 S35 T55 I35 Ag20 Int75 WP85 Fel20 W42, Armour 4 (9), Bite +10, Flight 90, Grim 1, Magical, Size (Large), Spellcaster (Heavens, Life, Light), Telepathy, Territorial, Terror 1, Ward 8+ — [vf:bestiaire-non-officiel] variante:`creatures#coatl` (BNO p.12 : M2 WS55 S35 T55 I60 Ag50 Int55 B34, Vol 100, venin, lanceur feu)
- `Lustria 64 l.47-67` **[PNJ·neuf]** Tlat'l the Enigma, Coatl Protector — M2 WS52 … Int86 WP95 W44, Armour 5 (10), Grim 2, Spellcaster (Death, Heavens, Life, Light) ; sorts Amaranth, Ashes and Dust, Crystal Maze, Speed of Lykos, Cerulean Shield, Enemy Foreseen, Storm of Shemtek, T'Essla's Arc, Forest of Thorns, Geyser, Lifebloom, Regenerate, Vital Growth, Banishment, Blinding Light, Net of Amyntok — [donnee-vo] absent pour le PNJ ; sorts présents en majorité (`spells#amarante`, `le-labyrinthe-de-cristal`, `vitesse-de-lykos`, `bouclier-ceruleen`, `arc-de-t-essla`, `foret-d-epines`, `geyser`, `croissance-vitale`, `bannissement`, `filet-d-amyntok`, `lumiere-aveuglante`) — Ashes and Dust, Enemy Foreseen, Storm of Shemtek, Lifebloom non reconfirmés
- `Lustria 63 l.49` **[objet magique·neuf]** Cloak of Feathers — Flight 45, Magic Resistance 2 — [donnee-vo] absent (sonde `Cloak of Feathers|Cape de plumes` : rien)
- `Lustria 64 l.41-45` **[objet·neuf]** Tlat'l Feather — usage unique : retire 1 Corruption ou donne 1 Fortune ; +1 SL Fel avec Skinks proches — [donnee-vo] absent

### 62 - Compétences, talents, traits (11)
- `Lustria 62 l.5-7` **[trait·neuf]** Telepathy — Test Average (+20) Cool pour résister — [donnee-vo] absent (`traits.json` : aucun ; `spells#telepathie` = sort WoM, homonyme)
- `Lustria 62 l.9-11` **[trait·neuf]** Chameleon — Perception -4 SL (-2 si mobile), tir -2 SL — [donnee-vo] absent (`creatures#cameleons` est la créature, pas le trait)
- `Lustria 62 l.13-31` **[règle-mécanique·neuf]** Marks of the Old Ones — 9 marques (Chotec, Huanchi*, Itzl*, Quetzl, Sotek, Tepok*, Tlazcotl, Tzunki, Mark of the Old Ones*) : modifs de profil, traits (Dark Vision, Stealthy, Hardy, Hatred Skaven, Immunity Poison, Magic Resistance 1, Amphibious, Leader), talents (Combat Reflexes, Shadow, Animal Affinity, Implacable, Berserk Charge, Sixth Sense, Fearless, Acute Sense, Luck) — [donnee-vo] absent
- Traits cités dans le ch.62/69/profils déjà au catalogue : Cold-blooded=`traits#a-sang-froid`, Amphibious=`amphibie`, Arboreal=`arboricole`, Swamp-strider=`limicole`, Wallcrawler=`grimpant`, Stealthy=`furtif`, Tracker=`pisteur`, Constrictor=`constricteur`, Infected=`infecte`, Ward=`protection`, Night Vision=`vision-nocturne` : `present` (valeurs non rouvertes). Dark Vision, Skittish(=`nerveux`), Bounce(=`bond`) : correspondances non reconfirmées. Hunger/Grim/Venomous/Hungry : voir ch.69/77.

### 66-67 - Rituel et croyance ; Skinks joueurs (≈45)
- `Lustria 66 l.49,59` **[matériau·neuf]** Starmetal, obsinite (verre volcanique) — [donnee-vo] absent (sonde `starmetal|métal stellaire`, `obsinite` : seules entrées trappings ch.85 ; `materials.json` : aucun)
- `Lustria 67 l.15-53` **[espèce/règle·neuf]** Skink / Chameleon Skink personnage joueur — caractéristiques 2d10+… (WS 10, BS 25/35, S 20, T 15, I 30, Ag 30/35, Dex 20, Int 20, WP 15, Fel 15/10), Fate 1/0, Résilience 0, 2 points extra, M6 ; 2 compétences à 5 Avances, 2 à 3 ; 2 talents au choix ; traits Amphibious/Arboreal/Armour 1/Cold-blooded/Night Vision/Size Small (+Acute Sense, Chameleon, Stealthy) — [donnee-vo] absent (`species.json` : 27 espèces, aucun hommes-lézards ; `especesCrb.json` idem)
- `Lustria 67 l.59-83` **[table aléatoire/carrières·neuf]** Skink Careers d100 (21 carrières ; Chameleon : Noble 01 / Scout 02-100) — Physician, Scholar, Wizard, Artisan, Merchant, Townsman, Envoy, Noble, Servant, Herbalist, Hunter, Miner, Mystic, Scout, Villager, Entertainer, Messenger, Boatman, Huffer, Outlaw, Soldier — [donnee-vo] absent (`carrieres-aleatoires.json` : pas de Skink) ; carrières existantes à réutiliser (`careers` LDB)
- `Lustria 67 l.57` **[règle-mécanique·neuf]** Skinks sans changement de carrière — [donnee-vo]
- `Lustria 67 l.85-87` **[règle-mécanique·neuf]** « Are You Marked? » (Skink non-Chameleon ; coût : 2 points Fate/Resilience) — [donnee-vo]
- `Lustria 67 l.91` **[règle-mécanique·neuf]** Instinct de défense : Melee (Basic) + Ranged (Blowpipe/Bow/Throwing) ajoutés au Tier 1 — [donnee-vo]
- `Lustria 67 l.107-119` **[règle-mécanique·neuf]** Substitutions de compétences ×9 (Animal Care…, Consume Alcohol mezcal -2 SL, Language, Lore, Melee, Ranged, Ride (Cold One, Itzl), Secret Signs, Trade) — [donnee-vo]
- `Lustria 67 l.93-99` **[règle-mécanique·neuf]** Corruption/mutation comme Humains, Stinking Drunk Table humaine, maladies froides seulement ; Statut ; Trappings — [donnee-vo]
- `Lustria 67 l.123-127` **[règle-mécanique·neuf]** Écailles Armour 1 tous lieux sans Enc, sacrifiable pour un Critique (6 mois de repousse), immunité corrosion, comptent comme cuir ; armure acier/mailles = Enc x2 (au lieu de /2) — [donnee-vo]
- `Lustria 67 l.127` **[armure·neuf]** Lustrian Armour — équivalent cuir, +1 Enc par pièce, cuivre/os/corde — [donnee-vo] absent (pas de prix/valeurs dans le Source ; sonde `Lustrian Armour|armure lustrienne` : rien)
- `Lustria 67 l.133` **[règle-mécanique·neuf]** Armes non maîtrisées par les Skinks (escrime, parade, cavalerie, fléau, deux-mains, hast sauf lance, arbalète, poudre, ingénierie) — [donnee-vo]
- `Lustria 67 l.139` **[règle-mécanique·neuf]** Blowpipe : nouveau groupe d'armes à distance ; sans Ranged (Blowpipe) = BS + Dangerous ; fléchettes = poison — [donnee-vo] absent (`weaponGroups.json` : aucun groupe Sarbacane ; `creatures.json:75398,75459` `a-distance arg:Sarbacane` seulement)
- `Lustria 67 l.145` **[arme·neuf]** Obsinite Club — 1 GC, Enc 1, Scarce, Short, +SB+3, Penetrating — [donnee-vo] absent (sonde `Obsinite Club|Massue d.obsinite` ; `trappings#massue` = massue LDB/AA, homonyme)
- `Lustria 67 l.146` **[arme·neuf]** Obsinite Spiked Maul — 2 GC, Enc 2, Scarce, Average, +SB+4, Penetrating, Pummel — [donnee-vo] absent
- `Lustria 67 l.152` **[arme·neuf]** Blowpipe — 3 GC, Enc 1, Exotic, Portée 20, +0, Reload 1 — [donnee-vo] absent
- `Lustria 67 l.158` **[munition·neuf]** Blowpipe Dart (12) — 10/-, Enc 0, Exotic, +1 — [donnee-vo] absent (`trappings#flechette` = fléchette de jeu LDB p.295, homonyme)

### 69 - Créatures exotiques et maladies (règles) (6)
- `Lustria 69 l.9` **[trait·neuf]** Flammable — Ablaze -20, Blessures x2 — [vf:bestiaire-non-officiel] variante:`traits#inflammable` (BNO p.6, valeurs non rouvertes ; trait existant, emplacement Lustria à ajouter/comparer)
- `Lustria 69 l.13-15` **[trait·neuf]** Grim (n) — Avantage minimal n au début du tour (sauf Entangled/Surprised/Unconscious), pool adversaire Up in Arms — [donnee-vo] absent (`traits.json` : aucun ; sonde `Grim|Sinistre`)
- `Lustria 69 l.42-61` **[trait·neuf]** Stationary Attacker — Immunity to Psychology, pas de Charge/Flee/Leap/Run/Climb, Engagé si cible à portée, Surprised ; table portée par Size (6 lignes) ; Challenging Perception + Lore pour reconnaître — [donnee-vo] absent
- `Lustria 69 l.63-74` **[règle-mécanique·neuf]** Warm-blooded / Cold-blooded (catégories, exceptions Orcs/Gobelins/Trolls, créatures magiques) — [donnee-vo] absent (`traits#a-sang-froid` est le trait, pas la classification ; `Warm-blooded|sang chaud` : rien)
- `Lustria 69 l.17-40` Liste « Identifying the Lethal Fauna » : index illustré, ignoré.

### 70-77 - Bestiaire lustrien (47 créatures)
Sonde : index (labels FR) + `git grep -i -E "<EN>|<FR>" -- src/data projets` pour chaque nom ; seules correspondances : Culchan/Jaguar/Salamander/Terradon/Saurus/Skink/Kroxigor/Slann/Coatl (BNO « Les bêtes de Lustrie »), Stegadon/Carnosaur (Zoo Impérial), Molosses à sang froid, Troglodytes, Chauve-souris, Grenouilles géantes (BNO).
Flore (70) — [donnee-vo] absent ×4 : `70 l.11-17` Blood Hungry Spore Cloud (T45 W1, Disease Fungal Takeover, Size Tiny, Stationary Attacker ; Test Difficult (-10) Endurance sinon Bleeding) ; `70 l.27-37` Vypervine (WS33 S32 T31 I60 W9, Flammable, Painless, Stationary, Venom Difficult, Weapon +4) ; `70 l.43-55` Grasping Creeper Vine (WS33 S31 T33 W22, Constrictor, Size Large, Entangled Attack) ; `70 l.61-73` Impaling Spikethorn (S40 T30 W10, Weapon +8, Impale, jambes). Sondes `Spore|Vypervine|Creeper|Spikethorn|Épine` : `traits#champignon-t` hors sujet, `creatures.json` mention sans entité.
Invertébrés (71) — [donnee-vo] absent ×8 : `71 l.11-21` Itxi Grub (W1, Magical, Wallcrawler ; Magical Snack +1 SL sorts 3d10 Rounds) ; `71 l.27-39` Brainfluke (Aquatic ; Brain Rot) ; `71 l.45-59` Fireleech (Posterior Flame, Ablaze 1d10 Rounds ; Use as Ammunition : Animal Care Very Easy/Hard, 6 par pochette, 24 h) ; `71 l.65-75` Bloodmaggot ; `71 l.81-91` Pallid Blindwyrm (Infected (Blindwyrm Fits), Stationary Attacker, W5) ; `71 l.97-107` Carrion Ant (Venom Average) ; `71 l.113-125` Bloodwasp (Flight 40, Venom Hard ; Excruciating Sting Difficult Cool/Stunned) ; `71 l.131-139` Huntipede (Armour 1 (4), Venom Difficult, W7). Sondes `Fireleech|Blindwyrm|Bloodwasp|Huntipede` + FR `sangsue|ver|guêpe|fourmi` : seules `creatures#sangsue-geante`/`sangsue-des-arbres`/`sangsue-cameleon` (homonymes lointains, non comparés).
Amphibiens/reptiles (72) — [donnee-vo] absent ×9 : `72 l.15-25` Blot Toad (Odour Attack, Nausea si sang froid, Challenging Endurance) ; `72 l.31-39` Lustrian Treefrog (Venom Very Hard ; poison de sarbacane) ; `72 l.45-55` Piranha Lizard ; `72 l.61-71` Scalemane Reptilion (Venom Hard = 2 Poisoned) ; `72 l.77-85` Hyenadon ; `72 l.91-101` Tiguana (Tongue Attack +3 (5)) ; `72 l.109-119` Amaxon Swamp Python (W84, Size Enormous, Fear 2, Grim 2, Bite +10) ; `72 l.125-137` Blue-ringed Asp (Bleeding + Poisoned) ; `72 l.143-153` Borer Snake (Damaging + Impale). Candidat non reconfirmé : `creatures#grenouilles-geantes` (BNO p.12) vs Blot Toad (nom EN différent, profil différent) → absent faute de concordance.
Mammifères/oiseaux (73) : `73 l.11-21` Culchan — M8 WS45 S55 T45 I45 Ag52 W32, Bite +9, Claws +8, Fear 1, Grim 1, Stride, Size Large — [vf:bestiaire-non-officiel] variante:`creatures#culchans` (BNO p.12 : M6 WS40 S45 T40 B18, moyenne, `stupide`) ; `73 l.27-37` Blood Bat (Disease Cataleptic Ague, Flight 80) absent (candidat `chauves-souris-ordinaire` BNO p.19, non comparé) ; `73 l.43-53` Giant Bat — [vf:BNO] variante:`creatures#chauve-souris-geantes` (BNO p.19 : M1 WS45 S25 T25 B7, vol 20) ; `73 l.59-69` Jaguar — M8 WS55 S43 T35 I50 Ag60 W26, Armour 1 (4), Grim 1, Stride, Stealthy, Bite +6, Claws +6 — [vf:BNO] variante:`creatures#jaguars` (BNO p.13 : M6 WS45 S40 T30 B14, Armure 0).
Grands monstres (74-77) :
- `Lustria 74 l.19-29` Cold One — M7 WS42 S42 T45 I25 Ag30 W30, Armour 2 (6), Stride, Bite +8, Claws +8 ; Trained (Broken, Guard, Mount, War) — [vf:BNO] variante:`creatures#molosses-a-sang-froid` (BNO p.12 : M4 WS45 S35 T40 B17, Armure 2, Constricteur, Stupide ; correspondance de nom à confirmer, non confirmée)
- `Lustria 74 l.9-17` **[règle-mécanique·neuf]** Cold One Mounts — Trained(Mount) → Stupid ; refus d'un cavalier à sang chaud sauf enduit de bave (poison : Challenging Endurance sinon perte odorat/goût/toucher) — [donnee-vo] absent
- `Lustria 74 l.37-47` Horned One — M8 WS42 S42 T45 W30, Armour 2 (6), Grim 1, Territorial, Horns +9 — [donnee-vo] absent (sonde `Horned One|Cornu`)
- `Lustria 74 l.53-65` Razordon — M6 WS40 BS45 S41 T43 W30, Ranged +8 (30), Spines +6 ; Shooting Spine Attack (régénération 1 jour) — [donnee-vo] absent
- `Lustria 74 l.73-83` Salamander — M6 WS43 BS48 S44 T46 W30, Breath +12 (Fire), Armour 2 (6), Grim 1 — [vf:BNO] variante:`creatures#salamandres` (BNO p.13 : M6 WS35 BS35 S55 T45 B30, souffle 10 feu, Armure 3)
- `Lustria 75 l.15-25` Ripperdactyl — M2 WS45 S38 T36 I33 Ag44 W24, Flight 100, Fear 1, Hatred (Blot Toads), Acute Sense (Vision) — [donnee-vo] absent (sonde `Ripperdactyl` : faux positifs)
- `Lustria 75 l.31-41` Terradon — M2 WS45 S42 T38 I36 Ag42 W26, Flight 100, Fear 1, Bite +5, Claws +6 — [vf:BNO] variante:`creatures#terradons` (BNO p.14 : M4 WS35 S40 T35 B30, vol 120, Armure 2)
- `Lustria 76 l.19-29` Stegadon — M6 WS35 S56 T65 W80, Armour 6 (12), Grim 2, Immunity to Psychology, Size Enormous, Bite +9, Horns +9, Tail +11, Trampling Feet +10 ; Unstoppable Charge (+3 Advantage en Charge) — [vf:zoo-imperial] variante:`creatures#stegadon` (Zoo p.79 : M6 WS55 S63 T82 B112, Armure 6, cornes 12, morsure 10)
- `Lustria 76 l.35-45` Arcanadon — M6 WS25 S55 T65 W88, Armour 4 (10), Grim 2, Horns +8 — [donnee-vo] absent
- `Lustria 76 l.47-84` **[artillerie·neuf]** Lizardman Artillery ×5 : Giant Blowpipe (Enc 6, 40, +0, Reload 1), Giant Bow (15, 100, +10, Accurate/Crewed 2/Reload 2), Engine of the Gods' Burning Alignment (75, 60, +8*, Blast 5/Crewed 3/Magical/Salvo 1d10), Engine of the Gods' Power of the Ancients (40, 150, +15*, Crewed 3/Imprecise/Magical/Reload 3), Solar Engine's Beam of Chotec (75, 60, +1d10*, Crewed 3/Magical/Repeater 5) ; * 1+SL Ablaze — [donnee-vo] absent (`siege-engines.json` : aux-armes/ADE2, aucune lézarde ; `Giant Bow|Arc géant` : rien)
- `Lustria 76 l.61-71` Bastiladon — M4 WS31 S45 T55 W80, Armour 8 (13), Grim 2 — [donnee-vo] absent (sonde `Bastilad` : 0)
- `Lustria 76 l.91-101` Pliodon — M5 WS48 S58 T68 W88, Armour 4 (10), Grim 2 ; Ramming Attack (Collision Rating 14) — [donnee-vo] absent
- `Lustria 77 l.15-27` Troglodon — M7 WS62 BS15 S72 T54 W88, Armour 4 (9), Fear 1, Grim 2, Venomous (Hard) ; Toxic Bile (15 yd, Ablaze) — [donnee-vo] absent ; candidat `creatures#troglodytes` (BNO p.? : M5 WS45 S45 T45 B36, Armure 3) = nom proche, entité probablement différente (non confirmée)
- `Lustria 77 l.31-45` Carnosaur — M7 WS65 S75 T55 I20 Ag20 Int25 WP55 W88, Armour 4 (9), Belligerent, Bestial, Grim 2, Stride, Bite +13, Tail +11, Claws +11 ; Blood Frenzy — [vf:zoo-imperial] present:`creatures#carnosaure` (Zoo p.78 : mêmes caractéristiques et traits ; Claws +11 et Grim 2 (Zoo : `redoutable 2`) à vérifier ; emplacement Lustria à ajouter) — recoupe non vérifié champ à champ
- `Lustria 77 l.57-69` Dread Saurian — M7 WS45 S85 T75 W200, Armour 5 (12), Fear 2, Grim 3, Hunger, Size Monstrous, Bite +14 ; Fearsome Roar — [donnee-vo] absent (sonde `Dread Saurian|Saurien` : un `Saurien` hors sujet dans creatures.json)

### 78 - Orques sauvages (7)
- `Lustria 78 l.21-31` **[créature·neuf]** Savage Orc — M4 WS35 BS30 S35 T45 I20 Ag25 Dex20 Int25 WP35 Fel20 W14, Animosity (Greenskins), Armour 1 (5), Belligerent, Die Hard, Frenzy, Infected, Ward 10 ; Weapon (Stone Axe) +7 ; optionnels Painless, Ranged +6 (50) — [donnee-vo] absent (sonde `Orque sauvage|Savage Orc` : `creatures#orque` LDB homonyme partiel)
- `Lustria 78 l.33-47` **[PNJ-type·neuf]** Savage Orc Chief — WS60 S50 T60 W23, Armour 1 (7) — [donnee-vo] absent
- `Lustria 78 l.49-63` **[PNJ-type·neuf]** Savage Orc Shaman — T50 W18, Spellcaster (Petty, WAAAGH!) — [donnee-vo] absent
- `Lustria 78 l.65-67` **[règle-mécanique·neuf]** Savage Orcs' Ward (perdu sans ornements ou foi) — [donnee-vo] absent
- `Lustria 78 l.69-77` **[sort·neuf]** Bash 'Em Lads! (CN 6, Avantage aux Orcs/Gobelins) — absent
- `Lustria 78 l.79-89` **[sort·neuf]** 'Eadbutt! (CN 6, projectile magique, tête, +1 / +6) — absent
- `Lustria 78 l.90-93` **[sort·neuf]** sort « poings de fer » (titre absent du Source : l.89-91 saute de 'Eadbutt à « Duration: Willpower Bonus Rounds » ; défaut d'extraction) — absent ; `78 l.95-105` Mork Save Us! (CN 8, Ward 10 à des alliés Orcs/Gobelins, plancher Ward 7+) — absent

### 78-79 - Rencontres, maladies (≈17)
- `Lustria 78 l.139-184` **[table aléatoire·neuf]** Wandering Creature Encounters d100 (5 habitats × ~45 lignes ; 2e jet « A Monster! ») — [systeme:#5358] absent ; table des créatures du Bestiaire ci-dessus (références par nom)
- `Lustria 79 l.9-19` **[maladie·neuf]** Bilious Ague — Contraction Easy (+40) Endurance ; 2d10 min ; Nausea 1d10 j puis Fever 2d10 h puis Malaise 2d10 j — [donnee-vo] absent (`maladies.json` : LDB seulement ; sonde `Bilious|Bilieuse|Ague`)
- `Lustria 79 l.21-31` Bleeding Eyerot (Lingering Challenging, Organ Failure (Eyes)) ; `79 l.33-41` Blindwyrm Fits (Flux, Nausea, Parasitization) ; `79 l.43-49` Blackwater Fever (Fever, Malaise, Pox) ; `79 l.51-61` Brain Rot (Convulsions, Disorientation, Organ Failure (Eyes+Nose), Parasitization) ; `79 l.63-73` Cataleptic Ague (Blight, Convulsions, Fever) ; `79 l.75-83` Choking Lungblight (Average (+20) Endurance par jour, Coughs and Sneezes, Fever, Lingering, Malaise) ; `79 l.85-95` Fungal Takeover (Disorientation, Gangrene, Malaise, Paratization, Wounded) ; `79 l.97-105` Necrotic Foot Rot (Challenging Outdoor Survival/semaine ; Buboes, Gangrene, Malaise, Wounded) ; `79 l.107-128` Thought Fog (table 1d10 de Tests Endurance/Cool ; Disorientation ; Test hebdo) ; `79 l.130-138` Yellow-Skull Fever (cold-blooded only ; Convulsions, Fever, Lingering) — **[maladie·neuf]** ×9 — [donnee-vo] tous absents (sonde `maladies.json`, `symptoms.json`, `Lungblight|Eyerot|Thought Fog|Foot Rot|Skull Fever`)
- `Lustria 79 l.140-168` **[symptôme·neuf]** Disorientation (-1 SL Ag/Dex/Int), Organ Failure (table 4 organes -3 SL ; unguent 1 shilling/10 doses, 1d10 h), Parasitization (traitement par Poisoned x TB Rounds + Endurance du parasite) — [donnee-vo] absent (`symptoms.json` : LDB seulement ; fièvre, nausée, malaise, gangrène, bubons, convulsions, persistant, toux présents `symptoms#…` — réutilisés)

### 80-81 - Campagne en Lustrie, cadres de groupe (4)
- `Lustria 81 l.11-27` **[règle-mécanique·neuf]** Party Framework Colonial Settlement (ambitions court/long terme ×6) ; `81 l.29-45` Voyage of Discovery ; `81 l.47-63` Shipwrecked ; `81 l.65-81` Call of the Old Ones (Slann télépathie) — [systeme:#5358] absent (sonde `Cadre de groupe|Naufrag|Voyage d.exploration|Appel des Anciens` : rien de lié)

### 82 - Habitats (≈19)
- `Lustria 82 l.5-35` **[règle-mécanique·neuf]** Habitats : jungle (feux difficiles, hydratation) ; « A Bit of a Beast » (SL Ghur x2 en jungle, Critique Channelling = Major Miscast) ; « Ghyran up the Amaxon » (SL Ghyran x2 rivières/marais) — [systeme:#5358] absent (sonde `Ghur.*doubl|SL.*doubl` ; `vents-tourbillonnants` ≠)
- `Lustria 82 l.43-110` **[table aléatoire·variante]** Lustrian Classes and Careers (d100 × 6 colonnes : Humain Vieux Monde, Norse, Nain, Halfling, Haut Elfe, Elfe sylvestre ; 50+ carrières) — [systeme:#5358] variante:`carrieres-aleatoires` (tables LDB par espèce, aucune variante Lustrie ; note : table remplaçant celle de WFRP pp.30-31 ; doctrine variante gatée)
- `Lustria 82 l.124-206` **[carrière·neuf]** Interpreter — Dwarf, Halfling, High Elf, Human, Wood Elf ; remplace Lawyer ; 4 échelons Translator (Brass 4) / Interpreter (Silver 1) / Polyglot (Silver 3) / Polymath (Silver 5), schéma d'avancement, 10 compétences de tier 1 — [systeme:#5358] absent (sonde `Interpr[eè]te|Traducteur|Polyglotte` : `careers.json` ; aucune)
- `Lustria 82 l.208-288` **[carrière·neuf]** Oracle — High Elf, Human, Wood Elf ; remplace Mystic ; Visionary (Brass 2) / Oracle (Brass 5) / Priest of the Old Ones (Silver 2) / Polymath (Silver 5) — [systeme:#5358] absent (`careers#mystique` présent : carrière remplacée)
- `Lustria 82 l.290-368` **[carrière·neuf]** Survivalist — Dwarf, Halfling, High Elf, Human, Wood Elf ; remplace Road Warden ; Subsister (Brass 1) / Survivalist (Brass 4) / Wild Whisperer (Brass 5) / Wilderness Instructor (Silver 3) — [systeme:#5358] absent (`Survivaliste|Subsistant` rien)
- `Lustria 82 l.386-466` **[carrière·neuf]** Trailblazer — mêmes espèces ; remplace Coachman ; Pioneer (Brass 3) / Trailblazer (Silver 1) / Pacesetter (Silver 2) / Expedition Leader (Gold 1) — [systeme:#5358] absent (`careers#cocher` présent : carrière remplacée)
- `Lustria 82 l.202,286,358,452` **[règle-mécanique·neuf]** Remplacements de carrière (Lawyer→Interpreter, Mystic→Oracle, Road Warden→Survivalist, Coachman→Trailblazer) + accès par XP — [systeme:#5358]
- `Lustria 82 l.370-385` **[règle-mécanique·neuf]** Ogres en Lustrie : Bounty Hunter→Trailblazer, Pedlar→Survivalist (+ substituts Sea of Claws) — [systeme:#5358]
- `Lustria 82 l.468-472` **[règle-mécanique·neuf]** « 10 Starting Skills » : carrières à 10 compétences de tier 1, avancer ≥ 8 — [systeme:#5358] absent
- Talents/compétences de ces 4 carrières (Linguistics, Lip Reading, Stone Soup, Trapper, Roughrider, Divining Rod, Mask of the Old Ones, Phrase Book, Antitoxin Kit…) : non sondés individuellement (non couvert).

### 83 - Expéditions en jungle (≈33)
- `Lustria 83 l.7-17` **[règle-mécanique·neuf]** Travel Stages (modifs +/-1 : Mouvement ≤3 / ≥6, rames sans voile, Difficult (-10) Navigation/Lore Lustria +20 carte) — [systeme:#5358] absent (`ennemi-dans-l-ombre-compagnon` activités de voyage présentes : `etablir-cartes`, `monter-camp`, `pratiquer-competence` ; règles de Stages absentes)
- `Lustria 83 l.19-60` **[table aléatoire·neuf]** Lustrian Weather 1d10 (6 météos, Wet/Dry) : Stifling Humidity, All is Well, Lingering Vapours, Rain Showers, Torrential Downpour, Tropical Storm — [systeme:#5358] absent (`sea-weather`/`weather` : météo marine ≠)
- `Lustria 83 l.62-96` **[activité·neuf]** Travel Endeavours ×8 : Find Shelter, Forage for Food, Keep Watch, Map the Route, Make Camp, Practise a Skill, Repair a Boat (+ règle Fatigued/échec) — [systeme:#5358] variante partielle de `activities#etablir-cartes` / `pratiquer-competence` / `monter-camp` (EdO-C pp.34-35, valeurs Difficult (-10) à comparer) ; les 5 autres absentes
- `Lustria 83 l.98-100` **[règle-mécanique·neuf]** Exceptional Circumstances (autres Endeavours WFRP possibles) — [systeme:#5358]
- `Lustria 83 l.110-127` **[table aléatoire·neuf]** Jungle Encounters d100 ×14 : Thunder Lizard Migration, Lizardman Traps, Stalking Predators, Flash Floods, Malodorous Malady, Spoiled Food, Sucking Earth, Magical Curse, Shifting Trails, Spore Cloud, Swarm of Bugs, Volcanic Eruption, Bad Omens, Wards of Disorientation — [systeme:#5358] absent
- `Lustria 83 l.129-146` **[table aléatoire·neuf]** River Encounters 1d10 ×8 (Broken Rigging, Splintered Rudder, Snapping Jaws, Treacherous Shallows, River Rapids, Swinging Boom, Obstructive Debris, Headwind) — [systeme:#5358] absent (`river-perils.json`/`river-criticals.json` existent : à comparer ; non ouverts)
- `Lustria 83 l.148-158` **[véhicule·modifie]** Boats on Lustrian Rivers ×7 : Rowboat (6 GC, M3, 10 ft, T35 W10, Enc 60, +2 SL Row), Skiff (45, 3, 15, 40/20, 120), Knarr (60, 4/3, 15, 40/30, 150), Barge (225, 3, 20, 45/60, 300), Longship (250, 4/6, 25, 50/60, 100, équipage 32), Large Barge (445, 3, 30, 45/90, 500), Patrol Boat (655, 4, 25, 60+1 PA/120, 80, équipage 15) — [vf:mer-des-griffes] variante:`vehicles#esquif` (45 GC, End 40, B 20 : identique), `knarr` (60, End 40, B 30, capacité 150 : identique), `langskip` (=Longship 250, End 50, B 60, capacité 100, équipage 32 : identique), `grande-barge` (445, End 45, B 90 : identique), `bateau-de-patrouille` (655, End 60, B 120 : identique), `barque-fluviale` (=Rowboat, LDB p.306 : End 35, B 10 : identique) et `barge-fluviale` (=Barge, LDB p.306 + `alsoIn` mer-des-griffes « Barge ») ; emplacement `lustria` à ajouter si les valeurs coïncident (comparaison faite sur End/B/prix, pas sur Mouvement ni Notes) — présent probable ×7

### 84-85 - Exploration et pillage des cités-temples (déjà au catalogue)
- `Lustria 84 l.23-32` **[table·neuf]** Type of Temple-City Discovered ×8 — [systeme:#5274] present:`regles#type-de-cite-temple-decouverte` + `sites#*` ×8 (`stakes#site-decouverte`)
- `Lustria 84 l.42-51` **[table·neuf]** Defences and Plunder ×8 — [systeme:#5274] present:`regles#defenses-et-butin-des-cites-temples` + `activities` ×10
- `Lustria 85 l.13-21` **[objet·neuf]** Plunder ×7 (Gold 25 GC/1, Gemstones 36/1, Obsinite 40/4, Stegadon Skull 5/1, Cold One Egg 15/1, Stela Stone 5/2, Sacred Plaque 20/1 ; acheteurs préférés x2…x15) — [systeme:#5274] present:`trappings#or-plat-decoratif`, `gemmes-douze-joyaux`, `obsinite-bloc`, `crane-de-stegadon`, `oeuf-de-sang-froid`, `pierre-de-stele`, `plaque-sacree` (+ `ornements-d-or`, `joyau` dérivés) ; « acheteur préféré » : `raw.manifest.json:183` consigne `bloque` (aucune catégorie d'acheteur côté marchand)
- `Lustria 85 l.27-51` **[règle-mécanique·neuf]** Consequences ×5 (or : 6 Saurus + 6 Skinks Scouts ; obsinite : 6 Chameleon Skinks/Terradon riders/Cold One Knights ; monstres ; tablettes) — [systeme:#5274] present:`regles#consequences-*` ×5
- Ce que le livre dit en plus (`84 l.34-38` exemple 12 Skinks scouts + armée ; `84 l.36-38` Hexoatl intolérant) : non reconfirmé dans les `desc`.

### 86 - Entre expéditions : colonie (≈14)
- `Lustria 86 l.7-14` **[règle-mécanique·neuf]** Building a Colony / Colony Structures — [systeme:#5480] absent (sonde `Colonie|Colony|Timber|Bois d.œuvre|Structure de colonie` : `structures.json` 24 entrées, aucune colonie)
- `Lustria 86 l.19-22` **[table·neuf]** Structures pré-existantes ×4 colonies (Skeggi, Citadel of Dusk, Port Reaver, Swamp Town) — [systeme:#5480] absent
- `Lustria 86 l.24-30` Farmsteads (100 Timber ; Food Supply) ; `l.42-48` Fortifications (80 Timber ; sans Food Supply) ; `l.66-74` Ports (150 Timber) ; `l.76-82` Monuments (150 Timber, Blessings WFRP p.221, Pray Basic, +20 si connu) ; `l.84-90` Venues (150 Timber ; Resolve → tous les Fatigued) ; `l.92-100` Capitols (200 Timber ; Established Reputation ≥3 Ports/Monuments/Venues ; ignore With Great Power… ; inversion des chiffres sur Lustrian Events) — **[structure de colonie·neuf]** ×6 — [systeme:#5480] absents
- `Lustria 86 l.32-40` **[règle-mécanique·neuf]** Imports/Exports (Timber 1 GC ; Food Supply 10 GC ; Established Reputation via patron ; export 1 shilling/Timber, 10 shillings/Farmstead) — [systeme:#5480] absent
- `Lustria 86 l.50-64` **[table·neuf]** Gazetteer of Lustrian Ports ×5 (Skeggi Taille 2 Richesse 3 ; Citadel of Dusk 2/2 ; Port Reaver 2/2 ; Swamp Town 1/1 ; Santa Magritta 2/2 — Produces/Surplus/Demand) — [systeme:#5480] / lieu : `naval-ports#skeggi` (Mer des Griffes p.139) variante (autres champs : Gazetteer Lustria à comparer), 4 autres ports absents ; règle : nouvelle colonie Taille/Richesse 1, ≥5 structures → Taille 2, Established Reputation → Richesse 2

### 87 - Événements lustriens (≈45)
- `Lustria 87 l.13-143` **[table aléatoire·neuf]** Lustrian Events (d100, 42 résultats : Ruination of Cities 01, Natural Disaster 02-06, Monstrous Stampede 07-09, Rot from Within 10-11, Extortion 12-14, Tidal Wave 15-17, Animal Infiltration 18-21, Thoughtless Vandalism 22-24, Blasphemous Sacrilege 25-27, Disease Outbreak 28-31, Old 'Friends' 32-33, Bad Choices 34-36, Troublemakers 37-39, Short Tempers 40-42, Mutineers 43-46, Blockade 47-49, War on Crime 50-51, Can't Run Forever 52-54, Fresh Meat 55-58, The Jungle Advances 59-61, Returned Expedition 62-63, Dubious Trade 64-66, Festivities 67-69, Cloying Mists 70-72, Almost Comfortable 73-75, Rest and Recreation 76-78, New Friends 79-81, Buried Treasure 82-85, Agricultural Diversification 86-88, A Letter from Home 89-91, Follow the Path 92-94, Tribute 95-98, Favour of the Heavens 99-100) — [systeme:#5358, interface #5480 pour les destructions de Colony Structure] absent (`tableau-des-evenements` LDB p.193 présent : table remplacée, pas variante)

### 88 - Nouvelles activités (9)
- `Lustria 88 l.11-19` Deforestation (+10 Timber, double +10 Average Endurance, équipe Average Leadership +20) ; `l.21-27` Attuning With the Ancients (Monument ; inverser un Pray) ; `l.29-35` Boatbuilding (Port ; -2 GC/Timber) ; `l.37-41` Construction (coût en Timber payé d'avance) ; `l.43-52` Entertaining (Venue ; = Income, Statut Silver 3, Entertain/Perform/Play) ; `l.54-60` Patrolling the Border (Fortification ; inverser un jet de Jungle/River Encounter) ; `l.62-68` Rationing (Farmstead ; 3 Stages) ; `l.70-87` Sponsoring an Expedition (Capitol ; 1-20 GC ; 1d100 + GC ; table 4 issues ×0/×1/×2/×10) — **[activité·neuf]** ×8 — [systeme:#5480 ; Boatbuilding/Patrolling/Rationing/Attuning : #5358] absents (`activities.json` : 97 entrées, sonde `Déboise|Rationn|Construction|Divertir|Patrouill|Parrain` : rien)
- `Lustria 88 l.80-87` **[table·neuf]** Expedition Outcome 1d100 ×4 — [systeme:#5480] absent
- `Lustria 88 l.9` **[règle-mécanique·neuf]** Pas de Banking/Investing en Lustrie ; autres Endeavours disponibles — [systeme:#5358]

### 89-92 - Aventures (0)
- Narratifs (Jade Frog, Wrath of the Serpent God, Preternatural Selection) : aucune entité chiffrée (tests ponctuels `90 l.31,33` seulement).

### 04-10, 16-17, 21-25, 28-29, 34, 40-43, 45-47, 49 - lore/lieux
- Aucune entité mécanique hors celles recensées plus haut ; lieux sans données chiffrées (taille, richesse, services) sauf le Gazetteer (`86 l.50-64`) et les effets de lieu cités (`31 l.71-75`, `44 l.31`).

---

### Synthèse (comptage approximatif, 1 ligne = 1 entité sauf mention)
Type × statut × réconciliation (neuf = absent sauf indication) :
| Type | Neuf absent | Neuf/modifié présent | Modifié variante | Homonyme (en plus) |
|---|---|---|---|---|
| créature/PNJ statblocké | 63 | 1 (Carnosaur) | 14 (Skink, Cham. Skink, Saurus, Kroxigor, Coatl, Slann, Salamander, Terradon, Culchan, Jaguar, Giant Bat, Stegadon, Cold One, Troglodon?) | Brine Wife/Syrène |
| trait | 4 (Telepathy, Chameleon, Grim, Stationary Attacker) + Experimental | 0 | 1 (Flammable) | — |
| qualité | 1 (Volley) | 0 | 0 | Salve (AA) |
| objet/arme/armure/munition/artillerie/véhicule | 31 | 7+9 trappings ch.85 déjà présents ; 7 bateaux présents probables | 0 | massue, fléchette |
| objet magique | 11 | 0 | 0 | — |
| sort/miracle | 11 + 5 Slann/orques | NPC spells ≈ 15 présents (VF) | 0 | apotheose-verdoyante, drain |
| talent/compétence | 3 (Blessed by Isha, High Magic, Channelling Quaysh) | 0 | 0 | — |
| carrière | 4 (+ 21 Skink) | `careers#mystique`/`cocher` remplacés | 0 | — |
| maladie/symptôme | 9 maladies + 3 symptômes | 8 symptômes LDB réutilisés | 0 | — |
| dieu (gods.json) | 25 | 0 | 0 | `gods#mathlann` cité |
| règle-mécanique/trait spécial/activité/table | ≈ 70 | 10 (84-85) | 2 (carrières aléatoires, Travel Endeavours) | — |
| structure de colonie | 6 | 0 | 0 | — |
| lieu/port | 2 + 4 ports | 0 | 1 (`naval-ports#skeggi`) | — |
Périmètres : vf:BNO/Zoo ≈ 14 · systeme:#5358 ≈ 45 · systeme:#5480 ≈ 20 · systeme:#5274 = 10 (déjà au catalogue) · donnee-vo ≈ 140.

### Hors périmètre / non couvert
- Lu en entier (corps) : 50, 52, 53, 54, 55, 56, 57 (stats), 58, 59, 61, 62, 63, 64 (stats), 65, 66 (extraits), 67, 69-79, 80, 81, 82 (carrières : en-têtes, trappings, compétences ; prose de saveur survolée), 83-88.
- Lus par statblocks/tableaux/valeurs seulement (lore ignoré, sur consigne) : 04-49 (sauf 11-14, 18-19, 26-27, 30-33, 35-39, 44, 47, 48 ciblés), 51, 60 (statblock), 89-92, 93-94, 00-03.
- NON lu ligne à ligne : prose de 04-10, 16-17, 21-25, 28-29, 34, 40-43, 45-46, 49 ; 09 (frise chronologique) ; 36 (Amulet of Sunfire…) ; 90-92 (aventures) ; 82 (flavour des carrières) ; 56 l.85-91 (accroches).
- Non comparé au catalogue champ par champ : tous les `variante:` ci-dessus sont fondés sur les caractéristiques principales relevées (BNO/Zoo), pas sur la liste de traits ni les `optionals` ; les bateaux (83 l.148-158) sur prix/Endurance/Blessures seulement ; les sorts de PNJ par leur label FR trouvé dans l'index (non vérifié sur CN/portée).
- Non sondé : talents des 4 carrières, compétences (Language (Saurian), Lore (Old Ones)…), `groups.json` (aucun groupe lézard/Lustrie dans l'index : sonde sur labels `lezard|skink|slann|saurus` = vide pour `groups`), `species.json`, `factions`, `lieux-services`, `regles`/`reglesOptionnelles` hors Lustria 84-85 ; `projets/` (grep global `Lustria`/`Lustrie` : seules occurrences sont celles de `src/data`).
- Défauts d'extraction du Source rencontrés : `84 l.23-32` (trou 46-55, ligne « Abandoned City » sans nom à `84 l.49`), `78 l.89-93` (titre de sort manquant), `82 l.45-110` (table des carrières : colonnes cellulaires imparfaites, p.ex. « Calvalryman » `l.103`, Stevedore/Smuggler `l.92-93` plages en recouvrement 65-79 vs 77-79), `87` (Troublemakers + Fresh Meat : `+50 %` sans unité de base). Aucun poison de commentaire dans les fichiers lus du dépôt (aucun commentaire de code n'a été lu : couverture limitée aux JSON).

## Archives of the Empire Vol III (ADE3)

Source : `Source/Archives of the Empire - Volume III/` (98 fichiers). Catalogue : `books.json#archives-de-l-empire-3` (language VO, abbr ADE3).
Colonne périmètre : `vf:` / `systeme:#` / `donnee-vo`.
Sondes générales : index TSV (label normalisé) + `git grep -n -i "<radical>" -- src/data projets` ; docs existants : `docs/raw/4e/entreprises.md`, `docs/raw/4e/crime-organise.md`, `docs/plans/2026-12-01-lieu-unique.md` (L6 Entreprise, #5064) citent déjà ADE3 05-20.
Consulté avant toute conclusion d'absence moteur : `docs/vocabulaire-mecanique.md` / `docs/index-moteur.md` — NON lus (voir « non couvert ») ; les « absent » ci-dessous sont des absences de DONNÉE catalogue, pas d'absence de vocabulaire moteur.

### Réconciliation de l'entrée `creatures.json#blaireau`
- `src/data/creatures.json` (id `blaireau`, ~l.22780-22850) : `source {book:"archives-de-l-empire-3", page:78}`, prix 100 PO, Exotique, Taille Moyenne, `maison` cite « ADE III l.52-58 / l.172 / l.225 ».
- Profil catalogue : M4 CC35 F15 E25 I35 Ag30 FM15 Soc15 B5 ; traits Arme 4, Armure 1, Bestial, Belliqueux, Vision nocturne, Dressé monture, Nerveux, Coriace, Taille Moyenne.
- ADE3 67 l.11-16 (blaireau PNJ) : M4 CC35 F15 E25 I35 Ag30 FM15 Soc15 B5 ; Armour 1 (3), Belligerent, Bestial, Hardy, Night Vision, Size (Little), Skittish, Trained (Broken, Magic), Weapon+4, + Animal Telepathy, Companion Trait (Resilience). Valeurs numériques identiques ; traits : Taille Little → Moyenne (maison déclarée), Companion/Telepathy/Trained(Magic) non repris (traits de familier), Dressé monture ajouté (ADE I 07).
- Taille Moyenne (« Size (Average) », monture de Halfling) : ADE3 68 l.37 ; prix 100 GC animal doué mature, Exotic : ADE3 69 l.13. Statbloc blaireau : ADE3 67 l.11-18.
- Écart de citation : les « l.52-58 », « l.172 », « l.225 » du champ `maison` ne correspondent à aucun numéro de ligne d'un fichier `Source/` (le chapitre 67 fait 97 lignes ; 68 fait 94 ; 69 fait 13) ; numérotation d'une extraction concaténée. `page: 78` : folio fichier 67 = « Pages PDF 76-78 », 68 = « 78-79 », 69 = « 79-80 ».
- Verdict : `variante:creatures#blaireau` (même profil chiffré, Taille et traits transposés pour une monture, valeur maison déclarée) ; le profil de FAMILIER blaireau (Little) lui-même est `absent`.
- Autres hits `archives-de-l-empire-3` : aucun (git grep src projets docs scripts hors creatures.json ; `schemas/source/decoupe*` = test/garde de découpe, non lu).

---

### 05-09 - Entreprises : règles générales, créanciers, expansion, événements (≈14)
- `ADE3 06 l.5-18` **[règle-mécanique·neuf]** Dix gabarits d'Entreprise (Courier Service, Crafting Workshop, Criminal Gang, Holy Temple, Knightly Order, Tavern, Market Parlour, Noble Estate, Performance Troupe, Publishing House) — systeme:#5481 (établissements/organisations) — absent (sonde `git grep -i "entreprise" src/data projets` : seuls l'Activité `revenus` et 1 règle optionnelle `interlude-assister-coute-un-creneau` « Assister une Entreprise coûte un créneau (maison) » apparentés).
- `ADE3 06 l.20-24` **[règle·neuf]** Acquisition : à l'étape Trappings de la création, ou 1 Activité ; une Entreprise max par personnage ; associés possibles ; apport minimum 10 % des Start-Up Costs — systeme:#5481 — absent.
- `ADE3 06 l.26-52` **[règle·neuf]** Format de gabarit (Examples, Suggested Careers, Start-Up Costs, Interest Payments, Creditors, Sources of Income, Trappings, Special Rules, Expansion, Alternate Events, Adventure Hooks, For Sale) — systeme:#5481 — absent.
- `ADE3 07 l.11-15` **[règle·neuf]** Remboursement de dette : 1 Activité, sans limite de temps ; une Entreprise endettée ne peut pas s'Étendre — systeme:#5481 (dette/créancier) — absent (sonde : `groups.json#creanciers` existe = groupe de PNJ, non lié ; `creatures.json` l.17074 arg `creanciers`).
- `ADE3 07 l.17-19` **[règle·neuf]** Intérêts à chaque interlude (après Événements et Activités), ne réduisent pas la dette, ne coûtent pas d'Activité — systeme:#5481 — absent.
- `ADE3 07 l.21-29` **[règle·neuf]** Intérêts manqués : 1re fois Conversation (prochain intérêt ×3 ou Faveur Mineure), 2e Avertissement (saisie/obstruction ou Faveur Majeure), 3e Exemple (prison pour dettes, fuite, mort ; Entreprise saisie ; ou Faveur Significative) — systeme:#5481 — absent (Faveurs LDB 198 non sondées dans ce lot).
- `ADE3 08 l.5-9` **[règle·neuf]** Expansion : 4 niveaux par gabarit, coût d'une Activité, 10 % minimum à l'apport, dette soldée requise — systeme:#5481 / #5064 (niveau) — absent.
- `ADE3 09 l.5-135` **[table aléatoire·neuf]** Table d'Événements d'Entreprise d100 (31 résultats : 01-02 Looming Bankruptcy … 98-100 Offer to Buy-Out ; 55-57/58-60 = Événements alternatifs de gabarit) — substituable à la table d'événements LDB 193 — systeme:#5481 — absent (sonde : `git grep -i "banqueroute\|faillite" src/data`, non lancée spécifiquement ; index TSV `tables` : aucune table d'événements d'entreprise).

### 10 - Courier Service (≈6)
- `ADE3 10 l.9-15` **[établissement·neuf]** Courier Service : Start-Up 10 PO (min 1 PO), intérêts 10 s ; 5 sources de revenu (à pied Endurance Brass 4 ; cheval Ride(Horse) Silver 1 ; chariot Drive Silver 2 ; barque Row Silver 2 ; bateau Sail Silver 3) — systeme:#5481 — absent.
- `ADE3 10 l.13` **[PNJ-créanciers·neuf]** Heilwig Foxe, Odina Faerberg, Lady Griselda, Aldwin the Spider (sans profil, noms) — systeme:#5481 — absent.
- `ADE3 10 l.21` **[règle·neuf]** Règle spéciale : +20 (ou +40 petit territoire) aux Tests de voyage/navigation du territoire pour l'aventure suivante — systeme:#5481 — absent.
- `ADE3 10 l.23-27` **[expansion·neuf]** 3 niveaux : 100 PO (min 10), intérêts 5 PO ; 100 PO ; 300 PO (min 30), intérêts 15 PO ; effet statut Silver 5, boutique Haggle Silver 1, bonus +20/+40/+60 — systeme:#5481 — absent.
- `ADE3 10 l.29-35` **[événements·neuf]** Alt Event 1 (colis perdu, 3× intérêt) ; Alt Event 2 (+50 % gains, armée) — systeme:#5481 — absent.
- `ADE3 10 l.41` **[lieu à vendre·neuf]** Feiläufer Ferries — systeme:#5481 — absent.

### 11 - Crafting Workshop (≈5)
- `ADE3 11 l.9-17` **[établissement·neuf]** Start-Up 15 PO (min 1 PO 10 s), intérêts 15 s ; sources : production en série Trade(Any) Brass 5 ; pièce unique Art/Trade Silver 2 — systeme:#5481 — absent.
- `ADE3 11 l.19` **[règle·neuf]** +20 aux Tests d'une spécialisation Art/Trade dans l'atelier ; matières premières gratuites en Artisanat (pas Invention) — systeme:#5481 — absent.
- `ADE3 11 l.21-25` **[expansion·neuf]** 5 PO (min 10 s) intérêts 15 s ; 100 PO (min 10) intérêts 5 PO ; 200 PO (min 20) intérêts 10 PO ; apprentis (Assistance +10 puis +20), Guildhall — systeme:#5481 — absent.
- `ADE3 11 l.27-29` **[événements·neuf]** Pénurie de ressource ; commande urgente — systeme:#5481 — absent.
- `ADE3 11 l.39-44` **[table·neuf]** Exemple de table d'expansion (coûts divergents du texte : niveau 2 = 10/- et intérêt 1/6 ; niveau 3 = 10 GC ; niveau 4 = 20 GC / 1 GC) — **incohérence interne texte (l.21-25 : 5 PO/100 PO/200 PO) vs table (l.42-44)** — systeme:#5481 — absent.

### 12 - Criminal Gang (≈8)
- `ADE3 12 l.9-17` **[organisation·neuf]** Criminal Gang : Start-Up 5 PO (min 0), intérêts 10 s ; sources : vol Stealth Brass 4 ; traite de sorciers Stealth Brass 4 ; extorsion Intimidate Brass 5 ; contrebande Charm Brass 5 ; assassinat Melee Brass 5 — systeme:#5482 / #5481 — absent.
- `ADE3 12 l.19` **[règle·neuf]** Prêt de 100 % possible ; investir 1 PO donne le Talent Criminel gratuit (une fois) — systeme:#5482 — Talent `criminel` existe (`talents.json#criminel`, LDB 135) ; la règle d'octroi absente.
- `ADE3 12 l.21-31` **[expansion·neuf]** 10 PO (min 1) i. 2 PO ; 100 PO (min 10) i. 20 PO ; 400 PO (min 40) i. 80 PO ; recrues, territoire ×2, Talent Kingpin gratuit au niv. 3 (« Kingpin », LDB 140), tribut Intimidate Gold 1 — systeme:#5482 — absent. (Talent « Roi du crime » : sonde `talents.json` label « roi du crime » : 0 ; équivalent FR non identifié.)
- `ADE3 12 l.35-39` **[événements·neuf]** Empiètement (Fatigued, +20 criminels) ; chaleur (+50 % revenus, 1 Activité Income) — systeme:#5482 — absent.
- `ADE3 12 l.47-65` **[règle·neuf]** Guerres de territoire : événements A Visit from the Auditors, I Need a Holiday, Merger Opportunity, Offer to Buy Out remplacés par un conflit avec gang rival ; Altdorf (the Hooks, the Fish), Middenheim (Low Kings), Marienburg (League of Gentlemen Entrepreneurs), Salzenmund (Smuggler Queen) — systeme:#5482 — absent (voir `docs/raw/4e/crime-organise.md` l.457-463 : rapprochement déjà rédigé).
- `ADE3 12 l.45` **[lieu à vendre·neuf]** hideout de Kemperbad — systeme:#5481 — absent.

### 13 - Holy Temple (≈6)
- `ADE3 13 l.9-17` **[établissement·neuf]** Holy Temple : 5 PO (min 10 s), intérêts 6 d ; sources : dons Charm Brass 3 ; cérémonies Lore(Theology) Silver 1 ; services académiques Language/Lore Silver 1 — systeme:#5481 — absent.
- `ADE3 13 l.19` **[règle·neuf]** +20 aux Tests de Prière du dieu consacré, Pray devient Basic, Talent Holy Visions dans l'enceinte (`talents.json#visions-sacrees`) — systeme:#5481 — absent.
- `ADE3 13 l.21-27` **[expansion·neuf]** 10 PO (min 1) i. 10 s ; 100 PO (min 10) i. 5 PO + une Bénédiction du culte ; 400 PO (min 40) i. 20 PO + un Miracle, Gold 2 — systeme:#5481 — absent.
- `ADE3 13 l.29-31` **[événements·neuf]** Violation de stricture (+1 péché ou foudroiement) ; supplication (Pray Basic + Talent Bless) — systeme:#5481 — absent.
- `ADE3 13 l.39-54` **[règle·neuf]** Alternatives religieuses : Talent par dieu en enceinte (Manann Master and Commander ; Morr Fearless (Undead) ; Myrmidia War Leader ; Ranald Cardsharp ; Rhya Animal Affinity (domestiques) ; Shallya Surgery ; Sigmar Iron Will ; Taal Animal Affinity (sauvages) ; Ulric Furious Assault ; Verena Tower of Memories) +1 niveau si déjà possédé — systeme:#5481 — absent (donnée de liaison dieu→talent).
- `ADE3 13 l.37` **[lieu à vendre·neuf]** Shrine of the Blue Stag — systeme:#5481 — absent.

### 14 - Knightly Order (≈7)
- `ADE3 14 l.9-17` **[organisation·neuf]** 50 PO (min 5), intérêts 2 PO 10 s ; sources : services financiers Evaluate Silver 5 ; dons Charm Silver 4 ; butin Melee Silver 4 — systeme:#5481 — absent.
- `ADE3 14 l.19-21` **[règle·neuf]** +20 Leadership sur citoyens loyaux ; ordre séculier → Warrior Born ajouté aux Talents de carrière ; templier → Holy Visions — systeme:#5481 — absent.
- `ADE3 14 l.23-29` **[expansion·neuf]** 100 PO (min 10) i. 5 PO ; 300 PO (min 30) i. 15 PO ; 400 PO (min 40) i. 20 PO ; 3, 6, 12 chevaliers PNJ ; objet magique au niveau 3 ; titre Knights of the Inner Circle — systeme:#5481 — absent.
- `ADE3 14 l.31-37` **[événements·neuf]** Croisade ; tournoi (Melee (Cavalry) Gold 2) — systeme:#5481 — absent.
- `ADE3 14 l.53-59` **[ordre·neuf]** Order of the Blazing Sun (Myrmidia, Talent War Leader) — systeme:#5481 — absent (sonde index : `groups`/`factions` sans ce nom ; `groups.json#chevalier` générique).
- `ADE3 14 l.61-67` **[ordre·neuf]** Order of the Knights Griffon (Sigmar ; Limitation cite Myrmidia, **incohérence interne l.65**, Talent Animal Affinity (Demigryphs, Horses)) — absent.
- `ADE3 14 l.69-75` **[ordre·neuf]** Order of the White Wolves (Ulric, Furious Assault) — absent.

### 15-19 - Tavern, Market Parlour, Noble Estate, Performance Troupe, Publishing House (≈5×4)
- `ADE3 15 l.9-25` **[établissement·neuf]** Tavern : 5 PO (min 10 s), i. 5 s ; sources Trade(Cook) Brass 4, Endurance Brass 4, Gossip Brass 4 ; règle : Consume Alcohol ajoutable aux compétences de carrière ; début d'aventure « Stinking Drunk » (1d10, LDB 121) + 1 point de Chance (reset à la session suivante) ; expansions 50 PO (min 5) i. 2 PO 10 s ; 100 PO (min 10) i. 5 PO, Blunderbuss ; 200 PO (min 20) i. 10 PO, Coach, Haggle Silver 4 — systeme:#5481 — absent (`talents`/`skills` : Consume Alcohol existe LDB ; `drunkenness` 6 entrées TSV = tableau d'ébriété LDB 121 présent).
- `ADE3 15 l.27-29` **[événements]** prix de l'ale ; festival (+50 %) — systeme:#5481.
- `ADE3 16 l.9-27` **[établissement·neuf]** Market Parlour : 5 PO (min 10 s) i. 5 s ; Haggle Brass 5 ×2 ; règle : +20 Haggle ou succès auto contre Faveur ; +20 Disponibilité (LDB 290) ; expansions 50 PO i. 2 PO 10 s ; 100 PO i. 5 PO ; 200 PO i. 10 PO (Haggle Silver 5 marché) — systeme:#5481 — absent. Événements l.29-31 (marché fermé ; Faveur remboursée d'un niveau).
- `ADE3 17 l.9-29` **[établissement·neuf]** Noble Estate : 5 PO i. 5 s ; Endurance Brass 4 / Brass 3 ; règle : ≥ 6 d investis ⇒ bonus/malus de Statut doublés ; expansions 50 PO (min 5) i. 2 PO 10 s (Perception Silver 2) ; 300 PO (min 30) i. 3 PO (impôts Leadership Gold 3 ; 200 paysans, 3 atouts) ; 500 PO (min 50) i. 25 PO (impôts Gold 5) — systeme:#5481 / #5064 (domaine, région) — absent.
- `ADE3 17 l.35-37` **[événement]** Maître absent : source du niveau supérieur — systeme:#5481.
- `ADE3 17 l.45-53` **[règle·neuf]** Réalité des domaines nobles : exige le Talent Noble Blood ou une concession ; terres tenues (Reikland), marches (Nord/Est), Bretonnie, Border Princes ; exemple Barony of Böhrn — systeme:#5064 (`terreTenue`, plan lieu-unique l.399) — absent.
- `ADE3 18 l.9-27` **[établissement·neuf]** Performance Troupe : 5 PO i. 5 s ; sources Entertain/Perform/Play Brass 4, Silver 1 ; Haggle Brass 5 ; règle : Perform et Play Basic ou 1 spécialisation ; 1 Activité → nouveau numéro (+50 % ×3 Income) ; expansions 50 PO (min 5) i. 2 PO 10 s ; 200 PO i. 10 PO ; 300 PO i. 3 PO (**intérêt 3 PO < niveau précédent 10 PO : incohérence interne probable l.27**) — systeme:#5481 — absent. Événements l.29-31 (interdit de danse ; mécène 1d10 8-10 ×2).
- `ADE3 19 l.9-25` **[établissement·neuf]** Publishing House : 10 PO (min 1) i. 10 s ; Trade(Printer) Brass 4/5, Haggle Brass 4 ; règle : Read/Write gratuit (sinon Speedreader) à la 1re Activité Income ; +20 Recherche de savoir (LDB 201) ; expansions 50 PO i. 2 PO 10 s ; 100 PO i. 5 PO (Perception/Research Silver 4) ; 100 PO i. 5 PO (Art (Writing) Gold 2 en alternance) — systeme:#5481 — absent. Événements l.27-33.
- `ADE3 15-19 « Adventure Hooks / For Sale »` **[narratif]** accroches et 5 lieux à vendre (Cups Inn Helmgart ; House of Clockwork Delights ; Mankroft House ; Wenger's Warrior Entertainment ; Sindri Frynd press) — sans valeur chiffrée hors prix de gabarit — systeme:#5481.

### 20 - Example Creditor (2)
- `ADE3 20 l.5-19` **[créancier·neuf]** Grafina Griselda von Wallenstein : conversation/avertissement/exemple (enrôlement de force contre un Waaagh!) — systeme:#5481 — absent.
- `ADE3 20 l.21-33` **[PNJ statblocké·neuf]** Grafina Griselda, Human Magnate Gold 5 : M4 CC41 CT28 F28 E26 I53 Ag30 Dex51 Int60 FM55 Soc57 B11 ; Arme (Dague) +4 ; 18 compétences ; 10 talents (Attractive, Carouser, Coolheaded, Doomed, Etiquette (Nobles), Luck, Noble Blood, Read/Write, Savvy, Suave) — donnee-vo (créatures) / systeme:#5481 (rôle créancier) — absent (sonde `git grep -i "griselda" src/data projets` non lancée ; index TSV `creatures` : aucun).

### 21 - Three Unusual Shops (3, narratif)
- `ADE3 21 l.11-27` Salzenmund Export Company (front d'espionnage de Nastassia Hess) ; `l.29-41` Acutis of Miragliano (miroir de malepierre) ; `l.43-55` Gert's (anguille dorée) — lieux sans valeur chiffrée ; PNJ sans profil → non entités.

### 22-27 - Armures (≈24)
- `ADE3 22 l.9-33` **[règle·neuf]** Looting Armour : table d100→d10 (Suitable/Poor/Won't Fit par catégorie Cuir/Souple, Brigandine/Mailles, Plate) ; Poor Fit : ENC complète, refit comme réparation à 0 PA — donnee-vo (règle système) — absent (sonde `git grep -i "mal ajust\|looting\|armure pillée" src/data` non lancée ; index TSV `tables` sans).
- `ADE3 23 l.5-24` **[règle·neuf]** Armour Damage : dégât d'armure −1 PA par location ; Critical Deflection (sacrifier 1 PA pour ignorer un Critique) — existe comme règle optionnelle `combat-deviation-critique` (« Déviation Critique », LDB 299) — `variante:reglesOptionnelles#combat-deviation-critique` à comparer (non lu en détail).
- `ADE3 23 l.14-16` **[règle·neuf]** Armour and Stealth Tests : −10 Stealth pour Mailles ou Plate — présent via qualité `en-discretion` sur les trappings LDB 300 (`trappings.json#cotte-de-mailles` etc.) — present (valeur identique).
- `ADE3 24 l.5-34` **[règle·neuf]** Repairing Armour : Trade (Tailor) cuir/brigandine, Trade (Smith) mailles/plate (+ forge) ; Extended Challenging (+0) Trade ; SL par 1 PA : Cuir 5, Brigandine 7, Mailles/Soft Kit renforcé 10, Plate 15 ; Activité : 1 Test Average (+20), 1 PA par DR ; PNJ forgeron : 10 % du prix de base par PA perdu, 30 % si section brisée — donnee-vo — absent (sonde `git grep -i "réparer l'armure\|repar" src/data` non lancée à ce niveau).
- `ADE3 25 l.7-14` **[règle]** Format de liste d'armures — sans valeur.
- `ADE3 25 l.20-22` **[qualité·republie]** Impenetrable — `present:qualities#impenetrable` (LDB 300 ; texte équivalent : critiques sur jet de localisation impair ignorés). Emplacement ADE3 à ajouter.
- `ADE3 25 l.24-26` **[qualité·neuf]** Overcoat (brigandine et plastron au-dessus de cuir/mailles) — absent (sonde `git grep -i "overcoat\|sur-vêtement\|surcot" src/data` : 0 ; qualities TSV sans).
- `ADE3 25 l.28-30` **[qualité·neuf]** Reinforced (kit souple renforcé : la plate perd Weakpoints) — absent.
- `ADE3 25 l.32-34` **[qualité·neuf]** Visor (visière : Partial et Perception −10 ouverte, 1 Action) — absent.
- `ADE3 25 l.40-42` **[défaut·republie]** Partial — `present:qualities#partielle` (LDB 300). Emplacement à ajouter.
- `ADE3 25 l.44-46` **[défaut·neuf]** Requires Kit — absent.
- `ADE3 25 l.48-50` **[défaut·republie]** Weakpoints — `present:qualities#points-faibles` (LDB 300). Emplacement à ajouter.
- `ADE3 25 l.52-66` **[règle·neuf]** Combining Armour : superposition interdite sauf Overcoat/kits ; exemple Alphonse (4 PA tête/jambes/bras, 6 corps) — absent (règle de couches).
- `ADE3 26 l.7-9` **[objet·neuf]** Soft Kit 18/-, ENC 1, Scarce, Arms/Body/Legs, – ; Reinforced Soft Kit 2 CO, ENC 1, 1 PA, Partial+Reinforced ; Padding 2/-, ENC 0, Head ; Aventail 12/-, ENC 1, 1 PA, Partial+Reinforced — absent (aucune entrée « kit souple » : `git grep -i "kit souple\|aventail\|ventail"` 0).
- `ADE3 26 l.13-16` **[objet·modifie]** Boiled Leather : Leather Jack 12/- (ENC 1, 1 PA, Arms+Body), Jerkin 10/-, Leggings 14/-, Skullcap 8/- ; catalogue LDB 300 : `veste-de-cuir` (12 s, Bras+Corps, 1), `justaucorps-de-cuir` (10 s), `jambieres-en-cuir` (14 s), `calotte-de-cuir` (8 s, **Partielle** au catalogue ; ADE3 n'indique pas Partial) — `variante:trappings#veste-de-cuir|justaucorps-de-cuir|jambieres-en-cuir|calotte-de-cuir` (prix identiques ; Disponibilité Common = commune ; qualité Partielle de la calotte différente). Le « Plastron de cuir » LDB (2 PA, Points faibles) n'a pas d'équivalent ADE3 (homonyme absent).
- `ADE3 26 l.18-21` **[objet·modifie]** Chainmail Chausses 2 CO ENC 3 Scarce −10 Stealth 2 PA ; Coat 3 CO ENC 4 Common Arms+Body 2 PA ; Coif 1 CO ENC 2 −10 Stealth/Perception 2 PA ; Shirt 2 CO ENC 3 — catalogue : `chausses-de-mailles` (2 PO, ENC 3, limitée, 2), `cotte-de-mailles` (3 PO, **ENC 3**, commune, 2), `coiffe-de-mailles` (1 PO, ENC 2, limitée, Partielle+Flexible), `chemise-de-mailles` (2 PO, ENC 2, limitée) — `variante:trappings#cotte-de-mailles` (ENC 4 vs 3), `#chemise-de-mailles` (ENC 3 vs 2), `#coiffe-de-mailles` (ADE3 sans Partial ; catalogue Partielle+Flexible), `#chausses-de-mailles` (valeurs identiques, qualité Flexible au catalogue non listée ADE3). « Scarce » = `limitee`.
- `ADE3 26 l.23-24` **[objet·neuf]** Brigandine Jack 3 CO ENC 3, Jerkin 2 CO ENC 2, 2 PA, Overcoat — absent (`git grep -i brigandine` : hors armure LDB ; non trouvé dans l'index trappings).
- `ADE3 26 l.26-33` **[objet·modifie]** Plate : Bracers 8 CO ENC 3 rare 3 PA Impenetrable+Requires Kit+Weakpoints ; Breastplate 10 CO ENC 3 3 PA Impenetrable+Overcoat+Weakpoints ; Open Helm 2 CO ENC 1 −10 Perception 3 PA Partial ; Plate Leggings 10 CO ENC 3 3 PA ; Great Helm 2 CO ENC 2 rare −20 Perception 3 PA ; Bascinet 3 CO ; Armet 3 CO ; Sallet 4 CO (Visor) — catalogue : `brassards` (8 PO, rare, **2 PA**), `plastron` (10 PO, limitée, **2 PA**), `heaume-ouvert` (2 PO, commune, 2 PA), `jambieres-d-acier` (10 PO, rare, 2 PA), `heaume` (3 PO, rare, 2 PA) — `variante` (PA 3 vs 2, Requires Kit/Overcoat/Visor absents, Open Helm ADE3 « Perception −10 » seul vs catalogue −10 Stealth/−10 Perception, disponibilités). Bascinet/Armet/Sallet/Great Helm 2 CO : `absent` comme entrées distinctes (catalogue : un seul `heaume` 3 PO ; sonde TSV `bascinet|armet|sallet` : 0).
- `ADE3 27 l.5-34` **[objet/règle·neuf]** Helmet Designs : Great Helm (ancien) ; Bascinet (4 PA contre projectiles venant de face) ; Armet (table d10 de dégâts : 1-5 normal, 6-9 aucun, 10 aucun + mécanisme bloqué, Trade (Blacksmith) Hard (−20) pour ouvrir) ; Sallet (−1 Blessure sur Critique à la tête) — absent. Table : `ADE3 27 l.23-28`.

### 28-34 - Culte de Handrich (≈25)
- `ADE3 28 l.5-19` **[culte·republie/modifie]** Cult of Handrich (siège Counting House de Marienburg ; chef Simon Goudenkruin ; Marktag ; Die Kunst der Gier, All Those Which Gleam ; symboles) — `present:gods#handrich` (LDB 202 ; entrée avec `blessings: []`, `miracles: []`) ; emplacement ADE3 à ajouter. Marktag : `calendarWeekdays#marktag` (jour de semaine, non lié).
- `ADE3 29-32` **[lore]** fondation, Empire, croyances, adorateurs, écoles (School of Coin / Commerce / Hand), reliques (pièces à empreinte), initiation « Pyramid of Gold » — narratif sans valeur chiffrée (ADE3 30 l.37-39 : mention des nouvelles carrières).
- `ADE3 31 l.13-39` **[stricture·neuf]** 4 strictures : No Day Without Profit ; Deal in Truth ; Help Those Who Help Themselves ; Always Get the Best Deal — donnee-vo (strictures) — absent (sonde `git grep -i "handrich" -- src/data projets` : 3 hits gods.json seuls).
- `ADE3 31 l.57-61` **[groupe·neuf]** The Brotherhood (ordre de Ranald) ; `ADE3 30 l.43-47` Defenders of Capital (compagnie de Handrich) — sans règle chiffrée.
- `ADE3 33 l.5-61` **[carrière·neuf]** Priest of Handrich (variante de Prêtre) : échelons Clerk (Brass 5), Circuit Trader (Silver 4), Officiant (Gold 2), Profit (Gold 4) ; schéma d'avancement T, Int, Fel `h`(=niveau 1), I ③, Ag ②, WP ④ ; skills/talents/trappings listés (Bless (Handrich), Embezzle, Numismatics, Invoke (Handrich), Dealmaker, Briber, Super Numerate, Wealthy, Cat-tongued, Bookish, Public Speaker, Schemer…) — donnee-vo — absent (`careers.json` : `pretre`, `pretre-5e`, `pretre-de-myrmidia`, `pretre-de-stromfels`, `pretre-marin-de-manann` ; pas de Handrich). Talents : `numismate`, `intrigant`, `negociateur`, `doue-en-calcul`, `maitre-en-deguisement` existent en LDB ; « Embezzle », « Wealthy », « Cat-tongued » : équivalents FR non trouvés (sonde index TSV, labels « détourn/riche/langue »).
- `ADE3 34 l.9-11` **[bénédictions·neuf]** Handrich : Charisma, Fortune, Hardiness, Protection, Wisdom, Wit — présentes au catalogue comme bénédictions (`benediction-de-charisme`, `-de-chance`, `-de-vigueur`/`-de-ténacité` ?, `-de-protection`, `-de-sagesse`, …) mais non liées à `gods#handrich` (`blessings: []`) — present (bénédictions) / liaison absente. « Wit » (Vivacité) = `benediction-de-vivacite` non vérifié.
- `ADE3 34 l.13-67` **[miracles·neuf ×6]** A Deal's a Deal (+2 SL Haggle, +1 par +2 SL de Prière) ; Carry My Burdens (Animal Training, bête de somme) ; Shake On It (FB rounds ; Cool +20 contesté) ; Supply and Demand (Gossip −10 ; Disponibilité ±1 niveau) ; Trickle Down (Charm +1 SL par SL de Prière) ; Twist of Fortune (dépenser la Chance d'autrui ; Fellowship +0) — règle : échec à profiter ⇒ +1 péché — donnee-vo — absent (sonde `spells.json` : miracles de dieux LDB seulement ; `gods#handrich.miracles: []`).
- `ADE3 34 l.69-71` **[scénario]** Frozen Assets (accroche) — narratif.

### 35-39 - Dieux mineurs, religion humaine, foi ancienne (narratif) (≈6 mentions)
- `ADE3 36-39` Human Religion, Hearth and Home, Minor Gods : narratif. Dieux mineurs cités : Gnistre (`gods` : absent), Haleth (accroche ; `gods.json` 5 hits « chasse » à vérifier), Borchband (`gods#borchbach` LDB 203, homonyme orthographe), Bogenauer (`gods#bogenauer`).
- `ADE3 37 l.19-21` **[esprit·neuf]** Lord Bärenbaum (esprit local sans profil) ; `l.33` Dieter the Just (âme vénérée) : narratif.

### 40-42 - Culte de Khaine (≈10)
- `ADE3 40 l.5-17` **[culte·modifie]** Khaine : ordres Order of the Bloodied Hand, Four Arms of Khaine ; fête Hexensnacht ; livres Tenebris Geheimnis, Lafayif Alea'qarab ; symboles — `present:gods#khaine` (LDB 216 : fiche elfe, `blessings/miracles` vides) ; vue humaine et ordres absents du catalogue → emplacement ADE3 à ajouter.
- `ADE3 42 l.5-10` **[stricture·neuf]** 6 strictures de Khaine — absent.
- `ADE3 41 l.5`, `42 l.12-16` Pénitences ; Artisans of Demise : narratif.
- `ADE3 40 l.27-31` **[dieux mineurs·neuf]** Haleth, Borchband, Bogenauer (descriptions courtes) — présents partiellement (voir 35-39).

### 43-47 - Culte de Solkan (≈16)
- `ADE3 43 l.5-59` **[culte·neuf]** Solkan (dieu de la vengeance ; Dominus Ultor ; Order of the Shattered Amulet, Order of Light and Law ; fêtes Summer Solstice, Geheimisnacht ; livre Liber Flamma Purgatio ; symboles) — `absent` (sonde `git grep -n -i "solkan" -- src/data projets` : 0). Ordres/groupes : Cult of the Vengeful Blaze, Knights of Purity, Söll's Faithful — absents.
- `ADE3 45 l.5-9` **[stricture·neuf]** 5 strictures de Solkan — absent.
- `ADE3 46 l.5-57` **[carrière·neuf]** Priest of Solkan : Acolyte (Brass 2), Priest (Silver 1), Inquisitor (Silver 3), Grand Inquisitor (Silver 5) ; avancement WS ②, T h, I h, Int ④, WP h, Fel ③ ; Talents Bless (Solkan), Holy Visions, Hatred (Chaos), Invoke (Solkan), Impassioned Zeal, Holy Hatred, Menacing, Resolute, Fearless (Magic Users), Iron Will, Pure Soul, Resistance (Any) — donnee-vo — absent. Talents FR existants : `haine-sacree`, `ame-pure`, `visions-sacrees` ; « Impassioned Zeal » : non trouvé.
- `ADE3 47 l.11` **[bénédictions]** Battle, Conscience, Courage, Hardiness, Might, Tenacity — catalogue : `benediction-de-bataille`, `-de-conscience`, `-de-courage`, `-de-vigueur`, `-de-puissance`, `-de-tenacite` — present (bénédictions), liaison au dieu absente.
- `ADE3 47 l.5` **[règle·neuf]** Solkan refuse tout Bénédiction/Miracle à un prêtre avec Sin ou Corruption — absent.
- `ADE3 47 l.13-67` **[miracles·neuf ×6]** Absolute Purity (aire FB yards ; 1d10 Blessures ignorant E et PA) ; Fist of Vengeance (1d10+FMB, ignore PA) ; Flaming Blade (arme magique +6, Ablaze) ; Fury of the Righteous Sun (FB Blinded, missile magique +2) ; Light of Stasis (4 yards, 3 cibles, stase) ; Still the Winds (dissipe la magie, Channelling/Casting échouent) — absent.
- `ADE3 47 l.69-83` **[dieux·neuf]** Gods of Law : Alluminas, Astasis/Arianka, Daora, Unnamed Craft Deity — narratif, sans règle.
- `ADE3 45 l.11-15` Playing a Priest of Solkan : conseil de table.

### 48-54 - Vieille Foi, Truthsayers, Hedgecraft (≈10)
- `ADE3 48 l.5-15` **[culte·neuf]** Cult of the Old Faith (ordres The Hunt, the Truthseekers ; fêtes solstices/équinoxes ; symboles) — absent (sonde `git grep -n -i "vieille foi\|old faith\|ishernos" -- src/data projets` : 0).
- `ADE3 48 l.41-49` **[dieux·neuf]** Goederan, Medhe, Naiedhe, Cailledh, Dieu de la Mort — sans règle ; absents de `gods.json`.
- `ADE3 52 l.5-9` **[strictures·neuf]** 5 strictures de la Vieille Foi — absent.
- `ADE3 53 l.5-15` **[règle·neuf]** Prêtres de la Vieille Foi (carrières Nun, Priest, Warrior Priest) : Bless (Old Faith) = six Bénédictions au choix ; Invoke (Old Faith) = Bénédiction supplémentaire, pas de Miracles — donnee-vo (règle de dieu) — absent.
- `ADE3 49-51` Albion/Truthsayers, Dwindling, Penances : narratif. `ADE3 54 l.11-17` The Hunt : narratif.

### 55-56 - Hedgecraft (≈17)
- `ADE3 56 l.9-13` **[règle·neuf]** Skills/Talents alternatifs du Sorcier de village (Lore (Herbs)→Animal Care, Trade (Herbalist)→Animal Training, Trade (Charms)→Charm Animal, Craftsman→Hardy, Master Craftsman→Robust) ; Secret Signs (Hedge Witch), Language (Belthani) au 1er échelon — donnee-vo — absent (sonde `carrieres` TSV : `sorcier-de-village`, `sorcier-de-village-5e` existent).
- Sorts de Hedgecraft (republications du domaine `magie-naturelle`) :
  - `ADE3 56 l.39-43` Goodwill CN 0 → `present:spells#bonne-volonte` (LDB 254) ; emplacement ADE3 à ajouter.
  - `ADE3 56 l.65-79` Mirkride CN 0 → `variante/present:spells#chevaucher-l-obscurite` : ADE3 ajoute « corps Prone », esprit invisible/immunisé, créatures visibles ; texte catalogue plus court.
  - `ADE3 56 l.81-89` Nepenthe CN 0 → `variante:spells#nepenthes` (catalogue : durée rounds et oubli « choisi » ; ADE3 : Willpower Bonus hours, permanente, à partir d'une coupe/mist→liquide).
  - `ADE3 56 l.91-99` Nostrum CN 0 → `present:spells#panacee` (BFM blessures + 1 maladie, +1 par +2 SL) ; durée catalogue rounds vs ADE3 WPB hours (**variante**).
  - `ADE3 56 l.101-109` Part the Branches CN 0 → `present:spells#separer-les-branches` (durée minutes WPB ; ADE3 « Willpower minutes »).
  - `ADE3 56 l.123-129` Protective Charm CN 0 → `present:spells#charme-protecteur`.
- Sorts neufs (hedge, absents de `spells.json`, sonde `git grep -n -i "fellstave\|lovelock\|silvertide\|wyrd\|ousting\|sightstep\|dagger of the art" -- src/data projets` : 0 hit ; équivalents FR non trouvés dans l'index TSV `spells`) :
  - `ADE3 56 l.15-21` Dagger of the Art CN 4 ; `l.23-35` Fellstave CN 9 (1 mois) ; `l.45-53` Invigorate CN 2 ; `l.55-63` Lovelock CN 10 ; `l.111-121` Protection Pouch CN 5 ; `l.131-137` **Sightstep** CN 7 (nom absent du fichier : l.131 n'a pas de titre ; nom donné par l'Index ADE3 96 « Sightstep 64 ») ; `l.139-145` Silvertide CN 4 ; `l.147-157` The Ousting CN 8 ; `l.159-167` Wyrd Ward CN 0 — tous **donnee-vo** — absent.
- `ADE3 55 l.39-49` **[règle]** Avoiding Persecution : petite magie déguisée en savoir (Purify Water, Spring, Animal Friend, Careful Step, Bearings) — narratif (noms de sorts mineurs LDB).
- `ADE3 55 l.17-37`, `l.51-53` Hedge moots, histoire : narratif.

### 57-64 - Culte de Rhya (≈14)
- `ADE3 57-62` Foundation, Aspects, festivités (Mitterfruhl, Sonnstill, Mittherbst), relations, sites sacrés : narratif sauf listes. Ordres informels Bringers of Bounty, Daughters of Rhya, Corn Mothers (ADE3 59 l.7-11) : sans règle ; Celebrants ; White Swords. Dieux/figures cités : Dyrath (`gods#dyrath`), Ahalt the Drinker (absent), Haleth.
- `ADE3 59 l.49` **[règle]** renvoi aux strictures de Rhya (LDB 209) — `present:gods#rhya`.
- `ADE3 63 l.5-69` **[carrière·neuf]** Priestess of Rhya : Initiate (Brass 2), Priestess (Silver 1), High Priestess (Silver 3), Green Watcher (Silver 5) ; avancement T h, I ④, Dex ③, Int ②, WP h, Fel h ; Talents Bless (Rhya), Holy Visions, Orientation, Suave, Gregarious, Invoke (Rhya), Pure Soul, Impassioned Zeal, Commanding Presence, Field Dressing, Public Speaker, Tenacious — donnee-vo — absent (`careers.json` sans Rhya). `ADE3 63 l.71-73` prêtres masculins (Corrobreth, Death on the Reik p.57).
- `ADE3 63 l.75-85` **[esprits·neuf]** Spirits of the Land : Polevik, Frau Roggen, The Herdlord — descriptions sans profil.
- `ADE3 64 l.5-55` **[miracles·neuf ×6]** Rhya's Abundance ; Rhya's Demand (perte 1 Blessure +1/SL et Fatigued ; terre infertile d10 ans) ; Rhya's Dominion (4 yards, esprit) ; Rhya's Flock ; Rhya's Taming (Charm Animal +20) ; Rhya's Rage (Immunité Psychologie, Painless, +2 SL) — `homonyme` des 6 miracles LDB de Rhya (`gods#rhya.miracles`: abri-de-rhya, caresse-de-rhya, enfants-de-rhya, recolte-de-rhya, secours-de-rhya, union-de-rhya — noms différents) — absent (sonde `git grep -i "rhya" -- src/data/spells.json` via TSV : `abri-de-rhya` LDB 225 seul) ; bénédictions de Rhya déjà au catalogue (`benediction-de-conscience`, `-de-convalescence`, `-de-grace`, `-de-guerison`, `-de-protection`, `-de-souffle`) non reprises par ADE3 (pas de liste ADE3).

### 65-72 - Familiers animaux (≈35)
- `ADE3 65 l.5-15`, `66 l.5-35` **[règle·neuf]** Animal Familiars : Power Familiars seulement, portée 4 yards, vulnérabilité ; Spirit-Bonding remplace Create Familiar — rattaché à `creatures#familier-de-pouvoir` (VDM 182) — **variante/extension** de la mécanique VDM (non lue ici).
- `ADE3 67 l.11-97` **[créatures statblockées·neuf ×6]** Badger (M4 CC35 F15 E25 I35 Ag30 FM15 Soc15 B5), Cat (M5 CC35 F15 E15 I40 Ag45 FM20 Soc20 B3), Crow (M2 CC30 F10 E10 I35 Ag30 FM25 Soc15 B3 ; Flight 80), Fox (M5 CC35 F15 E20 I40 Ag35 FM20 Soc20 B4), Owl (M2 CC35 F10 E15 I35 Ag30 FM25 Soc15 B3 ; Flight 60), Stoat (M6 CC40 F10 E10 I45 Ag40 FM15 Soc15 B2 ; Bite+2) — traits dont Animal Telepathy, Companion Trait (X), Trained (Broken, Magic) ; optionnels Messenger/Arboreal/Infected/Territorial ; compétences et talents — donnee-vo ; Badger → `variante:creatures#blaireau` (voir section dédiée) ; Cat/Crow/Fox/Owl/Stoat : `absent` (sonde : `creatures.json#chat-sauvage` ZI 82, `renard`/`hermine` BNO 25-26 = homonymes de bestiaire fan, non familiers).
- `ADE3 68 l.14-31` **[table·neuf]** Animal Familiar Characteristics (jets 2d10+x / d10+x par espèce ; Fate, Resilience, Movement) — absent. `l.9` Size (Little) ajoute WPB aux Blessures ; `l.33-37` option tailles (Small : 2×TB+WPB ; Average ; Tiny).
- `ADE3 68 l.39-87` **[règle·neuf]** Starting Skills/Talents/Traits par espèce ; 2 skills à 5 avances, 2 à 3 ; 2 talents sur 3 — absent. `l.89-94` Outdoor Survival I au lieu d'Int ; Climb/Swim Ag au lieu de F — absent.
- `ADE3 69 l.5-13` **[règle·neuf]** Finding a Gifted Animal (Perception −20 par nuit ; 75 % mature ; tanière Outdoor Survival/Track ; Aethyric Attunement + Channelling −10 ; achat Exotic, 200 PO jeune / 100 PO mature) — absent.
- `ADE3 70 l.5-19` **[rituel·neuf]** Spirit-Bonding Ritual CN 30, Learning XP 150, Type Any Lore ; conditions ; échec : perd Trained (Magic) — absent (sonde `git grep -i "lien d'esprit\|spirit-bond\|rituel" -- src/data/rituals*` non lancée).
- `ADE3 70 l.23` **[règle]** Plus d'un familier : CN du rituel ×2 par familier existant — absent.
- `ADE3 70 l.27-49` **[règle·neuf]** Comportements, Animal Communication, Corruption & Death (Cool −20 ou 2d10 Blessures, Trauma) — absent. Langue (Barnyard/Wilds) `l.41-43` : compétence de spécialisation réservée aux animaux — absent (`skills.json` : non cherchée par FR « Basse-cour »).
- `ADE3 71 l.9-11` **[talent·neuf]** Animal Assistant (Max 1) — absent. `l.15-67` **[règle/traits·neuf ×7]** Companion Traits : Deception (Fox ; Blather, Schemer), Divination (Owl ; Holy Visions, Sixth Sense), Perception (Stoat ; Hunter's Eye, Shadow), Resilience (Badger ; Robust, Tenacious), Stealth (Cat ; Alley Cat, Rover), Transformation (Crow ; Nose for Trouble, Master of Disguise) — avec effets comportementaux et « Corruption side-effect » — absent. Talents liés : `baratiner`, `intrigant`, `visions-sacrees`, `sixieme-sens`, `robuste`, `chat-de-gouttiere`, `flairer-les-ennuis`, `maitre-en-deguisement` présents ; « Hunter's Eye », « Shadow », « Tenacious », « Rover » : équivalents FR non trouvés dans index.
- `ADE3 71 l.69-83` **[traits·neuf ×4]** Animal Telepathy (4 yards), Messenger (Int miles), Sensory Sharing, Invisibility (1/jour, FM heures) — absents (`traits.json` : pas de ces ids ; sonde `git grep` des labels FR non lancée en profondeur).
- `ADE3 72 l.5-47` **[carrière·neuf]** Power Familiar (Gifted Animal) : Newly Bonded, Animal Familiar, Spirit Companion, Witchling (Statut non indiqué) ; avancement WS ④, I ③, Ag ②, Int h, WP h, Fel h — absent (rattachable à `creatures#familier-de-pouvoir`).

### 73-76 - Altdorf : districts (≈6)
- `ADE3 74 l.7-11` **[origine·neuf]** Humans (Altdorfer — South Banker) : skills, talents (Doomed, Etiquette (Any), Noble Blood ou Pure Soul…) — donnee-vo — absent.
- `ADE3 75 l.7-17` **[origine·neuf ×2]** Humans (Altdorfer — Eastender) ; Dwarfs (Altdorfer) — absent.
- `ADE3 76 l.11-21` **[origine·neuf ×2]** Humans (Altdorfer — Hexxerbezrik) ; Humans (Altdorfer — Docklands) — absent (sonde : index TSV `species`/`especesCrb`/`raceAppearance` sans « Altdorf » ; présumé lié à un livre VF « Altdorf, Couronne de l'Empire » non lu).

### 77-79 - Canalisation alternative et Cants (≈12)
- `ADE3 78 l.5-42` **[règle optionnelle·republie]** Channelling alternatif (Test étendu cumulant des DR réduisant la CN ; Critical Channelling (+WPB DR, Minor Miscast sans Aethyric Attunement) ; Fumbled ; Interruptions (Cool −20) ; Warpstone (DR doublés) ; plafond optionnel 3×WPB) — ADE3 78 l.33 dit « same as Winds of Magic p.22 » → `present` à vérifier contre `reglesOptionnelles` (VDM) ; `l.29` phrase tronquée dans la source (« 1 gram of warpstone » sans suite) — non lu dans le catalogue (`reglesOptionnelles#magie-sorcellerie` = Sorcellerie LDB 255, homonyme).
- `ADE3 79 l.5-15` **[règle·neuf]** Cants : usage de DR accumulés, 1 par round, 1er Cant gratuit au 1er sort du Lore, 2e au 3e sort, 3e au 6e — absent (`reglesOptionnelles`/`regles` : aucun « cant »).
- `ADE3 80-87` **[cants·neuf ×24]** 3 par Lore : Beasts (Face of the Wild 1 SL ; Talons of Ghur ; Thick Hide 3 SL), Death (Eyes of Death ; Whispers of Doom ; Death's Visage), Fire (Brighten Blaze ; Set Alight ; Fervent Bellow), Heavens (Visions of Trauma ; Crackling Blade ; Visions of Fortune), Metal (Reinforcement ; Heart of Iron ; Quicksilver Blade), Life (Staunch ; Invigorate [homonyme de sort hedge] ; Regenerate), Light (Brighteyes ; Purging Light ; Perfection of the Self), Shadows (Ulgu's Touch ; Not Your Problem ; A Passing Shadow) — donnee-vo — absent (sonde `git grep -n -i "talons de ghur\|cant" src/data projets`: aucun hit ; `domains.json` : feu/lumiere/mort/vie/cieux/metal/ombres/bete existent — Ghur/Hysh/Ulgu = vents). Note `ADE3 80 l.5` titre « Face of the Wild » vs texte « Faces of the Wild » (79 l.13).

### 88-95 - Lord Adalbert Knopp-Inzel et sa suite (5 PNJ)
- `ADE3 90 l.17-29` **[PNJ·neuf]** Lord Adalbert Knopp-Inzel, Human First Knight (and Spy) Gold 2 : M3 CC60 CT33 F40 E25 I45 Ag39 Dex30 Int30 FM45 Soc45 B10 ; Armour 4 (6), Easily Confused, Weapon (Lance) +10, Weapon (Sword) +8 ; talents Blather, Strike Mighty Blow, War Leader, Warrior Born… — donnee-vo — absent (sonde `git grep -n -i "knopp\|adalbert" -- src/data projets` : non lancée spécifiquement ; index TSV creatures : aucun).
- `ADE3 90 l.31-39` **[trait·neuf]** Easily Confused (Int +40 à chaque changement, sinon Stunned) — absent (`traits.json` sans).
- `ADE3 91 l.7-21` **[PNJ·neuf]** Brother Samhel, Human Priest of Morr (Silver 1) : M4 CC27 CT29 F32 E43 I28 Ag35 Dex25 Int42 FM38 Soc52 B14 ; Mace +7 ; Bless/Invoke (Morr) ; miracles Dooming, Last Rites, Portal's Threshold — absent.
- `ADE3 93 l.13-25` **[PNJ·neuf]** Ella Terenz, Human Con Artist (Silver 2) : M4 CC28 CT29 F27 E29 I53 Ag42 Dex54 Int42 FM47 Soc59 B10 — absent. (Dans 91 l.5 « Oda Terenz » vs titre « Ella Terenz » : incohérence de nom.)
- `ADE3 94 l.9-21` **[PNJ·neuf]** Ridrek Blackhelm, Dwarf Entertainer (and Spy) Brass 5 : M3 CC42 CT27 F30 E43 I22 Ag33 Dex56 Int32 FM57 Soc20 B16 — absent.
- `ADE3 95 l.9-21` **[PNJ·neuf]** Leonard, Human Squire (Silver 3) : M4 CC36 CT31 F42 E32 I45 Ag45 Dex31 Int35 FM30 Soc32 B13 ; Armour 2 (5) — absent.
- Autres : `ADE3 88-89, 90 l.41-73, 92, 93 l.27-39, 94 l.23-35, 95 l.23-33` apparence/caractère/accroches : narratif.

### 00-04, 96-97 - Front/back matter (non entités)
- `ADE3 04 l.3-` lettre de la princesse Isabella (narratif). `96` Index (utile : ligne « Sightstep64 » pour le sort sans titre en 56 l.131). 00-03, 97 : sommaire, crédits, couverture.

---

### Hors périmètre / non couvert
- NON lus : `00 - Index.md`, `01`, `02 - Credits`, `03 - Contents` (lignes de sommaire) ; `04 - Front Matter` survolé (lettre narrative).
- Lus intégralement : 05-34, 35-72 (chapitres de règles, catalogue), 73-95, 96 (index), 97.
- NON consultés (conformément à la consigne avant d'affirmer une absence de vocabulaire moteur) : `docs/vocabulaire-mecanique.md`, `docs/index-moteur.md`, `docs/primitives.md`. Aucune conclusion d'« absence d'op/Condition/Flow/Trigger » n'est donc rapportée.
- Réconciliation approximative (grep par index TSV et FR devinés ; pas de `git grep` ciblé par entité pour : Rhya miracles LDB vs ADE3, talents FR de Holy/Impassioned Zeal/Embezzle/Wealthy/Hunter's Eye/Shadow/Rover/Tenacious, bénédictions « Wit/Fortune/Hardiness » → ids FR) ; les verdicts « present » pour les bénédictions sont par nom FR probable. Les cants vs `regles` / `reglesOptionnelles` : non lus un par un. Rituels (`Spirit-Bonding`) : fichier de rituels non sondé.
- NON lus dans le dépôt : `docs/raw/4e/entreprises.md` (existence seule, ls), `creatures#familier-de-pouvoir` (VDM 182), `gods#handrich.desc` complet, règle `combat-deviation-critique` (comparaison à ADE3 23 non faite), pages `Altdorf: Crown of the Empire` (origines d'Altdorf, VF ou non).
- Lieux sans valeur chiffrée (Salzenmund Export Company, Acutis, Gert's, sites sacrés de Rhya, accroches « For Sale ») : non comptés comme entités.
- Poison de commentaire rencontré : `src/data/creatures.json` (entrée `blaireau`, champ `maison`) cite des numéros de ligne (« l.52-58 », « l.172 », « l.225 ») qui ne sont pas des lignes de fichier `Source/` + un aveu « Folio 78 : non déterminable précisément … à affiner » (excuse/chantier-inachevé) ; non corrigé.
- Incohérences internes de la source (à trancher à l'authoring, non corrigées) : ADE3 11 l.21-25 vs 39-44 (coûts d'expansion) ; ADE3 14 l.65 (Knights Griffon cite Myrmidia) ; ADE3 18 l.27 (intérêt 3 PO) ; ADE3 91 l.5 « Oda » vs « Ella » Terenz ; ADE3 56 l.131 (sort sans titre = Sightstep) ; ADE3 78 l.29 (texte Warpstone tronqué) ; ADE3 15 l.9 « 10 silver shilling », sans incidence.

## Deft Steps, Light Fingers (DSLF)

Source : `Source/Deft Steps Light Fingers/` (135 fichiers). Réf nue `DSLF NNN l.X` (numéro de fichier à 3 chiffres ; lignes du fichier Source, 1-based).
Colonne finale = périmètre : `vf:<livre>` · `systeme:#5361` / `systeme:#5482` · `donnee-vo`.

### Constats de cadrage (sondes lancées)

- Catalogue : index des labels de `src/data` (7 179 lignes) + `git grep -n -i` sur `src/data` et `projets`.
- Une entrée de `src/data` cite DSLF : `src/data/spells.json#piste-froide` (`livreVO.id = deft-steps-light-fingers`, `titreVO = The Heat is Off`, `source = guide-frenchy p.120` = HCVM, livre fan VF **absent de `Source/`**). `src/data/books.json:195` déclare le livre (`abbr DSLF`, `language VO`).
- Atlas existant : `docs/raw/4e/crime-organise.md` (675 l.) + `src/data/raw.manifest.json` (`4e/crime-organise`, ticket #5361) couvrent **uniquement DSLF 056-067**. Aucun autre chapitre du livre n'a d'Atlas (`git grep -il "DSLF" docs/raw` → seulement ce fichier et `docs/raw/sources.md:51`).
- HCVM (`guide-frenchy`) porte des PNJ VF homonymes de contacts/PNJ DSLF (Receleur p.101, Racketteur p.107, Charlatan p.108, Faussaire p.110-111, Voleur p.112-113, Pilleur de Tombes p.114-115, Prêtre-Voleur de Ranald p.116/118, Homme du Guet p.29, Sergent du Guet p.30, Brigand p.165, Chef de Bande p.166, Chien de Chasse p.181, Prêtre-Rôdeur de Taal p.159/161, Moine de Taal p.157-158) : profils comparés ci-dessous, **tous différents** de DSLF.
- Travel (DSLF 106-119) : le Compagnon *Enemy in Shadows* VF (EDOC, `activities.json` : `plein-air`, `approvisionnement`, `recueillir-informations`, `rester-aux-aguets`, `etablir-cartes`, `recuperer`, `monter-camp`, source `ennemi-dans-l-ombre-compagnon` p.34-35) porte des Activités de voyage homologues ; Lustria (`docs/raw/4e/lustrie.md` l.570-632) en porte une 3e variante. Même nom/fonction, valeurs différentes → `variante`.
- Engine vocabulary (`docs/vocabulaire-mecanique.md`, `docs/index-moteur.md`) : NON consulté — le brief demande un inventaire d'entités, pas un constat de manque moteur ; aucune conclusion « le moteur ne sait pas » n'est portée ici.
- Poison (paraphrase RAW / excuse / pierre tombale) : aucun relevé dans les fichiers lus pour ce lot. `docs/raw/4e/crime-organise.md` (cité ci-dessus) NON audité pour le poison.
- Les miracles et bénédictions de Ranald/Taal du LDB sont présents : `gods.json#ranald` (blessings chance/charisme/conscience/finesse/protection/vivacité ; miracles grace-de-ranald, invitation, que-la-chance-persiste, riche-pauvre-mendiant-voleur, vous-ne-m-avez-pas-vu-n-est-ce-pas, yeux-de-chat), `gods.json#taal` (bondissant-comme-un-cerf, dent-et-griffe, enchevetrement-2, instincts-animaux, roi-de-la-nature, seigneur-de-la-chasse). Sonde : balayage Python des 494 sorts de `spells.json` par `subType` Ranald/Taal → 6 + 6 LDB + `piste-froide`.

---

### 004 - The Cult of Ranald (1)
- `DSLF 004 l.5-19` **[culte (fiche)·republie]** Ranald — Siège/Chef/Ordres (Croix, Confrérie, Doigts crochus)/Festivité (Jour de la Folie)/Livres (*Riddles Ten*, *Midnight and the Black Cat*, *Great Joke*)/Symboles (doigts croisés, chats, pies) — `present:gods#ranald` (desc VF porte les mêmes champs, source LDB ; « emplacement à ajouter » DSLF 004) — vf:livre-de-base

### 009 - Personalities of the Cult of Ranald (1)
- `DSLF 009 l.13-15` **[règle·neuf]** Redeeming Crimes — un prêtre de Ranald ayant des Sin Points peut les racheter en imitant un exploit célèbre (+ « twist » exigé par le dieu) ; sans valeur chiffrée — `absent` (sonde : `git grep -i "Redeeming\|racheter" src/data` → 0) — donnee-vo

### 012 - Ranaldan Books (1)
- `DSLF 012 l.9` **[règle·neuf]** Riddling towards Ranald — non-prêtre lisant *The Riddles Ten* : Test étendu Difficile (-10) Intuition (talent Read/Write, 8 SL) puis Test Difficile (-20) Int ; réussite = +5 en Lore (Ranald) et accès à un initiateur — `absent` (sonde : `git grep -i "Riddles Ten\|Mystères des Dix" src/data` → seul `gods.json` desc, titre du livre, sans règle) — donnee-vo

### 013 - Playing a Priest of Ranald (2)
- `DSLF 013 l.9` **[carrière·modifie]** Prêtre (LDB) de Ranald — liste de Compétences Initié : Athletics, Bribery, Cool, Endurance, Gamble, Intuition, Lore (Theology), Perception, Pray, Stealth (Urban) — `absent` (variante de `careers#pretre` / `pretre-5e` non portée) — donnee-vo
- `DSLF 013 l.11` **[règle·neuf]** Spécialisation d'aspect — au niveau Prêtre ou plus, passage à la Carrière d'aspect (en redescendant si besoin), miracles conservés — `absent` — donnee-vo

### 014 - Blessings (1)
- `DSLF 014 l.5-7` **[bénédictions·republie]** Bénédictions de Ranald : Charisma, Conscience, Finesse, Fortune, Protection, Wit — `present:gods#ranald` (blessings benediction-de-charisme/conscience/finesse/chance/protection/vivacité ; « emplacement à ajouter » DSLF 014) — vf:livre-de-base

### 015 - Miracles (1)
- `DSLF 015 l.5-10` **[règle·neuf]** Miracles de la Carrière Prêtre (LDB) de Ranald achetables à l'XP : Bamboozle, Perfect Empathy, Talk Your Way Out, Unremembered Face — `absent` (les 4 miracles : cf. 019/022/018) — donnee-vo

### 016 - Thief-Priest Career (2)
- `DSLF 016 l.5-57` **[carrière·neuf]** Thief-Priest (Prêtre-Voleur) — Humain ; schéma (l.21-23) I/Ag/WP ◆, Dex ③, Int ④, Fel ② ; 4 niveaux : Initiate (Brass 1), Thief-Priest (Brass 4), High Priest (Silver 1), Shadow Prowler (Silver 3) ; Talents d'aspect Invoke (The Night Prowler) — `absent` (sondes : `git grep -i "pretre-voleur" src/data projets` → seulement les 2 PNJ HCVM `creatures#pretre-voleur-de-ranald-niveau-2/3`, pas de Carrière) — donnee-vo
- `DSLF 016 l.81-85` **[règle·neuf]** Ranald's Gamble — Test Difficile (-10) Pray pour acheter un miracle : échec = 1 Sin Point et coût +10 XP par -SL ; réussite = coût /2 — `absent` — donnee-vo

### 017 - Gambler-Priest Career (1)
- `DSLF 017 l.5-63` **[carrière·neuf]** Gambler-Priest (Prêtre-Joueur) — Humain ; 4 niveaux : Initiate (Brass 1), Gambler-Priest (Silver 1), High Priest (Silver 3), Master of Chance (Silver 5) ; Invoke (The Gamester) — `absent` (sonde : `git grep -i "pretre-joueur\|Master of Chance\|Maître du hasard" src/data` → 0 ; `joueur-d-epee` est une autre Carrière) — donnee-vo
  (non retenu : Reikland Tarock 82 cartes, DSLF 017 l.77-79, objet narratif sans règle.)

### 018 - Miracles of the Night Prowler (8)
- `DSLF 018 l.5-14` **[miracle·neuf]** Distant Sounds — Portée FEL yards, Cible 1, Durée FEL min ; écoute à travers murs, murmure possible — absent — donnee-vo
- `DSLF 018 l.15-24` **[miracle·neuf]** Long Reach — Portée FB yards, Durée FB rounds ; allonge, soulever 2 Enc, Sleight of Hand — absent — donnee-vo
- `DSLF 018 l.25-34` **[miracle·neuf]** Lose the Loot — Portée FB miles, Durée FB h ; intuition du Fence le plus proche — absent — donnee-vo
- `DSLF 018 l.35-42` **[miracle·neuf]** Silence Reigns — Portée Ag Bonus yards, zone, FB rounds ; silence de bruits brusques — absent — donnee-vo
- `DSLF 018 l.43-50` **[miracle·neuf]** Poor Man's Face — Toucher, SL h (min 1) ; valeurs cachées, 1 %/h de perte — absent — donnee-vo
- `DSLF 018 l.51-58` **[miracle·neuf]** Talk Your Way Out — Soi, FB min ; +8 SL à un Test de Charm pour sortir d'un flagrant délit — absent — donnee-vo
- `DSLF 018 l.59-66` **[miracle·neuf]** The Heat Is Off — Soi, FB h ; indifférence des autorités, -3 au score de présence du Guet (DSLF 084), -3 SL aux Tests de Fel contre soi, prend fin au prochain crime — `variante:spells#piste-froide` (source HCVM p.120 ; durée catalogue = 5 h fixes `clock` contre « Fellowship Bonus Hours » au Source ; le -3 présence du Guet n'y est pas, -3 Sociabilité (`charDRBonus`) oui) — vf:guide-frenchy (HCVM)
- `DSLF 018 l.67-73` **[règle·republie]** Miracles LDB utilisables par le Prêtre-Voleur : An Invitation, Cat's Eyes, Ranald's Grace, Stay Lucky, You Ain't Seen Me Right? — `present:spells#invitation,yeux-de-chat,grace-de-ranald,que-la-chance-persiste,vous-ne-m-avez-pas-vu-n-est-ce-pas` (« emplacement à ajouter » : liste par aspect absente de `gods.json`) — vf:livre-de-base

### 019 - Miracles of the Gamester (7)
- `DSLF 019 l.5-10` **[miracle·neuf]** Bountiful Fortune — FB yards, FB alliés, FB rounds ; inversion des dés du prochain Test — absent — donnee-vo
- `DSLF 019 l.11-20` **[miracle·neuf]** Crisis of Confidence — FB yards, 1 cible, instantané ; annule un Test de Fel volontaire, sinon -20 — absent — donnee-vo
- `DSLF 019 l.21-26` **[miracle·neuf]** Force the Hand of Chance — Soi, instantané ; +1 SL, +1 SL par d10 ≤6, perte totale + -1 SL sur 7+ — absent — donnee-vo
- `DSLF 019 l.27-36` **[miracle·neuf]** Perfect Empathy — FB yards, 1 cible, FB min ; comprend langue/intentions — absent — donnee-vo
- `DSLF 019 l.37-44` **[miracle·neuf]** The Gamemaster — Soi, FB h ; règles + meilleure stratégie, +4 SL aux Tests de jeu mental — absent — donnee-vo
- `DSLF 019 l.45-54` **[miracle·neuf]** Up the Stakes — FB yards, 1 cible, instantané ; Succès → Astounding Success, Échec → Impressive Failure — absent — donnee-vo
- `DSLF 019 l.55-60` **[règle·republie]** Miracles LDB du Prêtre-Joueur : Cat's Eyes, Ranald's Grace, Rich Man Poor Man Beggar Man Thief, Stay Lucky — present (idem 018 l.67) — vf:livre-de-base

### 020 - Trickster-Priest Career (1)
- `DSLF 020 l.5-59` **[carrière·neuf]** Trickster-Priest (Prêtre-Farceur) — Humain ; Initiate (Brass 1), Trickster-Priest (Silver 1), High Priest (Silver 3), Lord of Misrule (Gold 1) ; Invoke (The Deceiver) — `absent` (sonde : `git grep -i "pretre-farceur\|Lord of Misrule\|Seigneur du Désordre" src/data` → 0) — donnee-vo

### 021 - Liberator-Priest Career (2)
- `DSLF 021 l.5-57` **[carrière·neuf]** Liberator-Priest (Prêtre-Libérateur) — Humain ; Initiate (Brass 1), Liberator-Priest (Brass 4), High Priest (Silver 1), People's Champion (Silver 3) ; WS④ I③ ; Invoke (The Protector) — `absent` (sonde : `git grep -i "liberateur\|People's Champion" src/data` → 0) — donnee-vo
- `DSLF 021 l.79-83` **[règle·neuf]** Pilgrimage of Fingers — 8 tâches de difficulté croissante assignées par les prêtres, 1 croix tatouée par tâche réussie ; aucun effet chiffré — `absent` — donnee-vo

### 022 - Miracles of the Deceiver (6)
- `DSLF 022 l.5-12` **[miracle·neuf]** A Suitable Sucker — Soi, FB rounds ; relance les tables Contents of a Purse (028) et Victim Quirk (029) — absent — donnee-vo
- `DSLF 022 l.13-22` **[miracle·neuf]** Bamboozle — 24 yards, 1 cible, 1 round ; Test Difficile (-20) Cool ou obéit ; Mort-vivant/Démoniaque immunisés — absent — donnee-vo
- `DSLF 022 l.23-28` **[miracle·neuf]** One Almighty Lie — Soi, instantané ; d10 + SL du Pray en +SL au Charm — absent — donnee-vo
- `DSLF 022 l.29-47` **[miracle·neuf]** Ranald's Mischief — 12 yards, FB rounds ; copie 2 Caractéristiques de l'adversaire (table d10 : WS/Int/Fel/Init/au choix) — absent — donnee-vo
- `DSLF 022 l.48-54` **[miracle·neuf]** Unremembered Face — Soi, FB h ; Test Difficile (-20) Cool pour retenir plus de 2 faits — absent — donnee-vo
- `DSLF 022 l.56-62` **[règle·republie]** Miracles LDB du Prêtre-Farceur : Cat's Eyes, Ranald's Grace, Rich Man…, Stay Lucky, You Ain't Seen Me Right? — present — vf:livre-de-base

### 023 - Ranald the Dealer (1)
- `DSLF 023 l.5-9` **[règle·neuf]** Aspect Dealer — Prêtre LDB + Haggle/Evaluate en Compétences de départ ; miracles : LDB + A Suitable Stooge [sic, = A Suitable Sucker 022 l.5], Bamboozle, Force the Hand of Chance, Perfect Empathy, Up the Stakes — `absent` — donnee-vo

### 024 - Miracles of the Protector (7)
- `DSLF 024 l.5-12` **[miracle·neuf]** Back At You — 24 yards, FB rounds ; reverse les Blessures du plus fort (S/T/WS) sur le plus faible — absent — donnee-vo
- `DSLF 024 l.13-20` **[miracle·neuf]** Class War — 24 yards, Gold Tier Days +SL ; cible Gold, effet = *Curse of Ill-Fortune* (LDB p.255) — absent (sonde : `Curse of Ill-Fortune` / `Malédiction de malchance` non sondé séparément) — donnee-vo
- `DSLF 024 l.21-28` **[miracle·neuf]** Free Your Mind — 24 yards, FB h ; résiste automatiquement à Charm/Leadership d'un statut supérieur — absent — donnee-vo
- `DSLF 024 l.29-36` **[miracle·neuf]** Moment of Clarity — Soi, FB rounds ; Trait Immunity to Psychology — absent — donnee-vo
- `DSLF 024 l.37-44` **[miracle·neuf]** Rally Round — Soi, zone FEL yards, FB rounds ; alliés +2 SL Endurance/Cool (+1 par 10 personnes), pas Silver/Gold — absent — donnee-vo
- `DSLF 024 l.45-52` **[miracle·neuf]** Under my Protection — Vue, FB mois ; cauchemars, Test Challenging (+0) Cool chaque matin sinon Fatigued — absent — donnee-vo
- `DSLF 024 l.53-59` **[règle·republie]** Liste LDB du Prêtre-Libérateur : An Invitation, Cat's Eyes, Rich Man…, Stay Lucky, You Ain't Seen Me Right? (l.53 dit « Trickster-Priests » : intitulé erroné au Source) — present — vf:livre-de-base

### 026 - Pickpockets (1)
- `DSLF 026 l.13` **[règle·neuf]** Spotting a Pickpocket at Work — Test opposé Sleight of Hand/Perception contre la victime ET tout passant vigilant — `absent` (sonde : `git grep -i "pickpocket\|vigilant" src/data` → 0 utile) — donnee-vo

### 027 - Pickpocket Career (6)
- `DSLF 027 l.5-13` **[carrière·modifie]** Pickpocket (variante de Voleur, `careers#voleur`) — Prowler : liste de 10 Compétences (dont Perform (Clowning)), Fast Hands remplace Strike to Stun — `absent` — donnee-vo
- `DSLF 027 l.15-27` **[règle·neuf]** Pilfering — Test opposé Sleight of Hand/Perception, table de 4 résultats selon SL (+1 : discret ; succès +0 : hue and cry sous D10 rounds ; échec +0 ; -1 : alerte) — absent — donnee-vo
- `DSLF 027 l.31-35` **[règle·neuf]** Bourse = pièces égales au Statut de la victime (Merchant Silver 5 → 5 shillings) — absent — donnee-vo
- `DSLF 027 l.37-53` **[table·neuf]** The Contents of a Purse (2D10, 19 lignes ; objets chiffrés : Set of Bone Dice 10d, Taffeta Handkerchief 1/–, Silver Ring 3/–, Silk Handkerchief 3/6, Leather Gloves 4/–, Ruby Ring 5/–, Silver Hammer Badge 6/8, Perfume 10/–, Miraglianese Pearls 10/–) — absent — donnee-vo
- `DSLF 027 l.55-68` **[table·neuf]** Incriminating Artefact (2D10 ; Warpstone 3 GC Corruption Moderate, Laughing Powder = Ranald's Delight d10 doses à 18/–, Black Lotus 2 doses, Silver Badge 6/8, Sapphire ring 5/–…) — `absent` (la poudre = `trappings#delice-de-ranald`, LDB p.306, prix 18/– non porté) — donnee-vo
- `DSLF 027 l.70-91` **[table·neuf]** Victim Quirk Table (2D10, 19 lignes ; effets chiffrés : -1/+1 SL Perception, Fortune Point, Hard (-20) Perception, traits Elite/Brute/Clever, maladies Itching Pox/Black Plague, mutations) — absent — donnee-vo

### 028 - Burglars (1)
- `DSLF 028 l.13-19` **[carrière·modifie]** Burglar (variante de Voleur) — Prowler : 10 Compétences (Lore (Local), Melee (Brawling)…), Tier 3 : Secret Identity remplace Trapper — absent — donnee-vo

### 029 - Thieves in Downtime (3)
- `DSLF 029 l.7-13` **[règle·modifie]** Application aux Rogues des Événements *Crime Crackdown, Accused Ally, Betrayed!, Oi! You Spilled my Pint!* (+ Contact accusé : 3 Endeavours) — `absent` (événements LDB présents : `tables#crime-crackdown`, `allie-inculpe`, `trahison`, `eh-tu-as-renverse-ma-pinte`, mais sans la modification) — donnee-vo
- `DSLF 029 l.15-21` **[règle·neuf]** Income Endeavour optionnel avec complications (Thief/Pickpocket/Burglar/Bawd/Charlatan/Fence/Grave Robber/Outlaw) — `absent` (`activities#revenus` LDB p.199 seulement) — donnee-vo
- `DSLF 029 l.22-31` **[table·neuf]** Burglar/Pickpocket/Thief Income Endeavour Complications (d10, 7 résultats : Ranaldans Take Note, Drawing the Heat, Barred, Lucky Find, A Favour Owed, Kingpin Takes Notice, Rich Pickings) — absent — donnee-vo

### 030 - Tools of the Trade (12)
- `DSLF 030 l.6-9` **[objet·neuf]** Trade Tools (Thief) — composition : Chisel, Hammer, Lock Picks, Tweezers, Wax — `absent` (`trappings#outils-professionnels-*` : apothicaire, charpentier, forgeron, graveur, artiste, herboriste ; pas de Voleur) — donnee-vo
- `DSLF 030 l.15-26` **[objet·neuf]** Table Tools : prix/Enc/Disponibilité de 9 objets (Tarrabeth –/6 Scarce ; Soot –/2 Common ; Caltrops (12) 2/– Rare ; Crampons (2) 1 GC Enc 1 Exotic ; Glass Cutter 1 GC Exotic ; Periscope 2 GC Enc 1 Exotic ; Smoke Bomb 1 GC Exotic ; Telescopic Pole 3 GC Enc 1 Exotic ; Thin Jimmy 2 GC Exotic) — voir lignes ci-dessous — donnee-vo
- `DSLF 030 l.28-30` **[objet·neuf]** Bag of Tarrabeth Seed — chiens à ≤5 yards : Test Average (+20) Willpower sinon D10 rounds ; Astounding Failure → piste oubliée — `absent` (sonde : `git grep -i tarrabeth src/data` → herbe seule, `trappings.json:9526` bande médicinale, pas l'objet) — donnee-vo
- `DSLF 030 l.32-34` **[objet·neuf]** Bag of Soot — -1 SL aux Tests de Perception visuelle contre soi — `absent` (sonde : `suie` → 0) — donnee-vo
- `DSLF 030 l.36-38` **[objet·neuf]** Caltrops — Action ; zone 2 yards ; Test Hard (-20) Athletics (Average (+20) si connu et au pas) sinon Damage D10 à une jambe + Surprised — `absent` (sonde : `chausse-trappe` → 0) — donnee-vo
- `DSLF 030 l.40-48` **[objet·neuf]** Crampons — +2 SL Climb (roche/bois), +1 SL corde, -1 SL Athletics/Agility, -2 SL Stealth et mouvement hors escalade — `absent` (sonde : `crampon` → 0) — donnee-vo
- `DSLF 030 l.50-60` **[objet·neuf]** Glass Cutter — Test Average (+20) Art (Engraving) ; table de 4 résultats (bruit, Damage 3 à la main) — `absent` (sonde : `coupe-verre` → 0) — donnee-vo
- `DSLF 030 l.62-64` **[objet·neuf]** Periscope — Perception visuelle à couvert — `homonyme` (VDM 03 « Périscope (1 mètre) » : objet d'Activité arcanique alchimiste, prix 3 GC, autre fonction ; absent du catalogue : sonde `périscope` → 0) — donnee-vo
- `DSLF 030 l.66-70` **[objet·neuf]** Smoke Bomb — jetée comme un incendiaire, nuage 10 yards de diamètre, 2D10 rounds (×2 en clos), visibilité 1 yard, Suffocation (LDB p.181) — `variante:trappings#bombe-fumigene` (source LRCC p.38 : zone 2 m, 1d10 rounds, prix/disponibilité nuls au catalogue) — vf:rat-cornu-compagnon (LRCC)
- `DSLF 030 l.72-82` **[objet·neuf]** Steel Mummit — verrou/pêne (hors cadenas) : Test Hard (-20) Sleight of Hand ; table de 4 résultats — `absent` (sonde : `mummit` → seulement `stars#Mummit le Fou`, signe zodiacal sans rapport) — donnee-vo
- `DSLF 030 l.84-86` **[objet·neuf]** Telescopic Stick (listé « Pole » en table l.25) — manipule à 4 yards, Tests Dex à -2 SL — absent — donnee-vo
- `DSLF 030 l.22,l.26` **[objet·neuf]** Thin Jimmy (2 GC, Enc 0, Exotic) — listé en table, aucune description — `absent` — donnee-vo

### 031 - Graverobbers (1)
- `DSLF 031 l.15-19` **[règle·neuf]** Graverobbery in Operation — Test étendu Hard (-20) combiné Stealth+Athletics, 5 SL en 5 Rounds, sinon gardiens (2 en ville, 1 en bourg) — `absent` (la Carrière `pilleur-de-tombes` existe, pas la règle) — donnee-vo

### 032 - Black Guard of Morr (5)
- `DSLF 032 l.3-17` **[PNJ·neuf]** Black Guard of Morr (Knight, Silver 5) — M4 WS45 BS30 S45 T30 I40 Ag40 Dex30 Int35 WP35 Fel30 W13 ; Armour 5(8), Dagger +7, Sword +9 ; Fearless (Undead) — `absent` (sonde : `garde noir`, `Chevalier de Morr` → 0 dans creatures/careers) — donnee-vo
- `DSLF 032 l.19-30` **[table·neuf]** Crypt Complications (2D10, 9 lignes : Stake, Papers, Mass Grave, Fine Clothing 9/-+5/-, Pennies, Rich Grave Goods, Ghouls, Sumptuous 10 GC, Notable Person) — absent — donnee-vo
- `DSLF 032 l.36-45` **[table·neuf]** Corpse Complications (2D10, 7 lignes) — absent — donnee-vo
- `DSLF 032 l.65-81` **[table·neuf]** Grave Robber Income Endeavour Complications (d10 : Haunted, Shyish, Creepy Customer, Lucky Find, Favour Owed, Bad Dreams, Rich Pickings) — absent — donnee-vo
- `DSLF 032 l.89-100` **[table·neuf]** Creepy Customer Table (2D10, 9 lignes) — absent — donnee-vo

### 035 - Guides to the Criminal Underworld (6)
- `DSLF 035 l.5-9` **[règle·modifie]** Bawd soumis à Crime Crackdown et New Moon — absent — donnee-vo
- `DSLF 035 l.15` **[règle·neuf]** Charlatan + Malicious Malady : Income ×2 si le Charlatan n'a pas le Bloody Flux — absent — donnee-vo
- `DSLF 035 l.24-33` **[table·neuf]** Fence Income Endeavour Complications (d10, 7 résultats ; Contraband = drogues du LDB p.306 au quart du prix ; Cursed Item = Corruption Moderate) — absent — donnee-vo
- `DSLF 035 l.41-49` **[table·neuf]** Bawd Income Endeavour Complications (d10, 7 résultats) — absent — donnee-vo
- `DSLF 035 l.53-61` **[table·neuf]** Charlatan Income Endeavour Complications (d10, 7 résultats ; Long Con ×D10, Confederate 20 %) — absent — donnee-vo
- `DSLF 035 l.63-81` **[table·neuf]** Underworld Rumours (9 pistes non numérotées : Baron von Bruner, Grey Mountains, Harvest Goose, Riot, Duffo Lowhaven, Dwarf Mint, Beastmen, Komission, Estalian prisoner) — absent — donnee-vo

### 037-038 - Fencing in Downtime / Fencing Lessons (5)
- `DSLF 037 l.5` **[règle·neuf]** Fencing as downtime — bonus GM discrétionnaire aux Endeavours Income/Banking, sans valeur — absent — donnee-vo
- `DSLF 038 l.5-14` **[table·neuf]** Item Recognition — Test Challenging (+0) Gossip/Evaluate de l'acheteur ; modificateurs par valeur (0-10 GC … 41+ GC : 0 à +40) et ancienneté du vol (+10 … -30) — absent — donnee-vo
- `DSLF 038 l.16-18` **[règle·neuf]** File Off the Markings — Test Trade (Any) ; acheteur -2 SL — absent — donnee-vo
- `DSLF 038 l.20-24` **[règle·neuf]** Safer to Scrap It — Test Challenging (+0) Trade (Any) ; composants 50 % (échec 25 %) — absent — donnee-vo
- `DSLF 038 l.26-28` **[règle·neuf]** Take a Trip — acheteur -3 SL Gossip — absent — donnee-vo

### 039 - Embezzlers (3)
- `DSLF 039 l.9-25` **[carrière·modifie]** Embezzler (variante de Voleur) — Int remplace Ag ; swaps de Talents aux 4 Tiers (Briber, Embezzle, Read/Write, Numismatics, Etiquette (Guilder), Blather, Dealmaker, Savvy, Super Numerate, Schemer, Cat-tongued, Luck) ; Trappings Writing Kit + Abacus — `absent` (sonde : `git grep -i "embezzl\|détourn" src/data` → talent LDB `Embezzle` seulement) — donnee-vo
- `DSLF 039 l.29-39` **[règle·neuf]** Statut Silver 1 pour les Tests de Fel ; Criminal inutilisable sauf démasqué ; compté comme Burgher si sans contacts criminels (Crime Crackdown/New Moon ne s'appliquent pas) — absent — donnee-vo
- `DSLF 039 l.41-53` **[table·neuf]** Random Business (d10 : bien, gain par Embezzle de 2d10+SL pence à 1+SL Crowns, Int de l'employeur 31-55) — absent — donnee-vo

### 040 - Rogue Endeavours (5)
- `DSLF 040 l.7-11` **[activité·neuf]** Black Market — Test Challenging (+0) Haggle ; trouve l'objet à 2× le prix ; Fence/Bawd vend à 50 % (+10 % par 2 SL) — `absent` (sonde : `activities.json` 97 entrées, aucune « Marché noir ») — donnee-vo
- `DSLF 040 l.13-19` **[activité·neuf]** Gambling Den — Test Hard (-20) Gamble ; gain = mise × (1+SL), perte = dette par -SL ; interdit après Banking — absent — donnee-vo
- `DSLF 040 l.21-23` **[activité·neuf]** Money in the Bank — fiction d'escroc bancaire après Banking ; aucune valeur — absent — donnee-vo
- `DSLF 040 l.25-31` **[activité·neuf]** Plant Identities — coût = Income × niveaux de Statut ; Test Difficile (-10) Entertain (Acting) ; +2 SL Charm/Performance, Secret Identity pour l'aventure suivante — absent — donnee-vo
- `DSLF 040 l.33-37` **[activité·neuf]** Whisper Campaign — Test Hard (-20) Charm ; Statut cible ±1 pour une semaine ; +détail par +2 SL, inversion par -2 SL — absent — donnee-vo

### 041 - Forger Career (4)
- `DSLF 041 l.5-69` **[carrière·neuf]** Forger (Faussaire) — Nain/Halfling/Haut-elfe/Humain/Elfe sylvain ; Fraudster (Brass 2), Forger (Silver 1), Counterfeiter (Silver 4), Master Counterfeiter (Gold 2) ; Talents Artistic, Craftsman, Numismatics, Magnum Opus, Kingpin… — `absent` (sonde : `git grep -i faussaire src/data` → 2 PNJ HCVM `creatures#faussaire/maistre-faussaire`, pas de Carrière) — donnee-vo
- `DSLF 041 l.79-85` **[règle·neuf]** Counterfeit Coins — moule (Hard (-20) Trade), jusqu'à 50 pièces par jour (Challenging (+0)), échec = défauts, Opposed Sleight of Hand/Perception — `absent` (la table d'événement `fausse-monnaie` est un autre objet) — donnee-vo
- `DSLF 041 l.87-91` **[règle·neuf]** Bogus Documents and Seals — Test Difficile (-10) Art (Calligraphy/Engraving/Sculpting), 1 semaine ; repéré à Very Hard (-30) Perception (Challenging (+0) en cas d'échec) — absent — donnee-vo
- `DSLF 041 l.93-99` **[règle·neuf]** Forged Artwork — Consult an Expert + Test étendu Art, puis Extended Hard (-20) Art ; +1 SL par reprise — absent — donnee-vo

### 042 - Criminal Contacts (1)
- `DSLF 042 l.9-11` **[règle·neuf]** Casual Contacts — Test Average (+20) Gossip, nom du contact local — absent — donnee-vo

### 044-049 - Contacts (statblocks) (6)
- `DSLF 044 l.3-17` **[PNJ·neuf]** Fence (Silver 2) — WS30 BS30 S30 T30 I40 Ag40 Dex40 Int35 WP30 Fel45 W12 ; Dagger +5, Sword +7 — `variante:creatures#receleur` (HCVM p.101 : I50 Ag50 Dex50 Int55 Soc50, pas de Sword) — donnee-vo
- `DSLF 045 l.3-17` **[PNJ·neuf]** Forger (Silver 1) — T40 I40 Dex45 Int40 Fel35 W14 ; Dagger +5 — `variante:creatures#faussaire` (HCVM p.110 : seule la Sociabilité diffère, 30 contre 35) — donnee-vo
- `DSLF 046 l.3-17` **[PNJ·neuf]** Bawd (Brass 3) — Fel45 Dex45 ; Carouser, Gregarious, Suave — `absent` (sonde : `entremetteur` → Carrière seule, aucun PNJ) — donnee-vo
- `DSLF 047 l.3-17` **[PNJ·neuf]** Racketeer (Brass 5) — WS40 S40 T40 Fel40 W12 ; Armour 2, Dagger +7, Sword +9 — `variante:creatures#racketteur` (HCVM p.107 : CC55 F50 E50 FM50 Soc50 B15) — donnee-vo
- `DSLF 048 l.3-17` **[PNJ·neuf]** Safe House Owner (Townsman, Silver 2) — Int45 Fel45 ; Drive/Play (Accordion) — `absent` — donnee-vo
- `DSLF 049 l.3-17` **[PNJ·neuf]** Charlatan (Brass 5) — Dex45 Fel45 WP35 ; Luck, Secret Identity — `variante:creatures#charlatan` (HCVM p.108 : I40 Dex45 Int30 FM40 Soc40 B13) — donnee-vo

### 050-053 - Contacts (système) (4)
- `DSLF 050 l.3-11` **[activité·neuf]** Establishing a Contact — Test Difficile (-10) Gossip + coût = Statut du Contact ; échec = nouvel Endeavour — `absent` (sonde : `git grep -i "établir un contact\|Establish.*Contact" src/data docs/raw` → 0) — donnee-vo
- `DSLF 052 l.11-18` **[table·neuf]** Contact Quality (d10 ; Quality of Service Dreadful/Poor/Fair/Superior/Awesome : -2 SL/-2 SL/0/+1 SL/+2 SL, scores 25/35/-/55/65 ; Relationship Chilly/Iffy/Average/Good/Solid ; chaque Endeavour = 1 cran) — absent — donnee-vo
- `DSLF 053 l.11-29` **[table·neuf]** Contact Development (d100, 16 résultats ; lignes 34–39 doublées au Source l.15-16 : Lying Low / Complacency) — absent — donnee-vo
- `DSLF 054 l.17` **[règle·neuf]** August Sternwachter comme Contact — Service Superior, relation Average (Chilly si ami des Hooks), +1 cran via Franz Baumann / Crooked Hammer — absent — donnee-vo

### 054 - August Sternwachter (1)
- `DSLF 054 l.35-49` **[PNJ·neuf]** August Sternwachter (Master Fence, ex-Noble, Silver 3) — WS45 BS24 S28 T32 I58 Ag47 Dex53 Int52 WP32 Fel61 W11 ; Rapier +6 ; Kingpin, Criminal 7, Noble Blood — `absent` (sonde : `sternwachter` → 0) — donnee-vo

### 056-067 - Organised Crime (ch.IV — Atlas `docs/raw/4e/crime-organise.md`, ticket #5361) (≈ 31)
- `DSLF 056 l.23` **[organisation·neuf]** League of Gentlemen Entrepreneurs — Organisation Level 4 — systeme:#5361
- `DSLF 058 l.5-7` **[règle·neuf]** Build Gang (pour 10s) : Boss d'une organisation de niveau 1 ; ≥1 Endeavour Organising Crime par intersession sinon -1 niveau — systeme:#5361 (niveau/entretien : #5482)
- `DSLF 059 l.11-13` **[activité·neuf]** Build Gang — Test Challenging (+0) Leadership, +1 niveau ; échec = argent perdu — systeme:#5361 (niveau : #5482)
- `DSLF 059 l.15-21` **[table·neuf]** Criminal Enterprises (niveaux 1-4 : coût 10/–, 1 GC, 10 GC, 100 GC ; Muscle 2 Racketeers…4D10 ; Resources 2/–…4 GC ; Influence ; Legal Trouble) — systeme:#5361 (coût/niveau : #5482)
- `DSLF 059 l.23-35` **[activité·neuf]** Organising Crime — Test Challenging (+0) Leadership (échec/omission = -1 niveau) ; actions Call on Muscle / Get Resources — systeme:#5482 (entretien) / #5361
- `DSLF 059 l.37-51` **[activité·neuf]** Maintain Influence — Test Challenging (+0) Intimidate ; actions Exert Influence / Resolve Legal Issues — systeme:#5361
- `DSLF 060 l.9-55` **[table·neuf]** Criminal Events (d100, 24 résultats : Watch ×5, No Honour Among Thieves, Factionalism, Market Jitters, Time to Make an Example, Knock-on Effects, A Fortunate Friend, Our Man on the Inside, You Get What You Take, Bad Bookkeeping, Keep Your Friends Close, Talent Is Forever, A Little Birdie Told Me, Diversification, Fell Off The Back Of A Cart, Trouble for the Watch, Gang War ×4) — systeme:#5361
- `DSLF 060 l.63-69` **[organisation·neuf]** Low Kings de Middenheim : Bleyden (niv. 1), Herla Heiwardt (2), The Marienburg Gang (3), 'The Man' (4) — systeme:#5361
- `DSLF 061 l.9-11` **[règle·neuf]** Paying Your Dues — 1 pièce selon le Statut par niveau de gang et par mois — systeme:#5482 (entretien)
- `DSLF 061 l.29-31` **[organisation·neuf]** Black Rose Lodges : Seigfriedhof (niv. 2), Essen (niv. 3) — systeme:#5361
- `DSLF 062 l.13-27` **[PNJ·neuf]** Albrecht 'The Fish' (Gang Boss, Silver 3, Organisation Level 2) — WS62 BS33 S49 T51 I42 Ag44 Dex40 Int58 WP54 Fel51 **W196** (ligne 19 ; probable coquille du Source pour 19) ; Doomed — systeme:#5361
- `DSLF 063 l.13-27` **[PNJ·neuf]** Gunna von Sperren 'Smuggler Queen' (Silver 3, Organisation Level 3) — Ranged Repeater Pistol (poudre Aqshy, Up in Arms p.101-102), Pet Hyenadon — systeme:#5361
- `DSLF 066 l.29-35` **[table·neuf]** Criminal Enterprise Perks (niveaux 1-4 : liens Contacts, News and Rumours, Will Help Fence 10/20/40/80 GC par mois, Lawyers) — systeme:#5361
- `DSLF 067 l.15-17` **[organisation·neuf]** The Hooks (niv. 4), The Fish (niv. 3 à Altdorf, 2 ailleurs) — systeme:#5361
  (non retenus : DSLF 057, 061 l.15-17, 064, 065, 067 l.37-45 — narratif sans valeur, Large Scale Crime / Dirty Dealings / Gang War ; Holy Hammer of Sigmar 056 l.11-13.)

### 068 - The Cult of Taal (1)
- `DSLF 068 l.5-15` **[culte (fiche)·republie]** Taal — Siège Talabheim, Hiérarque Niav, Ordres (Antler, Longshanks), Festivités, Livres (*Book of Green*, *Rites of the Ancient Grove*, *Tome of Summer's Path*), Symboles — `present:gods#taal` (desc VF équivalente ; source LDB ; « emplacement à ajouter ») — vf:livre-de-base

### 076 - The Great Horned Helm (1)
- `DSLF 076 l.5-21` **[objet magique·neuf]** Great Horned Helm — 3 PA tête, animaux sauvages n'attaquent pas, immunité Ghur/Ghyran/Azyr, +15 WP, +1 SL aux Miracles de Taal ; porteur avec Bless (Taal) — `absent` (sonde : `heaume cornu\|grand heaume` → 0) — donnee-vo

### 077 - Father Pedragar, Priest of Taal (3)
- `DSLF 077 l.29-43` **[PNJ·neuf]** Father Pedragar, Priest of Taal — M4 WS34 BS41 S28 T50 I39 Ag45 Dex28 Int40 WP41 Fel58 W21 ; Ward 1 ; miracles Animal Instincts, Lord of the Hunt, Tooth and Claw, Rending Paw, Wild Wind — `absent` (sonde : `pedragar` → 0 ; sa liste de miracles réutilise 3 miracles LDB `instincts-animaux`, `seigneur-de-la-chasse`, `dent-et-griffe` : « emplacement à ajouter ») — donnee-vo
- `DSLF 077 l.41` **[objet magique·neuf]** Amber Periapt — amulette, Ward 1 (bénie à Crystal Lake, DSLF 070 l.19) — `absent` (sonde : `periapt\|périapte` → 0) — donnee-vo
- `DSLF 077 l.77-81` **[règle·neuf]** Pilgrimage of Stones — 12 sites à pied, sans chaussures, gibier chassé, sacrifice + bain de sang ; octroie Pure Soul définitivement — `absent` (le Talent `talents#ame-pure` existe ; la voie d'obtention non) — donnee-vo

### 078 - Ranger-Priest Career (2)
- `DSLF 078 l.5-51` **[carrière·neuf]** Ranger-Priest of Taal — Humain ; Initiate (Brass 2), Ranger-Priest (Brass 5), High Priest (Silver 4), Vice-Hierarch (Gold 1) ; Invoke (Taal) — `absent` (sonde : `pretre-rodeur` → 2 PNJ HCVM `creatures#pretre-rodeur-de-taal`, `haut-pretre-rodeur-de-taal`, pas de Carrière) — donnee-vo
- `DSLF 078 l.71-75` **[règle·modifie]** Curse of Taal — sur 151+ à la table Wrath of the Gods, esprit de bête sauf dépense de Fate Point — `absent` (sonde : `Courroux des dieux` → 0 dans `src/data`) — donnee-vo

### 079 - Miracles of Taal (8)
- `DSLF 079 l.5-11` **[miracle·neuf]** Auroch's Heart — Toucher, FB+3 rounds ; +FB SL aux Tests de Toughness — absent — donnee-vo
- `DSLF 079 l.13-19` **[miracle·neuf]** Earthshudder — FEL yards, zone, FB rounds ; Test Difficile (-10) Athletics sinon Prone, structures d10+SL — absent — donnee-vo
- `DSLF 079 l.21-26` **[miracle·neuf]** Nature's Repast — Toucher, permanent ; 6 repas, 4 jours sans test de famine — absent — donnee-vo
- `DSLF 079 l.27-34` **[miracle·neuf]** Pax of Taal — FEL yards, zone, FB rounds ; bêtes Int ≤25 calmées — absent — donnee-vo
- `DSLF 079 l.35-43` **[miracle·neuf]** Rending Paw — FB yards, FB rounds ; +20 Strength — absent — donnee-vo
- `DSLF 079 l.45-51` **[miracle·neuf]** River's Blessing — Soi, FEL rounds ; +4 SL Swim, vitesse pleine à la nage (eau douce) — absent — donnee-vo
- `DSLF 079 l.53-62` **[miracle·neuf]** Wild Wind — Soi, zone, FB rounds ; -2 SL WS/Agi, Test Difficile (-10) Toughness sinon Prone, pas de tir (hors poudre/artillerie) — absent — donnee-vo
- `DSLF 079 l.63-69` **[miracle·neuf]** Wilderness Way — SL du Pray = relances d'Endeavours de voyage (Planning/Travel/Camp) — `absent` ; dépend de DSLF 115-119 — donnee-vo

### 080 - Playing a Taalite (3)
- `DSLF 080 l.17-19` **[carrière·modifie]** Prêtre (LDB) de Taal — Compétences Initié : Athletics, Charm Animal, Cool, Endurance, Intuition, Lore (Theology), Outdoor Survival, Perception, Pray, Research — absent — donnee-vo
- `DSLF 080 l.39-41` **[carrière·modifie]** Nonne (Nun) de l'Ordre du Cerf blanc — Compétences Tier 1 : Art (Calligraphy), Charm Animal, Cool, Endurance, Entertain (Storyteller), Gossip, Heal, Lore (Theology), Outdoor Survival, Pray — absent — donnee-vo
- `DSLF 080 l.47-49` **[carrière·modifie]** Longshanks via Scout — Compétences au niveau Guide : Animal Care, Charm Animal, Climb, Endurance, Gossip, Lore (Local), Melee (Basic), Outdoor Survival, Perception, Ranged (Bow) — absent — donnee-vo
  (non retenus : ordres de Taal 069, sites 070, relations 074, Taal's Justice 071, fêtes 073, Knights of Taal's Fury 075 l.25-27, Ahalt 077 l.107-111 — narratif sans valeur.)

### 084 - Who Enforces the Law (5)
- `DSLF 084 l.13-33` **[règle·neuf]** Determining Watch Presence — 8 modificateurs (+1 ville, +1 quartier riche, +1 poste visible, +1 Crackdown/Riots ; -1 petite ville, -1 pauvre, -1 11h-5h ; -3 rookery) + table d10 (5 présences : délais 20 min … immédiat ; Tests opposés Perception/Stealth Very Hard (-30) … Average (+20)) — `absent` (sonde : `git grep -i "Watch Presence\|présence du Guet" src/data docs/raw` → 0) — donnee-vo
- `DSLF 084 l.37-41` **[règle·neuf]** Crimes and the Watch — Test Challenging (+0) Lore (Law) du Sergent pour décider si un acte est criminel — absent — donnee-vo
- `DSLF 084 l.45-48` **[règle·neuf]** Watch Patrols — 2-5 Watchmen + Sergent (6-10 en trouble) ; Citizens Vigilance Committee = Hooks (profil Racketeer) — absent — donnee-vo
- `DSLF 084 l.49-63` **[PNJ·neuf]** Watchman (Silver 1) — WS45 BS30 S40 T30 I30 Ag30 Dex30 Int35 WP40 Fel40 W14 ; Armour 1(4), Dagger +6, Sword +8 — `variante:creatures#homme-du-guet` (HCVM p.29 : CC40 F40 FM40 Soc40 B16, Armure tête 3, massue +8) — donnee-vo
- `DSLF 084 l.65-79` **[PNJ·neuf]** Watch Sergeant (Silver 3) — WS50 S45 I35 WP45 Fel45 W14 ; Armour 3(6) — `variante:creatures#sergent-du-guet` (HCVM p.30 : CC50 F50 I55 FM50 Soc50 B21) — donnee-vo

### 085-087 - Caught by the Watch / Noble Prisoners / Trial (6)
- `DSLF 085 l.7-11` **[règle·neuf]** Punitive Beatings (jusqu'à Critical Injury) / Spot Fines (saisie) / Arrested — absent — donnee-vo
- `DSLF 085 l.13-21` **[règle·neuf]** Liberating a Prisoner — poste du Guet : 6 cellules ; évadé déclaré Outlaw — absent — donnee-vo
- `DSLF 086 l.7-9` **[règle·modifie]** Traitement du Talent Noble Blood face au Guet (pas de beating/amende/arrestation, otage si ennemis) — `absent` (`talents#noblesse` LDB seul) — donnee-vo
- `DSLF 088 l.11` **[règle·neuf]** Rough Justice — Test Charm/Entertain (Acting)/Leadership pour clémence — absent — donnee-vo
- `DSLF 088 l.17-19` **[règle·neuf]** Fairer Hearings — Test Challenging (+0) Lore (Law) ; litigant 4 GC, Lore (Law) 55 ; Astounding sur les deux = acquittement — absent — donnee-vo
- `DSLF 090 l.5-47` **[table·neuf]** Typical Punishments (3 paliers Moderate/Serious/Heinous, ~25 peines chiffrées : amende 50 GC/200 GC, 5 Wounds de fouet, D10 années de travaux…) — absent — donnee-vo

### 091-094 - Crimes, Convictions, Gaol (6)
- `DSLF 091 l.7-85` **[table·neuf]** Crimes by Career (11 Carrières : Agitator, Charlatan, Fence, Forger, Grave Robber, Racketeer, Protagonist, Thief, Smuggler, Witch, Wrecker × Moderate/Serious/Heinous ; prêtres de dieux proscrits = Witchcraft l.77) — absent — donnee-vo
- `DSLF 092 l.9-17` **[règle·neuf]** Intervention of Patrons — Significant Favour (LDB p.198) ; Brunner / Gunna von Sperren / August Sternwachter comme patrons — absent — donnee-vo
- `DSLF 092 l.21-23` **[règle·neuf]** Passing the Time — 1 période de downtime par mois de peine — absent — donnee-vo
- `DSLF 093 l.5-33` **[règle·modifie]** Events in Gaol — effets des 14 Événements en prison (Crime Crackdown/Under Suspicion -1 SL, New Moon +1 SL, Riots +2 SL aux Gaol Break…) — absent — donnee-vo
- `DSLF 094 l.5-13` **[règle·modifie]** Endeavours in Gaol — Changing Career limité à 8 Carrières ; Training/Unusual Learning contre Major Favour ; Study a Mark — absent — donnee-vo
- `DSLF 095 l.5-27` **[activité·neuf]** Gaol Break — Test (Stealth/Sleight of Hand) 5 / 7 / 10 SL selon la gravité, en 5 Rounds ; évadé Outlaw ; prisons notoires : Rijker's Isle (Swim/Row/Sail -20), Mundsen Keep (gaoler = Watchman), Middenheim Mining Colony (Outdoor Survival -20) — absent — donnee-vo

### 096 - Bribery (3)
- `DSLF 096 l.9-11` **[règle·neuf]** Prix de corruption selon le Statut (Brass 2d10 pence/niveau ; Silver d10 shillings ; Gold 1 GC) — absent — donnee-vo
- `DSLF 096 l.13-18` **[table·neuf]** Willingness to Take a Bribe (d10 : Incorruptible / Pliable / Venal ; prix ×1, ×3, ×5 ou ×2, ×4, ×10) — absent — donnee-vo
- `DSLF 096 l.22-28` **[table·neuf]** Bribery Skill Test (SL : devine Integrity et Price / Integrity / rien / cible alertée) — absent — donnee-vo

### 097-100 - Outlaws (8)
- `DSLF 097 l.17` **[règle·neuf]** Outlaw returning — Test opposé Challenging (+0) Stealth/Perception chaque jour — absent — donnee-vo
- `DSLF 099 l.9` **[règle·neuf]** Ambush — Test opposé Perception/Stealth ; pièges de route Set Trap vs Ride/Drive ; +2 SL si repéré — absent — donnee-vo
- `DSLF 099 l.19-21` **[règle·neuf]** Robbery — Intimidate contre Cool ; bourse puis objet par SL ; PJ jamais volés (Fear) — absent — donnee-vo
- `DSLF 099 l.30-39` **[table·neuf]** Outlaw Income Endeavour Complications (d10, 7 résultats) — absent — donnee-vo
- `DSLF 099 l.43-51` **[règle·modifie]** Outlaw Chief (Tier 3) : bande ≥ 2 outlaws + chef ; camp de qualité +2 SL Leadership ; Strictures of Ranald (LDB p.208) comme base — `absent` (`careerLevels#hors-la-loi` : trapping « Bande de Hors-la-loi », `careerLevels.json:16341`, mais pas la condition d'accès) — donnee-vo
- `DSLF 100 l.5-6` **[règle·modifie]** Bandit King (Tier 4) : fiefdom ≥ 2 bandes + Lair — absent — donnee-vo
- `DSLF 100 l.21-34` **[table·neuf]** Outlaw Traits (d10 × 3 colonnes : Personality, Motive, Crime) — absent — donnee-vo
- `DSLF 100 l.70-81` **[table·neuf]** Outlaw Chief Traits (d10 × 3 colonnes : Reputation, Goal, Outlaw Band) — absent — donnee-vo
- `DSLF 100 l.36-50` **[PNJ·neuf]** Outlaw (Brass 2) — WS45 BS40 S40 T45 I30 Ag30 Dex30 Int35 WP30 Fel30 W15 ; Armour 3(7), Bow +7 — `variante:creatures#brigand` (HCVM p.165 : CC40 CT45 F40 E40 B15) — donnee-vo
- `DSLF 100 l.52-66` **[PNJ·neuf]** Outlaw Chief (Brass 4) — WS50 BS45 S45 T50 I35 W15 ; Armour 5(10) — `variante:creatures#chef-de-bande` (HCVM p.166 : CC50 CT55 F50 E55 I50 B18) — donnee-vo
  (non retenus : Wanted Pel of the Furdienst (récompense 100 GC en texte l.87, 150 GC en tête l.91), Red Gertrude 300 GC, Hans the Smith 40 GC, DSLF 100 l.83-111 — sans profil.)

### 102-105 - Bounty Hunters (7)
- `DSLF 102 l.19-27` **[règle·neuf]** Reward Conditions — vivant/mort, têtes intactes, rôle de pisteur — absent — donnee-vo
- `DSLF 103 l.5-9` **[règle·modifie]** Bounty Hunter career — Tier 2 requiert 1 mandat actif ; Tier 3 mandats sur réputation ; Tier 4 = General (guildes) — `absent` (`careerLevels#chasseur-de-primes` LDB) — donnee-vo
- `DSLF 104 l.7-13` **[règle·neuf]** Track — Bribery + Gossip (+2 SL après pot-de-vin), Gossip puis Track — absent — donnee-vo
- `DSLF 104 l.17-20` **[règle·neuf]** Capture — Intimidate opposé à Cool, Very Hard (-30) → Challenging (+0) si termes favorables ; Ranged (Entangling) — absent — donnee-vo
- `DSLF 104 l.26-29` **[règle·neuf]** Kill — tir ciblé -20 ou Careful Strike ; décapitation sans jet — absent — donnee-vo
- `DSLF 104 l.51-65` **[PNJ·neuf]** A Typical Bounty Hunter (Silver 3) — WS45 BS40 S30 T45 I30 Ag40 W12 ; Armour 1(5), Crossbow +9 — `absent` (`chasseur de primes` : Carrière seule, aucun PNJ) — donnee-vo
- `DSLF 104 l.69-90` **[table·neuf]** Random Warrants (d10 × 3 colonnes : Warrant Agent, Outlaw Crimes, Reward Conditions 5 à 80 GC) ; Challenging (+0) Gossip pour N mandats = SL — absent — donnee-vo
- `DSLF 105 l.51-69` **[PNJ·neuf]** Brunner (Bounty Hunter General) — WS63 BS57 S48 T57 I61 Ag35 Dex34 Int45 WP38 Fel26 W23, 2 Fate Points ; Armour 3(8) — `absent` (sonde : `brunner` → 0) — donnee-vo
- `DSLF 105 l.69` **[objet magique·neuf]** Drakesmalice (épée) — +1 Damage et Aflame quand Brunner la manie — `absent` (sonde : `drakesmalice` → 0) — donnee-vo
- `DSLF 105 l.25` **[règle·neuf]** Extra Warrants — Test Lore (Local) pour reconnaître Brunner, conseils de mandats refusés — absent — donnee-vo

### 106-112 - Pathfinding : cadre (5)
- `DSLF 107 l.7-15` **[règle·neuf]** Wilderness Travel — séquence Planning → Stages → Weather → Terrain → Travel Endeavours → Event → Camp Endeavours — `variante` (cadre EDOC p.32-35 : `activities` contexts `voyage`, `tables#temps-de-voyage`/`meteo-etape`) — vf:ennemi-dans-l-ombre-compagnon
- `DSLF 108 l.9-22` **[table·neuf]** Travel Stages and Distances (Movement 0-10 → yards/round, mph, milles par étape de 8 h : Hills/Plains 6,5…60 ; Forest 4,5…45 ; Wetland/Mountains 3…30) — `absent` (sonde : `temps-de-voyage`, `reseau-routier` = autres tables) — donnee-vo
- `DSLF 109-110 l.41-51` **[table·neuf]** Weather Table (d10, 4 colonnes Temperature/Precipitation/Visibility/Wind ; rangées 1, 2, 3–5, 6–8, 9–10, 11, **13**, 14+ : la rangée 12 manque au Source ; +2 printemps/automne, +4 hiver, +2 froid/altitude) — `variante` (`weather#weather`, `printemps…blizzard` : modèle EDOC Beau/Sec/Pluie/Neige) — vf:ennemi-dans-l-ombre-compagnon
- `DSLF 110 l.13-37,53-55` **[règle·neuf]** Effets météo : Hot (1 gal/j), Sweltering (2 gal/j, Challenging (+0) Endurance), Chilly, Bitter (gants -2 SL Dex), Precipitation (-1/-2/-3 SL), Mist/Fog/Thick Fog (-1/-2/-3 SL, Fimir +1/+2 Cool) — `variante` (`weather#*`, `water-exposure`) — vf:ennemi-dans-l-ombre-compagnon
- `DSLF 111 l.10,l.33` **[règle·neuf]** Planning : animaux = 4× l'eau d'un humain ; tente → Make Camp Average au lieu de Challenging — absent — donnee-vo

### 113-114 - Wilderness Travel Events & Sites (11)
- `DSLF 113 l.5` **[règle·neuf]** Événement si 1D10 ≥ 8 à chaque étape — `variante` (`tables#rencontres-de-voyage` / `peripeties-de-voyage` : LDB p.263) — vf:livre-de-base
- `DSLF 113 l.15-27` **[table·neuf]** Wilderness Travel Events 1 — Light Woodland/Hills/Plains (d10, 10 lignes) — absent — donnee-vo
- `DSLF 113 l.29-37` **[table·neuf]** Events 2 — Mountains (d10 ; Scree Slope, Blizzard, Beast Lair d10) — absent — donnee-vo
- `DSLF 113 l.39-47` **[table·neuf]** Events 3 — Deep Forest (d10 ; Bloodsedge Grove Damage 5, Spites, Giant Spiders) — absent — donnee-vo
- `DSLF 113 l.49-57` **[table·neuf]** Events 4 — Wetlands (d10 ; Quick Mud Extended 15 SL, Foul Air) — absent — donnee-vo
- `DSLF 113 l.33` **[maladie·neuf]** Mountain Sickness — Contraction Challenging (+0) Endurance ; durée tant que l'exposition ; Malaise, Nausea — `absent` (sonde : `mal des montagnes`, `altitude` → 0 ; `symptoms#malaise`, `nausee` existent) — donnee-vo
- `DSLF 113 l.53` **[maladie·neuf]** Swamp Fever — Contraction Challenging (+0) Endurance ; incubation 1d5 j, durée 1d10 j ; Malaise, Fever, Flux (Moderate) — `absent` (sonde : `fièvre des marais` → 0) — donnee-vo
- `DSLF 114 l.19-34` **[table·neuf]** Ruin Table (2D10, 9 lignes : Witch's Lair, Trading Post, Frontier Outpost, Snotlings, Rubble, Sound Structure +5 Make Camp, Bandit Camp, Trolls, Wizard's Tower) — absent — donnee-vo
- `DSLF 114 l.54-62` **[table·neuf]** Monolith Table (d10 : Simple Marker, Beastman Herdstone, Ogham Circle, Elven Waystone, Grave Marker, Orc Totem ; +1 SL Casting/Channelling à 20 yards) — `absent` (sonde : `Cercle d'oghams` → `arcane-phenomena.json:689`, phénomène VDM distinct ; `Menhir` → `props.json:1693`) — donnee-vo
- `DSLF 114 l.48-76` **[table·neuf]** Ancient Tomb (tombe 3 yds × 10 yds carrés ; Table d10 × 5 colonnes : Entrance/Inhabitants/Loot/Features, portes Pick Lock 4-5 SL, Toughness 50-60, Wounds 20-25 ; Yellow Mould, Rockfall Trap…) — absent — donnee-vo

### 115-119 - Journey Endeavours (15)
- `DSLF 115 l.15-35` **[activité·neuf]** Planning Endeavour — Challenging (+0) Outdoor Survival/Research, SL → relance d'événement ou de test — `absent` (`activities#planification` = AA Annexe II, autre objet) — donnee-vo
- `DSLF 116 l.7,l.14` **[règle·neuf]** Travel + Camp Endeavour dans la même étape : Test Hard (-20) Endurance ou Fatigued ; deux Endeavours jumelés (Map+Navigate, 2 parmi Water/Hunt/Forage/Scout) à -1 SL — `variante` (EDOC p.34 : échec = Exténué) — vf:ennemi-dans-l-ombre-compagnon
- `DSLF 117 l.9-16` **[table·neuf]** List of Common Shortfalls (Food, Cooked Food, Adequate Shelter, Water, Rest) — absent — donnee-vo
- `DSLF 117 l.22-30` **[table·neuf]** Terrain Table (6 terrains × Navigation/Water/Foraging/Hunt-Fish/Make Camp/Watch : ±1-2 SL) — absent — donnee-vo
- `DSLF 118 l.5-7` **[activité·neuf]** Forage — Challenging (+0) Outdoor Survival/Lore (Herbs) ; 1 jour de nourriture/SL ; Fumble = Poisoned — `variante:activities#approvisionnement` (EDOC p.34 : Intermédiaire (+0) Survie en extérieur, page 131 LDB) — vf:ennemi-dans-l-ombre-compagnon
- `DSLF 118 l.9-11` **[activité·neuf]** Haste — double la distance, Challenging (+0) Endurance ou Fatigued — absent — donnee-vo
- `DSLF 118 l.13-19` **[activité·neuf]** Hunt/Fish — Challenging (+0) Outdoor Survival, 2 personnes/jour par SL — `variante:activities#approvisionnement` (chasse/pièges fusionnés dans l'EDOC) — vf:ennemi-dans-l-ombre-compagnon
- `DSLF 118 l.21-52` **[activité·neuf]** Navigate — Challenging (+0) Navigation ; table de 11 facteurs (+3 SL familier, -3 Lost…) et 4 issues (raccourci à +3 SL, égaré à -3) — absent — donnee-vo
- `DSLF 118 l.54-58` **[activité·neuf]** Map — Average (+20) Trade (Cartography) ou Challenging (+0) Art (Drawing) ; +1 SL à l'étape suivante ; vente 3 shillings par étape — `variante:activities#etablir-cartes` (EDOC p.34 : Test étendu, 2 DR/étape) — vf:ennemi-dans-l-ombre-compagnon
- `DSLF 118 l.60-62` **[activité·neuf]** Scout — Challenging (+0) Perception ; alerte sur les événements ; évitement +2 étapes — absent — donnee-vo
- `DSLF 118 l.64-66` **[activité·neuf]** Track — Average (+20) Tracking, opposé Stealth (Rural) — absent — donnee-vo
- `DSLF 118 l.68-70` **[activité·neuf]** Water — Challenging (+0) Outdoor Survival ; eau contaminée = Bloody Flux — `variante:activities#approvisionnement` — vf:ennemi-dans-l-ombre-compagnon
- `DSLF 119 l.5-21` **[activité·neuf]** Cook (+ Cooking Critical Failure Table d10, 6 lignes) — Average (+20) Trade (Cook) / Challenging (+0) Outdoor Survival ; sans cuisson, Galloping Trots — absent — donnee-vo
- `DSLF 119 l.23-27` **[activité·neuf]** Journal — Read/Write, Average (+20) Art (Writing) — absent — donnee-vo
- `DSLF 119 l.29-35` **[activité·neuf]** Make Camp — Challenging (+0) Outdoor Survival ; sommeil Challenging au lieu d'Average — `variante:activities#monter-camp` (EDOC p.35 : Survie ou Guérison Intermédiaire) — vf:ennemi-dans-l-ombre-compagnon
- `DSLF 119 l.37-41` **[activité·neuf]** Recuperate — retire Fatigued si pas d'effort — `variante:activities#recuperer` (EDOC p.35) — vf:ennemi-dans-l-ombre-compagnon
- `DSLF 119 l.43-49` **[activité·neuf]** Trap — Challenging (+0) Set Trap ; 1 personne/jour par SL — `variante:activities#approvisionnement` — vf:ennemi-dans-l-ombre-compagnon
- `DSLF 119 l.51-55` **[activité·neuf]** Watch — veille ; +1 Fatigued ; ≤ 3 h = repos ; Average (+20) Willpower — `variante:activities#rester-aux-aguets` (EDOC : Perception Intermédiaire, pas surpris) — vf:ennemi-dans-l-ombre-compagnon

### 120 - Muleskinner Career (1)
- `DSLF 120 l.5-59` **[carrière·neuf]** Muleskinner (Muletier) — Nain/Halfling/Humain ; Driver (Brass 4), Muleskinner (Silver 2), Caravan Guide (Silver 4), Caravan Master (Gold 1) — `absent` (sonde : `git grep -i "muletier\|muleskinner\|mulet" src/data projets` → 0 utile) — donnee-vo

### 121-127 - Hunter and Hunted (14)
- `DSLF 121 l.11-17` **[règle·neuf]** Hunting as Endeavour — Travel Endeavour (gibier facile) ou General Endeavour (3 Tests cumulatifs) ; aide des chiens/faucons — absent — donnee-vo
- `DSLF 124 l.7-22` **[table·neuf]** The Value of Game (13 espèces : jours de nourriture, usages, prix 3d … 1 GC 10/–) — absent — donnee-vo
- `DSLF 124 l.30-39` **[table·neuf]** Hunting Considerations (terrain, Difficulté Challenging (+0) à Very Hard (-30)) — absent — donnee-vo
- `DSLF 125 l.5-16` **[objet·neuf]** Hunter's Garb — 15/–, Enc 2, Rare ; +2 SL Stealth dans le terrain adapté — `absent` (sonde : `tenue de chasseur\|garb` → 0) — donnee-vo
- `DSLF 125 l.5-12` **[objet·neuf]** Prix des animaux : Hochland Lockhund 2 GC, Nordlander Bamse 4 GC, Grootscher Marsh Hound 5 GC (Common/Scarce/Scarce), Dove Hawk 10 GC Enc 1 Rare, Arabyan Redhawk 25 GC Enc 1 Exotic — `absent` (sonde : `lockhund`, `bamse`, `faucon`/`rapace` → `creatures#faucon` bestiaire non officiel p.25, `faucon-des-montagnes-grises` zoo p.62 : autres entités) — donnee-vo
- `DSLF 126 l.13-19` **[créature·neuf]** Hochland Lockhund — M4 WS30 S20 T30 I35 Ag25 Int15 WP10 Fel15 W5 ; Size (Small), Tracker, Weapon +5 — `absent` (`creatures#chien-de-chasse` HCVM p.181 = autre chien) — donnee-vo
- `DSLF 126 l.23-31` **[créature·neuf]** Nordlander Bamse — M5 WS25 S20 T20 I30 Int12 Fel20 W6 ; Size (Small) — absent — donnee-vo
- `DSLF 126 l.33-41` **[créature·neuf]** Grootscher Marsh Hound — M4 WS30 S30 T30 I35 Ag15 W10 ; Size (Average), Weapon +6 — absent — donnee-vo
- `DSLF 126 l.43-61` **[trait·neuf]** Hunting Traits des chiens : Trained (Broken) puis Dig, Heel, Hunt, Point, Round, Track (1 h + Test Difficile (-10) Animal Training ; Average (+20)/Challenging (+0)) — `absent` (sonde : `traits.json` Dressé : guerre, magie, dompte, monture, garde, rapporteur, revenir-a-la-maison, cavalerie-de-choc, divertir, trait ; les noms Dig/Heel/Hunt/Point/Round/Track figurent seulement dans la liste « Optional » des statblocks DSLF) — donnee-vo
- `DSLF 127 l.13-20` **[créature·neuf]** Dove Hawk — M2 WS35 S15 T25 I25 Ag35 Int10 WP20 Fel5 W6 ; Fly 100, Size (Small) — absent — donnee-vo
- `DSLF 127 l.22-29` **[créature·neuf]** Arabyan Redhawk — M2 WS40 S22 T35 I30 Ag30 Int12 WP30 Fel5 W8 ; Fly 80 — absent — donnee-vo
- `DSLF 127 l.31-43` **[trait·neuf]** Hunting Traits des faucons : Trained (Broken) puis Hunt, Circle, Return (3 h, Test Hard (-20) Animal Training ; l.33 écrit « dog » pour hawk) — absent — donnee-vo
  (non retenus : DSLF 122-123, 128-130 — gibier, trophées, Hunting Lodges, Typical Hunting Lodge, noble hunt : narratif ; Wulfhart / Amber Bow 125 l.18-28 : récit sans profil.)

### 131-132 - Gamekeeper / Poacher (2)
- `DSLF 131 l.5-63` **[carrière·neuf]** Gamekeeper (Garde-chasse) — Nain/Halfling/Humain/Elfe sylvain ; Underkeeper (Brass 4), Gamekeeper (Silver 1), Head Gamekeeper (Silver 2), Master Gamekeeper (Silver 4) — `absent` (sonde : `garde-chasse\|gardechasse` → 0 ; `gardechamps` = Carrière distincte) — donnee-vo
- `DSLF 132 l.5-59` **[carrière·neuf]** Poacher (Braconnier) — mêmes espèces ; Scrumper (Brass 2), Poacher (Brass 4), Master Poacher (Silver 1), Champion Poacher (Silver 4) — `absent` (sonde : `braconn` → 0 utile) — donnee-vo

---

### Hors périmètre / non couvert

- **Non lus** : 00 Index, 001 Cover, 002 Credits, 003 Contents, 133 Index, 134 Advertisements (méta, aucune entité). 005-008 : lus ; récit, sectes (Crooked Fingers, Crosses, Brotherhood, Charcoal Troupes, Chosen Lords, Humble Ones), relations, personnalités (Titus Jemar, Felix Mann, Guntar the Swift, Wyssan, von Kleptor, Kauters, White Raven, Count Jager) — aucune valeur mécanique ; Wyssan's Weighted Dice (DSLF 009 l.17) est cité sans valeur. 010-011 (temples, sanctuaires) lus : aucun chiffre. 025, 033, 036, 043, 051, 055, 056 (intro), 057, 064, 065, 069-075, 081-083, 087 (texte), 089, 097 (texte), 098, 101, 106, 109, 112, 122-123, 128-130 : lus, narratifs ou renvois sans valeur propre.
- **Lus avec troncature d'affichage** (lignes coupées à 600-1 300 caractères, fin de ligne non vue) : 007-013, 008 l.15, 009 l.9/23, 074 l.5-9, 029-030, 035, 041, 050-055 (lignes longues de tableaux), 060, 084, 099-100, 113-114 — aucune valeur chiffrée n'a été extraite d'une ligne tronquée sans relecture.
- **Non comparé aux valeurs exactes** : les PNJ HCVM homonymes (comparaison sur les Caractéristiques seulement, pas sur les Compétences/Talents) ; `trappings#bombe-fumigene` (LRCC) ; les Activités EDOC de voyage (seuls Difficulté et résolution de tête comparées) ; `tables#rencontres-de-voyage` (non ouverte).
- **Non sondé dans le corpus VF** : livre HCVM (`guide-frenchy`) absent de `Source/` ; son contenu n'est connu que par `src/data` (`source.book = guide-frenchy`). Le CRB 5e (`Source/Warhammer Fantasy Roleplay 5e Core Rulebook/`) a seulement été balayé par `grep -rl` pour 19 termes (Bounty Hunter, Poacher, Forger… présents comme Carrières) ; sa version éventuelle des règles de voyage/lois n'a pas été comparée.
- **`docs/primitives.md`** : non consulté (inventaire de données, pas de conception).
- **Défauts du Source relevés** (hors dépôt) : DSLF 023 l.9 « A Suitable Stooge » pour « A Suitable Sucker » (022 l.5) ; DSLF 024 l.53 intitulé « Trickster-Priests » pour la liste du Protecteur ; DSLF 053 l.15-16 deux lignes 34–39 ; DSLF 062 l.19 W 196 ; DSLF 110 rang 12 absent ; DSLF 118 « Tracking » vs compétence Track ; DSLF 127 l.33 « dog » pour hawk ; DSLF 100 l.87/91 récompense 100 GC / 150 GC ; DSLF 030 l.25/l.84 Telescopic Pole / Stick ; DSLF 030 l.22,l.26 Thin Jimmy sans description.
