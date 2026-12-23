# Inventaire de complétude — 32 suppléments VO hors registre

Ticket: #7469

> Artefact DATÉ 2026-12-22 — inventaire par TYPE d'entité de `docs/ajouter-un-livre-source.md` § 5, un agent par livre ou groupe de livres, réconcilié contre `src/data/` et `projets/`. Lu sur l'ancien texte extrait, puis valeurs douteuses reprises sur les textes relus au PDF (dépôt privé `MyEdO/ubersreik-prototype`, `livres/`) : une valeur se saisit depuis ces textes. Se supprime quand #7469 est soldé.

La VF garde la priorité : une entité qu'un livre VF porte se réconcilie avec sa version VF. *Temple of Spite* et *Sylvania* (2026) sont en 5e édition, leurs crédits le disent ; les autres sont en 4e. Le jeu laisse choisir l'édition (#1816) : une valeur de 5e n'efface jamais celle de 4e, elle s'y ajoute sous son édition.

## Décisions par livre

| Livre | Disposition | Ce qu'il fournit |
|---|---|---|
| High Elf Player's Guide (HEPG) | registre | yenlui (nommé par CRB 048 l.35-37), obsessions et rêves, elfes anciens, Haute Magie, prêtres elfes, danse de l'épée, intrigue ; carrières, origines, sorts, navires, armurerie |
| Dwarf Player's Guide (DPG) | registre | forge runique (#7464), Rancunes, Longue Barbe, aéronefs (à rapprocher de #7421), plongée ; carrières, origines, artillerie |
| Salzenmund (SALZ) | registre (#5400) | mine (#7472), contrebande (#7473) ; carrière de contrebandier terrestre, esprits du Laurelorn, masques norses |
| Lords of Stone and Steel (LSS) | registre | exploration souterraine, intégrité des tunnels, creusement, brassage, tatouages de Grimnir |
| Temple of Spite (TOS, 5e) | registre | magie noire elfique, Dons de Khaine, navire tiré par une bête ; bestiaire, sorts et équipement elfes noirs |
| Sea Wardens of Cothique (SWC) | registre | char de guerre en combat ; Kraken, phénix, Scions de Mathlann, deux aménagements navals |
| Taverns of the Old World (TAV) | registre | générateur de taverne ; personnel, boissons et chères |
| Blood and Bramble (BAB) | registre | 24 sorts de Magie naturelle et de Sorcellerie |
| Hirelings of the Old World (HOW) | registre | Activité déléguée à un mercenaire ; tarifs, 7 profils |
| GM Screen, GM Screen Booklet (GMS, GMB) | registre | Statut d'un lieu, mort héroïque, Motivations ruineuses |
| The Emperor's Wrath (EW) | registre | tank à vapeur |
| Patrons I et II (POW1, POW2), Corsairs (CCF), Night Parade (TNP), Warband of Bayl (WBM), Forest of Hate (FOH) | registre, donnée seule | créatures, objets, une maladie, des herbes |
| Ubersreik Adventures III, Feast of Blood, Skarok and a Hard Place, Skeleton Crew, Spirit of Mondstille | scénario, quelques données | une à quatre entrées réutilisables chacun |
| No Strings Attached, One Shots of the Reikland, Shrines of Sigmar, Adventures Afoot in the Reikland! | scénario seul | *Adventures Afoot* a une jumelle VF (*Aventures dans le Reikland*, #5520) |
| Sylvania - The Cursed County (SYL, 5e) | registre, donnée seule | cinq créatures génériques, deux armes, deux bateaux, gazetteer, tables de voyage, culte de Bylorak |
| Reikland Miscellanea (RM) | rien à saisir | recueil des livrets ci-dessus : 93 à 99 % de chaque chapitre s'y retrouve |
| Something Knocking, The Cluster-Eye Tribe, Conversion Tables, GM Screen Individual Pages | rien à prendre | doublon de la VF (`ce-qui-frappe`), de *Tribes and Tribulations*, ou outil de conversion |

## Systèmes à prendre

Presque tous les projets profitent de presque tous ces systèmes (utilisateur, 2026-12-22) : chacun se code au noyau, sans nom de lieu ni de projet, et tout projet le pose avec ses valeurs. « Relu » : passage lu au texte par l'orchestrateur ; sinon, constat de l'agent, à confirmer à la conception. L'ordre et les tickets se décident après l'extraction.

| Système | Source | Relu |
|---|---|---|
| Contrebande (#7473) | SALZ 18 | oui |
| Mine (#7472) | SALZ 16 | oui |
| Générateur de taverne : rang, nom, personnel, boissons, événements | TAV 04-25 | en partie |
| Statut d'un lieu : Préjugé ou Animosité selon l'écart de Statut, Groupe social du lieu | GMB 08 l.189-207 | oui |
| Activité confiée à un mercenaire pendant que le groupe est ailleurs | HOW 01 l.15-19 | oui |
| Intrigue : persuasion par étapes, leviers, complications, réputation | HEPG 50-51, SWC | non |
| Exploration souterraine par Étapes, état et effondrement des tunnels | LSS 01 l.1332-1572 | en partie |
| Creuser un tunnel pendant l'intermède | LSS 01 l.1695-1716 | non |
| Brasser sa bière | LSS 01 l.1718-1733 | non |
| Rancunes naines, qui donnent des PX | DPG 03 l.1308-1392 | non |
| Forge runique (#7464) | DPG 05 | non |
| Yenlui, obsessions et rêves, elfes anciens | HEPG 15-19 | en partie |
| Haute Magie et prêtres elfes | HEPG 33-46 | non |
| Danse de l'épée | HEPG 28-29 | non |
| Magie noire elfique, Dons de Khaine | TOS 27-29 | non |
| Char de guerre en combat | SWC 04 | en partie |
| Aéronefs | DPG 04 l.608-714 | non |
| Tank à vapeur | EW, annexe | non |
| Navire tiré par une bête, plongée et torpilles | TOS 24, DPG 04 l.825-897 | non |
| Mort héroïque : le souvenir donne +20 aux Tests de Psychologie | GMB 07 l.15-18 | oui |

## Conflits entre livres

- **CCF (4e) et TOS (5e)** donnent des valeurs différentes pour le corsaire, la sorcière et deux sorts : chacun vaut dans son édition.
- **SWC (4e) et TOS (5e)** diffèrent sur le Dark Venom et le Toucher de Khaine : chacun vaut dans son édition.
- **RM (2023) et ses livrets** diffèrent sur le fléau-encensoir, la Momie des tourbières et le profil de Kurgorn, écarts imprimés dans les deux PDF : RM, édition révisée, fait foi.

## Reclassé à la relecture

- Attitude des PNJ de *Skeleton Crew* (SKC 02 l.5-13) : tableau de suivi propre à cette aventure → scénario.
- Troupe alliée jouée en bloc de *Skarok* (SHP 01 l.290-355) : « one option » d'accélération → règle optionnelle possible, sans priorité ; le combat de masse d'ADE II existe déjà.

## Manques VF trouvés en chemin

- 14 des 16 armes et munitions des tables d'ADE I 08 (naines, éonires, halflings) ne sont pas au catalogue ; #743, fermé par renvoi à #2998, en porte le détail. Elles se saisissent avant leurs variantes de DPG.
- Le gromril de LRCC 71 attend sa forme (#5934).
- « Passer commande » et « Faites-moi une faveur » (LDB 23) n'existent au catalogue qu'en 5e.
- La Pourriture de Nurgle est définie en VF (LRCC 65 l.55-84) : #3040 corrigé.
- La bière porte une Difficulté maison Intermédiaire ; TAV 16 l.11 la donne Accessible (+20).

## Sans PDF

*The Warband of Bayl of Many Eyes* (WBM) : son PDF n'est pas sur le poste, ses lignes « à relire au PDF » le restent.

# Relevés par livre

Classement de chaque ligne : `present`, `variante`, `systeme-manquant`, `donnee-vo`, `scenario`.

## Inventaire VO — lot hauts-elfes : High Elf Player's Guide (HEPG)

**Disposition proposée : registre** (`books.json`, VO, `Source/High Elf Player's Guide`). 53 fichiers, 4 343 lignes lues en entier.
CRB 5e y renvoie nommément pour le yenlui (`CRB 048 l.35-37`, VÉRIFIÉ).
**Apporte** : 9 carrières complètes (dont 4 de lanceurs), ~22 adaptations de carrières, 10 origines haut-elfes (9 royaumes + Elfe des mers),
la Haute Magie complétée (Lustria n'en a que le socle : 4 sorts communs, `Blessed by Isha`, `High Magic`), 16 sorts de Haute Magie (4 déjà saisis),
14 sorts elfiques, 32 sorts de prêtres, navires elfiques, armurerie et marché d'Ulthuan, 15 dieux absents de `gods.json`.
**N'apporte pas** : aucun profil chiffré de créature ni de PNJ.

**Systèmes manquants** (aucun dans `src/engine` ; `docs/raw` : yenlui seulement en `5e/activites.md`, Qhaysh seulement en lore `4e/magie.md`) :
1. Yenlui (ch.15) — état spirituel à 3 valeurs, malus de DR par âge ; le joueur elfe y gagne un arbitrage de conduite et la clé de la surincantation des prêtres.
2. Obsessions et Rêves (ch.16-17) — réussite ou échec choisi d'un Test de Psychologie 1×/séance, −2 DR ; +1 DR quand le rêve s'accomplit.
3. Elfes anciens (ch.19) — carrières antérieures, augmentations en plus, Fardeaux.
4. Sang d'Aenarion (ch.18) — Destin +1, prodige, folie de Khaine.
5. Haute Magie avancée (ch.33-40) — Focalisation (Qhaysh), Épuisement magique, runes Cadai, coût en PX, sorts arcaniques multi-vents.
6. Cinquième niveau de carrière (ch.37) — 5 échelons pour Mage, Smith-priest, Storm Weaver, Loremaster (les trois derniers : niveaux 3-5).
7. Prêtres elfes (ch.43-46) — carrières entrées depuis Mage, sacrifices, préceptes, méditations.
8. Danse de l'épée (ch.28-29) — 10 techniques lancées par Test de Corps à corps (Deux mains).
9. Intrigue (ch.50-51) — Test de persuasion par complexité, leviers, complications ; utilisable hors Ulthuan (le livre écarte PDT, qui a ses règles).

Classement : un par ligne, après `→`. `VÉRIFIÉ` = sonde `git grep`/`jq` sur `src/data` ; les équivalences de noms FR non trouvées restent SUPPOSÉES absentes.

### Chapitre par chapitre

#### 00-07 — récit, société, avant-postes
- `HEPG 00-01` index et introduction : récit → scenario
- `HEPG 02 l.9-297` mythe, histoire, événements datés : récit → scenario
- `HEPG 02 l.49-62` **[règle·neuf]** Calendrier elfique — 400 jours, 4 saisons de 100 jours (Pluie, Soleil, Tempête, Givre) ; date règne/année/saison/jour ; XI = Finubar (2163 IC) → donnee-vo (`calendar*.json` : impérial seul)
- `HEPG 03 l.8-84` société, royaumes intérieurs/extérieurs : récit → scenario
- `HEPG 04 l.8-84` éducation, Ascension, Phoenix Court (3 amorces d'aventure) : récit → scenario
- `HEPG 05 l.8-28` Druchii, guerre secrète : récit → scenario
- `HEPG 06 l.8-82` attitudes envers les espèces, armées : récit → scenario
- `HEPG 07 l.10-28` 12 avant-postes (Citadel of Dusk, Ithel Oriour, Fortress of Dawn, Tor Elasor, Tower of Stars, Tor Elithis, Tower of the Sun, City of Spires, Arnheim, Tower of the Rising Sun…) sans valeur chiffrée ; Citadel = `naval-ports#citadelle-du-crepuscule` → scenario

#### 08 — Armurerie
- `HEPG 08 l.8-24` **[règle·neuf]** Marché elfique — tout objet non consommable : Durable 1 et Fine 1 au minimum ; 1 Dragon = 12 CO → donnee-vo
- `HEPG 08 l.17-22` **[règle·neuf]** Disponibilité *Unique* — Difficulté comme Exotique ; matière = 1/4 du prix en Ulthuan → donnee-vo (`disponibilite.json` sans « unique »)
- `HEPG 08 l.29` **[arme·republie]** Sword — 4 CO, +BF+4, Durable 1, Fine → variante:trappings#epee (Atouts)
- `HEPG 08 l.30` **[arme·republie]** Dagger — 3 CO 4/–, +BF+2, Durable 1, Fine → variante:trappings#dague (prix, Atouts)
- `HEPG 08 l.31-33` **[arme·republie]** Shield — 8 CO, +BF+2, Shield 2, Defensive, Durable 1, Fine 1 → variante:trappings#bouclier (prix, Atouts)
- `HEPG 08 l.35-37` **[arme·republie]** Lance — 4 CO, +BF+6, Impact, Impale, Durable 1, Fine 1 → variante:trappings#lance-de-cavalerie (prix, Atouts)
- `HEPG 08 l.39-41` **[arme·republie]** Halberd — 8 CO, +BF+4 → variante:trappings#hallebarde (prix, Atouts)
- `HEPG 08 l.42` **[arme·republie]** Spear — 3 CO, +BF+4 → variante:trappings#lance (prix, Atouts)
- `HEPG 08 l.44-46` **[arme·republie]** Great Axe — 16 CO, +BF+6 → variante:trappings#grande-hache (prix, Atouts)
- `HEPG 08 l.48-55` **[arme·neuf]** Greatsword of Hoeth — 2000 CO, Enc 2, Unique, Longue, +BF+6, Damaging, Durable 3, Fine 3, Hack ; requise pour la Danse de l'épée → donnee-vo (sonde `hoeth|grande épée`) (p. 33)
- `HEPG 08 l.62-63` **[armure·neuf]** Ithilmar Breastplate — 1280 CO, Enc 1, PA 2, Durable 2, Fine 2, Impenetrable, Weakpoints → donnee-vo (`ithilmar` : aucune pièce dans `trappings.json`)
- `HEPG 08 l.64` **[armure·neuf]** Ithilmar Open Helm — 256 CO, Enc 0, −10 Perception, Tête 2, Partial → donnee-vo
- `HEPG 08 l.65-66` **[armure·neuf]** Ithilmar Bracers — 1024 CO, Enc 1, Bras 2 → donnee-vo
- `HEPG 08 l.67-69` **[armure·neuf]** Ithilmar Plate Leggings — 1280 CO, Enc 1, −10 Discrétion, Jambes 2 → donnee-vo
- `HEPG 08 l.71-72` **[armure·neuf]** Ithilmar Helm — 384 CO, Enc 0, −20 Perception, Tête 2 → donnee-vo
- `HEPG 08 l.73-75` **[armure·neuf]** Ithiltaen Helm — 1536 CO, Enc 0, −20 Perception, Durable 2, Fine 4 ; case PA imprimée vide (p. 34) → donnee-vo
- `HEPG 08 l.77-78` **[armure·neuf]** Dragon Armour Breastplate — 10240 CO, Enc 3, Corps 2, Durable 3 → donnee-vo (sonde `armure (de )?dragon` : rien)
- `HEPG 08 l.79` **[armure·neuf]** Dragon Open Helm — 2048 CO, Enc 1 → donnee-vo
- `HEPG 08 l.80-81` **[armure·neuf]** Dragon Bracers — 8192 CO, Enc 3 → donnee-vo
- `HEPG 08 l.82-84` **[armure·neuf]** Dragon Plate Leggings — 10240 CO, Enc 3 → donnee-vo
- `HEPG 08 l.85-87` **[armure·neuf]** Dragon Helm — 3072 CO, Enc 2 → donnee-vo
- `HEPG 08 l.89,111` **[armure·neuf]** White Lion Cloak — 20 CO, Enc 2, Exotique, Corps 2, Fine 2, Partial → donnee-vo (sonde `lion blanc|white lion` : rien)
- `HEPG 08 l.91-99` **[règle·republie]** Ithilmar — prix ×128, Enc min. 1 quand la pièce est transportée sans être portée (p. 34), Plate = −10 Discrétion ; le métal existe en VF (ADE II `04 l.339-347`) sans prix → donnee-vo
- `HEPG 08 l.101-120` **[qualité·neuf]** Dragon Armour — pas d'En flammes sur la localisation ; contre chaleur : PA ignorée interdite, PA ×2 ; prix ×1024 → donnee-vo
- `HEPG 08 l.114-116` **[objet·republie]** Combs — sans prix → present:trappings#peigne
- `HEPG 08 l.131` **[table·modifie]** Herbes en Ulthuan — Black Lotus 10 CO, Moonflower 7 CO, Digestive Tonic 1/–, Earth Root 1 CO, Faxtoryll 5/–, Healing Draught 4/–, Poultice 5/–, Nightshade 1 CO, Salwort 4/–, Vitality 6/– → variante:trappings#lotus-noir (prix et disponibilités, aussi `fleur-de-lune`, `tonique-digestif`, `racine-de-terre`, `faxtoryll`, `potion-de-guerison`, `cataplasme-de-guerison`, `belladone`, `soude-commune`, `potion-de-vitalite` ; p. 36)
- `HEPG 08 l.138,143-145` **[objet·neuf]** Heartleaf — 1 CO, Exotique ; Dragon −1 Exténué, attire son attention → donnee-vo (sonde : rien)
- `HEPG 08 l.139,147-151` **[objet·neuf]** Narinocha Wine — 6/–, Limitée (*Scarce*, p. 36) ; Résistance à l'alcool +0 → donnee-vo
- `HEPG 08 l.151` **[table·neuf]** Effets du Narinocha 1d10 (6 entrées, yenlui / Perception) (p. 36) → donnee-vo
- `HEPG 08 l.140,153` **[objet·neuf]** Sunroot Extract — 2 CO, 10 doses, +20 contre les maladies 1 semaine → donnee-vo
- `HEPG 08 l.141,155-165` **[objet·neuf]** Viridescent Palliative — 1 CO, 12 h : pas de Frénésie, yenlui Équilibré, relance Peur/Terreur → donnee-vo
- `HEPG 08 l.173` **[objet magique·neuf]** Aethyrolabe — 350 CO, Savoir (Magie) +0 / −20 → donnee-vo (sonde : rien)
- `HEPG 08 l.175` **[objet magique·neuf]** Flamespyre Phoenix Feather — 300 CO, éclaire comme lanterne 1 an → donnee-vo
- `HEPG 08 l.177` **[objet magique·neuf]** Frostheart Phoenix Feather — 400 CO, éclaire comme bougie, réfrigère → donnee-vo
- `HEPG 08 l.181` **[objet magique·neuf]** Staff of Nightelm — 500 CO, Magic Resistance 3 contre domaines noirs → donnee-vo
- `HEPG 08 l.183` **[objet magique·neuf]** Staff of the Eternal Grove — 350 CO, Artisanat −4 DR, armes Durable 4 → donnee-vo
- `HEPG 08 l.185` **[objet magique·neuf]** Wayshard — 700 CO, Prière +0 pour situer une pierre → donnee-vo (la pierre gardienne existe ; l'éclat portable non)

#### 09-13 — Flotte, commerce, dragons
- `HEPG 09 l.8-24` maintien de l'ordre : récit → scenario
- `HEPG 10 l.10-34` flotte, amiraux (Aislinn, Yrellian) : récit → scenario
- `HEPG 10 l.41,63-68` **[navire·neuf]** Dragonship — équipage 80, voile 12(30), Man +2DR, Taille 55, E 75, B 260, port 600, Armoured, Flying Jib, Dragonblade Ram → donnee-vo (`vehicles.json` : aucun navire elfique)
- `HEPG 10 l.42,57-58` **[navire·neuf]** Eagleship — 45, 12(15), +2DR, 45, 75, 175, 350 → donnee-vo
- `HEPG 10 l.43,60-61` **[navire·modifie]** Hawkship — 20, 10(10), +3DR, 35, 65, 110, 100 ; diffère de `Lustria 38 l.46-54` (18, M9(C5), +2DR, Taille 20, E45, B120, port 150), non saisi → donnee-vo
- `HEPG 10 l.44,66` **[navire·neuf]** Bloodhawk — 18, 11(8), +3DR, 30, 60, 90, 75, Flying Jib → donnee-vo
- `HEPG 10 l.45,70-71` **[navire·neuf]** Falcon — 15, 9(8), +2DR, 25, 55, 80, 50 → donnee-vo
- `HEPG 10 l.47-53` **[table·neuf]** Allures 11 et 12 (complète MDG p.104) (p. 40) → donnee-vo
- `HEPG 10 l.49-50` **[trait·neuf]** Dragonblade Ram — 15 PA en collision frontale, +20 BE → donnee-vo (sonde `éperon|proue` dans `naval-traits.json` : rien d'équivalent)
- `HEPG 10 l.55` **[arme·republie]** Eagle Claw Bolt Thrower — portée 150, +13, Accurate ou Volley 6, Crewed 2, Reload 3 ; mêmes valeurs que `Lustria 38 l.39-44` (non saisi) ; MDG `09 l.134` la nomme « baliste Rapace » sans valeurs → donnee-vo (`siege-engines#baliste` = autre profil, +12)
- `HEPG 11 l.8-24` commerce, traité de Marienburg : récit → scenario
- `HEPG 12 l.8-16` maisons marchandes : récit → scenario
- `HEPG 12 l.19,22-23` **[navire·neuf]** Albatross — 75, 10(30), +1DR, 50, 65, 200, 700 → donnee-vo
- `HEPG 12 l.19,25-26` **[navire·neuf]** Golden Eagle — 20, 8(10), +1DR, 40, 65, 150, 450 → donnee-vo
- `HEPG 12 l.19,28-29` **[navire·neuf]** Razorbill — 4, 6(2), +1DR, 20, 40, 65, 50 → donnee-vo
- `HEPG 13 l.8-30` dragons, princes, chants d'éveil (1 amorce) : récit → scenario

#### 14-19 — Personnage, yenlui, anciens
- `HEPG 14 l.5-28` conseils d'interprétation : récit → scenario
- `HEPG 15 l.8-13,36-54` **[règle·neuf]** Yenlui — trait de Psychologie (Light/Balanced/Dark), réévalué par mois ou interlude → systeme-manquant (`git grep yenlui` : `docs/raw/5e/activites.md` seul ; `psychology.json` : rien)
- `HEPG 15 l.19-28` **[table·neuf]** Facteurs de yenlui (6 comportements, p. 46) → systeme-manquant
- `HEPG 15 l.41-46` **[table·neuf]** Effets : Dark = Haute Magie −2 DR, −1 DR E/FM ; Light = magie noire −2 DR, −1 DR E/I → systeme-manquant
- `HEPG 15 l.53-70` **[table·neuf]** Effets >350 ans (−3 / −2 / −1 DR, p. 47) et >870 ans (−4 / −3 / −2 DR) → systeme-manquant
- `HEPG 16 l.8-24` **[règle·neuf]** Obsessions — remplace une ambition à long terme ; 1×/séance, résultat d'un Test de Psychologie choisi → systeme-manquant (`obsessions.json` = table EDOC p.69, autre mécanique)
- `HEPG 16 l.26-38` **[table·neuf]** Obsessions 1d10 → systeme-manquant
- `HEPG 17 l.9-15` **[règle·neuf]** Effets néfastes −2 DR, abandon d'une obsession → systeme-manquant
- `HEPG 17 l.17-26` **[règle·neuf]** Rêves — remplace l'ambition à court terme ; +1 DR aux Tests réussis pendant l'événement → systeme-manquant
- `HEPG 17 l.30-42` **[table·neuf]** Rêves 1d10 → systeme-manquant
- `HEPG 18 l.8-18` **[règle·neuf]** Sang d'Aenarion — 5 % nobles, 1 % autres ; Test de Calme +20 hebdomadaire ou yenlui Dark (p. 51) → systeme-manquant (sonde `aenarion` : rien)
- `HEPG 18 l.20-31` **[talent·neuf]** Blood of Aenarion — Destin +1 ; Magical Prodigy (sorts à moitié PX) ou Martial Prodigy (talents à moitié PX) ; mutation mentale comptée comme trait de Psychologie → donnee-vo
- `HEPG 18 l.33-41` **[table·neuf]** Madness of Khaine 1d100 (6 mutations mentales du LdB) → donnee-vo (les mutations visées sont présentes : « Urgence profanatoire », « Visions torturées »)
- `HEPG 19 l.8-23` **[règle·neuf]** Elfes anciens — 10 augmentations (carrière choisie) ou 15 (tirée) par Temps vécu, 5 max par compétence ; Fardeaux cumulés → systeme-manquant
- `HEPG 19 l.25-33` **[table·neuf]** Âges et Fardeaux (6 Temps, 40 à 870+ ans : Extra Points, Corruption 5, 1 seule Activité, Préjugé (Humains), Destin/Résilience 0) → systeme-manquant

#### 20-23 — Origines
- `HEPG 20 l.8-15` **[espèce·neuf]** Caledor — 12 compétences, 5 talents (choix) → variante:species#hauts-elfes (listes)
- `HEPG 20 l.17-24` **[espèce·neuf]** Ellyrion — 13 compétences → variante:species#hauts-elfes (listes)
- `HEPG 20 l.26-33` **[espèce·neuf]** Avelorn → variante:species#hauts-elfes (listes)
- `HEPG 20 l.35-42` **[espèce·neuf]** Saphery → variante:species#hauts-elfes (listes)
- `HEPG 20 l.44-51` **[espèce·neuf]** Eataine → variante:species#hauts-elfes (listes)
- `HEPG 21 l.8-15` **[espèce·neuf]** Tiranoc → variante:species#hauts-elfes (listes)
- `HEPG 21 l.17-24` **[espèce·neuf]** Shadowlands (Nagarythe) → variante:species#hauts-elfes (listes)
- `HEPG 21 l.26-33` **[espèce·neuf]** Chrace → variante:species#hauts-elfes (listes)
- `HEPG 21 l.35-42` **[espèce·neuf]** Cothique → variante:species#hauts-elfes (listes)
- `HEPG 21 l.44-51` **[espèce·neuf]** Yvresse → variante:species#hauts-elfes (listes)
- `HEPG 22 l.8-18` Elfes des mers (Uranai, dieu Amecs) : récit → scenario
- `HEPG 23 l.21-36` **[espèce·neuf]** Sea Elf — 12 compétences ; Acute Sense (Sight), Night Vision, Old Salt/Sea Legs, Orientation/Sixth Sense, Read/Write, Uncouth Uranai → donnee-vo (`species.json` : aucune)
- `HEPG 23 l.41,48` **[talent·neuf]** Uncouth Uranai — Statut −1 auprès des elfes de Caledor, Ellyrion, Avelorn, Saphery (p. 57) → donnee-vo
- `HEPG 23 l.57-60` **[table·neuf]** Épithètes d'Elfes des mers (9 exemples) → donnee-vo

#### 24-25 — Carrières
- `HEPG 24 l.32-81` **[table·modifie]** Classe et carrière 1d100, 5 colonnes (Outer, Nagarythe, Inner, Avelorn, Sea Elf) → variante:especes-aleatoires.json/carrieres-aleatoires.json#hauts-elfes (colonnes par origine ; carrières neuves incluses ; p. 59)
- `HEPG 24 l.28` renvoi à la table des métiers de la mer (MDG p.63, artilleur p.77 : `careers#artilleur-de-navire`, MDG `09 l.132-134`) → present:careers#artilleur-de-navire
- `HEPG 25 l.11-12` **[carrière·modifie]** Pit Fighter — Feint au lieu de Dirty Fighting → variante:careers#gladiateur
- `HEPG 25 l.14` **[carrière·modifie]** Soldier — pas de Projectiles (Poudre noire) → variante:careers#soldat
- `HEPG 25 l.16-19` **[carrière·modifie]** Cavalryman — Track, arc elfique ; Light Cavalry (AA) → variante:careers#cavalier
- `HEPG 25 l.21-22` **[carrière·republie]** Knight — Silver Helms, Dragon Princes (nommage) → present:careers#chevalier
- `HEPG 25 l.24-27` **[carrière·modifie]** Wizard — pas de Magical Licence au niveau 2 → variante:careers#sorcier
- `HEPG 25 l.31-51` **[règle·neuf]** Noblesse elfique — *tariour*/*toriour*, étiquette → scenario
- `HEPG 25 l.53-54` **[carrière·republie]** Servant → present:careers#serviteur
- `HEPG 25 l.56-57` **[carrière·modifie]** Warden — Outer Kingdoms : Standing +1 à tous les niveaux → variante:careers#intendant (appariement FR SUPPOSÉ)
- `HEPG 25 l.61-70` **[carrière·modifie]** Artisan — Etiquette (Nobles), Lore (Magic), Exalted Maker, possessions → variante:careers#artisan
- `HEPG 25 l.72-73` **[carrière·modifie]** Merchant — Merchant's Charter → variante:careers#marchand
- `HEPG 25 l.75-76` **[carrière·republie]** Watchman → present:careers#milicien
- `HEPG 25 l.78-81` **[carrière·modifie]** Entertainer — Standing +1 → variante:careers#saltimbanque
- `HEPG 25 l.83-84` **[carrière·republie]** Villager → present:careers#villageois
- `HEPG 25 l.86-87` **[carrière·republie]** Bounty Hunter → present:careers#chasseur-de-primes
- `HEPG 25 l.89-90` **[carrière·republie]** Boatman → present:careers#batelier
- `HEPG 25 l.94-95` **[carrière·republie]** Huffer → present:careers#nautonier
- `HEPG 25 l.97-98` **[carrière·republie]** Bawd → present:careers#entremetteur
- `HEPG 25 l.100-105` **[carrière·modifie]** Seaman — niveau 1 : Athletics et Melee (Basic) ; niveau 2 : Intuition → variante:careers#marin
- `HEPG 25 l.107-108` **[carrière·republie]** Smuggler → present:careers#contrebandier
- `HEPG 25 l.110-113` **[carrière·republie]** Stevedore (ou Camp Follower, AA) → present:careers#debardeur
- `HEPG 25 l.115-116` **[carrière·republie]** Charlatan → present:careers#charlatan
- `HEPG 25 l.118-119` **[carrière·republie]** Outlaw → present:careers#hors-la-loi
- `HEPG 25 l.121-124` **[carrière·modifie]** Protagonist — Sword au lieu de Knuckledusters → variante:careers#spadassin

#### 26-32 — Carrières neuves et Danse de l'épée (schémas : chaque caractéristique suivie du niveau qui l'ouvre)
- `HEPG 26 l.7-70` **[carrière·neuf]** Sea Guard — Sea Warden (Arg.1) / Sea Guard (Arg.3) / Sea Master (Arg.5) / Sea Helm (Or 1) ; schéma WS1 BS1 S3 I2 Ag1 WP4 (p. 64) → donnee-vo (sonde `sea guard|garde maritime` : rien)
- `HEPG 26 l.72-76` 2 amorces d'aventure → scenario
- `HEPG 27 l.7-61` **[carrière·neuf]** Swordmaster — Swordwarden (Arg.2) / Swordmaster (Arg.5) / Blademaster (Or 1) / Bladelord (Or 2) ; schéma WS1 S1 I1 Ag4 Int3 WP2 (p. 66) → donnee-vo (sonde : rien ; `careers#joueur-d-epee` est une autre carrière)
- `HEPG 27 l.63-69` guerre secrète, 1 amorce : récit → scenario
- `HEPG 28 l.10-13` **[talent·neuf]** Martial Arts — Max BCC ; mains nues sans Inoffensive, 1 Atout par niveau (7 au choix) → donnee-vo (`talents.json` : aucun)
- `HEPG 28 l.15-24` **[règle·neuf]** Tests de Danse de l'épée — Corps à corps (Deux mains) ; Balanced/Light +0, Dark −30 ; échec : perte de l'Avantage ; échec stupéfiant : Oups → systeme-manquant (sonde `sword.?danc|danse.?lame` : rien)
- `HEPG 28 l.41-43` **[talent·neuf]** Sword-Dancing — Max 1 ; technique suivante 100 PX × techniques connues → systeme-manquant
- `HEPG 29 l.31-33` **[règle·neuf]** Ritual of Cleansing DR 1 — ajuste le yenlui → systeme-manquant
- `HEPG 29 l.35-37` **[règle·neuf]** Flight of the Phoenix DR 1 — lancer BF+BFM yards, Penetrating → systeme-manquant
- `HEPG 29 l.39-45` **[règle·neuf]** Path of the Sun DR 1 — +1 War Leader pendant BFM Rounds (p. 68) → systeme-manquant
- `HEPG 29 l.49-51` **[règle·neuf]** Path of Frost DR 1 — ignore 1 PA, +10 aux critiques → systeme-manquant
- `HEPG 29 l.53-55` **[règle·neuf]** Path of the Storm DR 1 — parade des projectiles BI Rounds → systeme-manquant
- `HEPG 29 l.57-59` **[règle·neuf]** Path of the Rain DR 2 — +1 DR Esquive → systeme-manquant
- `HEPG 29 l.61-63` **[règle·neuf]** Shadows of Loec DR 2 — déplacement DR×M, Surpris → systeme-manquant
- `HEPG 29 l.65-67` **[règle·neuf]** Path of the Hawk DR 3 — 10+DR Dégâts ignorant l'armure, 2 Assourdi → systeme-manquant
- `HEPG 29 l.69-71` **[règle·neuf]** Path of Falling Water DR 3 — attaque tous les engagés → systeme-manquant
- `HEPG 29 l.73-75` **[règle·neuf]** Final Stroke of the Master DR 4 — Esquive −30, +4 Dégâts → systeme-manquant
- `HEPG 30 l.7-71` **[carrière·neuf]** Shadow Warrior — Shadow Novice (Br.2) / Shadow Warrior (Br.4) / Shadow Master (Arg.1) / Shadow-Walker (Arg.3) ; schéma WS1 BS1 S2 Ag1 Int3 WP4 (p. 70) → donnee-vo (sonde : rien)
- `HEPG 30 l.72-73` 1 amorce : récit → scenario
- `HEPG 31 l.7-60` **[carrière·neuf]** Merchant Adventurer — Sea Messenger (Br.4) / Merchant Adventurer (Arg.3) / Sea Explorer (Or 1) / Sea Monster Hunter (Or 3) ; schéma WS1 S4 I1 Ag2 Int3 Fel1 (p. 72) → donnee-vo (sonde : rien)
- `HEPG 31 l.29,57` **[véhicule·neuf]** Tidecutter tiré par Giant Flying Fish — sans profil → donnee-vo (sonde `tidecutter|poisson volant` : rien)
- `HEPG 31 l.62-68` chasse aux monstres marins, 1 amorce : récit → scenario
- `HEPG 32 l.7-62` **[carrière·neuf]** Aestheticist — Outfitter (Br.3) / Aestheticist (Arg.1) / Taste Maker (Arg.4) / Harmony Master (Or 2) ; schéma I2 Ag1 Dex3 Int1 WP4 Fel1 (p. 74) → donnee-vo (sonde : rien)
- `HEPG 32 l.64-67` voyages : récit → scenario

#### 33-40 — Haute Magie (règles)
- `HEPG 33 l.8-60` origine et apprentissage de la Haute Magie : récit → scenario
- `HEPG 34 l.11-27` **[règle·modifie]** Voie du Mage — plusieurs Domaines (BFM Talents) ; 10 augmentations + 4 sorts avant le Domaine suivant (20 + 8 hors Ulthuan) → systeme-manquant
- `HEPG 35 l.8-20,25-43,69-71` **[règle·neuf]** Prérequis de *Blessed by Isha* — Magie mineure + 4 sorts, FM 80, Focalisation 10 et 4 sorts dans chacun des 8 Domaines → systeme-manquant (les 8 Domaines de couleur, p. 80)
- `HEPG 34 l.32`, `36 l.25,41,65` **[règle·neuf]** Sorts arcaniques elfiques — Focalisation la plus faible, condition de Vent la pire, Attribut au choix (p. 81 ; le livre y imprime une phrase éditoriale brouillée) → systeme-manquant
- `HEPG 35 l.45-52` **[sort·neuf]** Bless Arrow CN 0 — flèche magique, +1 Dégât → donnee-vo (sonde `flèche` : aucun)
- `HEPG 35 l.54-59` **[sort·neuf]** Calm CN 0 — retire Préjugé/Animosité/Peur/Frénésie (Sociabilité +0) → donnee-vo
- `HEPG 35 l.61-67` **[sort·neuf]** Greenfinger CN 0, AdE BFM yards → donnee-vo
- `HEPG 36 l.7-12` **[sort·neuf]** Identify Disease CN 0 → donnee-vo
- `HEPG 36 l.16-23` **[sort·neuf]** Remove Dirt CN 0 → donnee-vo (`spells#nettoyage-impeccable` : CN 1, verre seul)
- `HEPG 36 l.31-38` **[sort·neuf]** Reveal Magic CN 0 → donnee-vo
- `HEPG 36 l.27-29,43-54` **[sort·neuf]** Enchant Plant CN 4 (Ghyran, Chamon) → donnee-vo
- `HEPG 36 l.56-67` **[sort·neuf]** Lesser Banishment CN 4 (Hysh, Shyish) → donnee-vo (`spells#bannissement` CN 12, Lumière : autre)
- `HEPG 36 l.71-81` **[sort·neuf]** Magic Alarm CN 5 (Azyr, Ulgu) → donnee-vo (`spells#alerte` détecte poison/piège : autre)
- `HEPG 36 l.83-92` **[sort·neuf]** Masking the Mind CN 4 (Shyish, Ulgu) → donnee-vo
- `HEPG 36 l.94-101` **[sort·neuf]** Purify Body CN 6 (Ghyran, Hysh) → donnee-vo
- `HEPG 36 l.103-111` **[sort·neuf]** Speak with Animal CN 3 (Azyr, Ghur) → donnee-vo
- `HEPG 36 l.113-121` **[sort·neuf]** Voice of Iron CN 4 (Aqshy, Chamon) → donnee-vo
- `HEPG 36 l.123-131` **[sort·neuf]** Zone of Comfort CN 2 (Aqshy, Ghur) → donnee-vo (`spells#confort` ISS CN 3 : à comparer, desc absente du catalogue)
- `HEPG 37 l.8-15` **[compétence·neuf]** Focalisation (Qhaysh) — avancée, plafonnée par les 8 Focalisations ; ±1/2 DR selon Vents → systeme-manquant (`skills#focalisation` sans Qhaysh)
- `HEPG 37 l.17-24` **[talent·modifie]** Blessed by Isha — coût des sorts 200 PX par tranche de BInt → variante:talents#beni-d-isha (coût absent)
- `HEPG 37 l.26-29` **[talent·neuf]** Lileath's Blessing — Max BI, +1 DR Focalisation (Qhaysh) par niveau, sort d'aura en plus → donnee-vo
- `HEPG 37 l.31-34` **[règle·neuf]** Cinquième niveau — 25 augmentations dans 7 caractéristiques et 8 compétences → systeme-manquant (sonde `cinquième niveau|fifth level` dans les livres VF : rien)
- `HEPG 37 l.36-37` **[talent·modifie]** High Magic — exige Focalisation (Qhaysh) ; Vent manquant sans effet ; niveau ajouté au DR de surincantation ; le livre n'imprime pas de ligne Max (p. 83) → variante:talents#haute-magie
- `HEPG 38 l.8-10` (= `39`) **[règle·republie]** Incantation de Haute Magie — options de surincantation, runes à la place des ingrédients → present:regles#incantation-de-la-haute-magie
- `HEPG 38 l.12-19` (= `39`) **[règle·neuf]** Épuisement magique — DR surincanté > BFM : % égal à l'excès ; durée en jours, double = permanent ; Chance/Destin → systeme-manquant (sonde `burnout|épuisement magique` : rien en magie)
- `HEPG 38 l.21-36` (= `39`) **[règle·neuf]** Runes Cadai — Savoir (Magie) +0, BFM runes, 1 relance chacune (5 usages) → systeme-manquant
- `HEPG 40 l.8-30` **[règle·neuf]** FAQ — armures par Domaine, robes +1/+2/+3 DR, bâton de Mage CN −1, pas de Marque arcanique (1d10 jours d'épuisement) → systeme-manquant

#### 41-42 — Domaine de la Haute Magie, Mage
- `HEPG 41 l.10-14,38-45` **[sort·neuf]** Coruscation of Finreir CN 11 — vol, 5 PA (p. 86) → donnee-vo
- `HEPG 41 l.15-32` **[sort·modifie]** Apotheosis CN 4 — diffère : +6 DR exige Sociabilité +0 ; +10 DR résurrection ; pas d'option Slann → variante:spells#apotheose
- `HEPG 41 l.34-36,47-56` **[sort·modifie]** Arcane Unforging CN 9 — diffère : destruction d'objet sur Focalisation (et non FM) ; +1 DR : 1 PA ; +3 DR : choix de l'objet → variante:spells#deforgeage-arcanique
- `HEPG 41 l.58-68` **[sort·neuf]** Curse of Arrow Attraction CN 5 → donnee-vo
- `HEPG 41 l.72-82` **[sort·neuf]** Deadlock CN 5 → donnee-vo
- `HEPG 41 l.84-96` **[sort·neuf]** Fiery Convocation CN 10 — +5, En flammes → donnee-vo
- `HEPG 41 l.98-100,117-126` **[sort·neuf]** Fortune Is Fickle CN 6 → donnee-vo
- `HEPG 41 l.102-115` **[sort·modifie]** Drain Magic CN 6 — diffère : +10 DR (objets et Protection annulés), exemption des alliés ; Ward non affecté → variante:spells#drain-de-magie
- `HEPG 41 l.130-144` **[sort·neuf]** Glamour of Teclis CN 7 → donnee-vo
- `HEPG 41 l.146-160` **[sort·neuf]** Greater Banishment CN 14 — +8 / +15 → donnee-vo
- `HEPG 41 l.162-175` **[sort·neuf]** Hand of Glory CN 4 — +3d10 à une caractéristique → donnee-vo
- `HEPG 41 l.177-193` **[sort·neuf]** Invisible Eye CN 4 → donnee-vo
- `HEPG 41 l.197-210` **[sort·neuf]** Shield of Saphery CN 4 — Protection 9+ → donnee-vo
- `HEPG 41 l.212-225` **[sort·neuf]** Soul Quench CN 7 — +6 → donnee-vo
- `HEPG 41 l.227-241` **[sort·neuf]** Tempest CN 8 — vortex +4 → donnee-vo
- `HEPG 41 l.243-256` **[sort·modifie]** Walk Between Worlds CN 7 — diffère : +5 DR durée BInt minutes ; chemins à +8 DR (identique Hauts elfes) → variante:spells#marcher-entre-les-mondes
- `HEPG 42 l.7-59` **[carrière·neuf]** Mage — Novitiate (Arg.1) / Student Mage (Arg.2) / Mage (Or 1) / High Mage (Or 3) / Archmage (Or 6) ; schéma WS3 I5 Ag4 Dex2 Int1 WP1 Fel1 (p. 90) → donnee-vo (sonde `careers.json` : rien)

#### 43 — Religion
- `HEPG 43 l.6-17,110-115,175-193` panthéon, spiritualité, cultures : récit → scenario
- `HEPG 43 l.19-61` **[table·neuf]** Mandala panthéonique (22 dieux) → donnee-vo
- `HEPG 43 l.70-73` **[dieu·neuf]** Vaul → donnee-vo (`gods.json` : absent ; nommé en VF, ADE I `06 l.284`)
- `HEPG 43 l.75-76` **[dieu·republie]** Isha → present:gods#isha
- `HEPG 43 l.78-79` **[dieu·republie]** Asuryan → present:gods#asuryan
- `HEPG 43 l.86-87` **[dieu·republie]** Kurnous → present:gods#kurnous
- `HEPG 43 l.89-90` **[dieu·republie]** Hoeth → present:gods#hoeth
- `HEPG 43 l.92-93` **[dieu·neuf]** Loec → donnee-vo (absent de `gods.json`)
- `HEPG 43 l.95-96` **[dieu·republie]** Mathlann → present:gods#mathlann
- `HEPG 43 l.98-99` **[dieu·neuf]** Lileath → donnee-vo (absent de `gods.json` ; nommée en LdB `08`)
- `HEPG 43 l.111-112` **[dieu·republie]** Khaine → present:gods#khaine
- `HEPG 43 l.116-119` **[dieu·neuf]** Ereth Khial → donnee-vo
- `HEPG 43 l.123-124` **[dieu·neuf]** Anath Raema → donnee-vo
- `HEPG 43 l.126-127` **[dieu·republie]** Morai-Heg → present:gods#morai-heg
- `HEPG 43 l.129-132` **[dieu·republie]** Atharti → present:gods#atharti
- `HEPG 43 l.134-135` **[dieu·neuf]** Ladrielle → donnee-vo
- `HEPG 43 l.137-138` **[dieu·neuf]** Hekarti → donnee-vo
- `HEPG 43 l.140-143` **[dieu·neuf]** Drakira → donnee-vo
- `HEPG 43 l.148-149` **[dieu·neuf]** Nethu → donnee-vo
- `HEPG 43 l.151-152` **[dieu·neuf]** Eldrazor → donnee-vo
- `HEPG 43 l.154-159` **[dieu·neuf]** Ellinill → donnee-vo
- `HEPG 43 l.161-162` **[dieu·neuf]** Estreuth → donnee-vo
- `HEPG 43 l.164-165` **[dieu·neuf]** Addaioth → donnee-vo
- `HEPG 43 l.167-168` **[dieu·neuf]** Hukon → donnee-vo
- `HEPG 22 l.18` **[dieu·neuf]** Amecs (dieu mineur des Elfes des mers) → donnee-vo
- `HEPG 43 l.81-84,101-102,170-172` artefacts divins (Moon Staff, Star Crown, Amulet of Sunfire, dague sacrificielle) sans valeurs → scenario
- `HEPG 43 l.188` **[règle·neuf]** Sanctuaires = nexus de ligne (+1 à +3 DR, Prière +0) → donnee-vo (`arcane-phenomena.json` : pas de sanctuaire elfique, SUPPOSÉ)
- `HEPG 43 l.196-221` **[règle·neuf]** Prêtres elfes — niveaux 3-5 depuis Mage 2 ; sacrifices ; préceptes (±1 DR yenlui, +1 DR Sociabilité) ; ni Péché ni Interdits → systeme-manquant

#### 44 — Smith-priest of Vaul
- `HEPG 44 l.7-43` **[carrière·neuf]** Smith-Priest (Or 2) / Master (Or 4) / Arch Forge-Priest (Or 7), Haut elfe et Elfe sylvain ; schéma WS3 S4 I5 Dex3 Int3 WP3 Fel3 (p. 100) → donnee-vo (sonde : rien)
- `HEPG 44 l.54-67` **[règle·neuf]** Sacrifices et préceptes de Vaul (cécité, objet ≥ 2 CO) → systeme-manquant
- `HEPG 44 l.69-77` **[talent·neuf]** Mind over Body — Max 3 → donnee-vo
- `HEPG 44 l.79-80` **[talent·neuf]** Cadai Meditation → donnee-vo
- `HEPG 44 l.87-92` **[sort·neuf]** Vaul's Grace CN 7 — Lightweight → donnee-vo
- `HEPG 44 l.94-105` **[sort·neuf]** Vaul's Rage CN 5 — forge explosive +6 / +3 → donnee-vo
- `HEPG 44 l.108-115` **[sort·neuf]** Artist's Touch CN 0 — Fine → donnee-vo
- `HEPG 44 l.117-122` **[sort·neuf]** Patience of Vaul CN 0 — DR requis ÷4 → donnee-vo
- `HEPG 44 l.107,124-137` **[sort·neuf]** Divination of Flames CN 4 → donnee-vo
- `HEPG 44 l.141-155` **[sort·neuf]** Divination of Stones CN 6 → donnee-vo
- `HEPG 44 l.157-164,183-185` **[sort·neuf]** Wisdom of the Skysteel CN 11 — forge d'ithilmar, Enc −2 → donnee-vo
- `HEPG 44 l.168-181` **[sort·neuf]** Fires of Perfection CN 9 — sans Défauts/malédictions (ADE II p.54) → donnee-vo
- `HEPG 44 l.166,187-209` **[sort·neuf]** Fortress of Hotek CN 14 — 4 défenses → donnee-vo

#### 45 — Storm Weaver
- `HEPG 45 l.7-43` **[carrière·neuf]** Mist Mage (Or 2) / Storm Weaver (Or 5) / Caller of the Maelstrom (Or 7) ; schéma WS3 I4 Ag5 Dex3 Int3 WP3 Fel3 (p. 104) → donnee-vo (sonde : rien ; nommés en VF, MDG `16 l.178`)
- `HEPG 45 l.54-67` **[règle·neuf]** Sacrifices et préceptes de Mathlann (Exténué + Blessures) → systeme-manquant
- `HEPG 45 l.69-77` **[talent·neuf]** Eye of the Storm — Max 3 ; ±1 aux tables de météo → donnee-vo
- `HEPG 45 l.84-85` **[règle·neuf]** +5+1d10 à l'Humeur de Manann à bord → donnee-vo
- `HEPG 45 l.92-102` **[sort·neuf]** Fishbonding CN 0 → donnee-vo
- `HEPG 45 l.104,119-126` **[sort·neuf]** Stormsense CN 0 → donnee-vo
- `HEPG 45 l.105-117,128-132` **[sort·neuf]** Armour of Mathlann CN 10 — Armure 2/3 du navire → donnee-vo
- `HEPG 45 l.134,161-165,93,173` **[sort·neuf]** Call of the Seas CN 14 — invoque un Merwyrm (p. 106) → donnee-vo
- `HEPG 45 l.136-142` **[sort·neuf]** Ocean's Fury CN 8 — tempête → donnee-vo
- `HEPG 45 l.144-169` **[sort·neuf]** Spirits of the Waves CN 5 — élémentaire de vent invoqué (p. 106) → donnee-vo
- `HEPG 45 l.175-183,202-204` **[sort·modifie]** Cloak of Mathlann CN 11 — brouillard −3 DR (et non invisibilité), sacrifice ; portée FM yards → variante:spells#manteau-de-mathlann
- `HEPG 45 l.185-194,206-208` **[sort·modifie]** Waterlungs CN 7 — 1 cible, FM yards, BFM heures → variante:spells#poumons-d-eau (miracle Sociabilité sans CN)
- `HEPG 45 l.210-223` **[sort·neuf]** Mistress of the Deep CN 9 — Océanide, Calme −10 (p. 107) → donnee-vo
- `HEPG 45 l.225-241` **[sort·neuf]** Writhing Mists CN 6 — −20 aux tirs, +20 Discrétion → donnee-vo
- `HEPG 45 l.156,219` renvois de profils : Merwyrm, Syreen, Naiad, Siren → present:creatures#wyrm-des-mers (aussi `syrene-bleue`, `naiade`, `sirene`)

#### 46 — Loremaster of Hoeth
- `HEPG 46 l.7-40` **[carrière·neuf]** Loremaster (Or 2) / Grand (Or 5) / High Loremaster (Or 7) ; schéma WS3 I5 Ag4 Dex3 Int3 WP3 Fel3 (p. 108) → donnee-vo (sonde : rien)
- `HEPG 46 l.54-62` **[talent·neuf]** Sanctuary of the Mind — Max 3 → donnee-vo
- `HEPG 46 l.50-52,66-77` **[règle·neuf]** Préceptes et sacrifices de Hoeth (Test étendu de Recherche ; bibliothèque +2/+5 DR) → systeme-manquant
- `HEPG 46 l.88-97` **[sort·neuf]** Divine Stylus CN 0 → donnee-vo
- `HEPG 46 l.99-100,115-121` **[sort·neuf]** Enlightenment CN 0 — +20 Int/FM à un animal → donnee-vo
- `HEPG 46 l.103-113,123-127` **[sort·neuf]** Crucible of Light CN 6 → donnee-vo
- `HEPG 46 l.129-138` **[sort·neuf]** Arcane Insight CN 8 → donnee-vo
- `HEPG 46 l.140-143,160-164,101` **[sort·neuf]** Greater Spirit Bond CN 4 — familier à FM miles (ADE III p.81-82) → donnee-vo
- `HEPG 46 l.145-158,166-168` **[sort·neuf]** Mnemonic Control CN 6 → donnee-vo
- `HEPG 46 l.172-190` **[sort·neuf]** Psychic Sending CN 7 → donnee-vo
- `HEPG 46 l.192-197` **[sort·neuf]** Soulcraft CN 10 → donnee-vo
- `HEPG 46 l.199-202,225-235` **[sort·neuf]** The Primary Words CN 15 → donnee-vo
- `HEPG 46 l.203-223,237-239` **[sort·neuf]** Sacred Wards CN 11 — 4 effets → donnee-vo

#### 47-49 — Cultes et factions
- `HEPG 47 l.8-20` cultes du plaisir, N'Kari : récit → scenario
- `HEPG 47 l.29` **[règle·neuf]** Pactes sombres des elfes — +2 DR, exposition Mineure la nuit suivante → donnee-vo
- `HEPG 47 l.30-31` **[règle·neuf]** Invoquer Atharti — Prière +0 pour annuler la Corruption de Slaanesh → donnee-vo
- `HEPG 48 l.8-21,26-35,43-46` cultes de Khaine : récit → scenario
- `HEPG 48 l.20-24` **[état·neuf]** Aeskhaine — Frénésie, −20 Int/FM/Soc → donnee-vo
- `HEPG 48 l.37-40` **[règle·neuf]** Invoquer Khaine (individuel, rituel) — Détermination, Animosité/Frénésie → donnee-vo
- `HEPG 48 l.48` Ring of Fury, sans valeurs → scenario
- `HEPG 49 l.5-84` intrigues, factions d'Ulthuan et du Vieux Monde : récit → scenario

#### 50-53 — Règles d'intrigue
- `HEPG 50 l.8-49,51-65` **[règle·neuf]** Intrigue — 4 éléments, 5 étapes ; adhésion : ambition courte, longue, Motivation/Obsession → systeme-manquant (sonde `intrigue` : `docs/raw/5e` = aire de compétences non extraite ; `activities.json` : aucune Activité d'intrigue)
- `HEPG 50 l.67-80` **[règle·neuf]** Complexité Mineure / Modérée / Majeure → systeme-manquant
- `HEPG 50 l.84-103,138` **[règle·neuf]** Tactiques (6 compétences ; Intimidation sur Soc) ; observer : Intuition/Perception −20 ou Ragot −10 → systeme-manquant
- `HEPG 50 l.105-134` **[table·neuf]** Leviers 1d100, +1 à +4 DR (le livre imprime des plages 37-41 et 41-43 qui se chevauchent, p. 121) → systeme-manquant
- `HEPG 50 l.153-161` **[table·neuf]** Découverte du levier → systeme-manquant
- `HEPG 50 l.163-172` **[règle·neuf]** Arènes sociales (−2 à +1 DR) → systeme-manquant
- `HEPG 50 l.174-206` **[activité·neuf]** Intrigue (Endeavour) ; 1 Test / 48 h → systeme-manquant
- `HEPG 50 l.210-220` **[table·neuf]** Développement de l'intrigue (DR × complexité) → systeme-manquant
- `HEPG 50 l.222-226` **[table·neuf]** La cible se doute (Intuition opposée) → systeme-manquant
- `HEPG 51 l.7-21` **[règle·neuf]** Conclusion, conséquences pour un Courtisan (plus de Revenus) → systeme-manquant
- `HEPG 51 l.25-44` **[table·neuf]** Complications (17 entrées ; le livre imprime « 1d10 » en tête de plages 01-00, p. 126) → systeme-manquant
- `HEPG 52-53` index, page de garde → scenario

### Non vérifié
- Appariements FR des carrières adaptées (`intendant`, `milicien`, `nautonier`, `entremetteur`, `spadassin`) : SUPPOSÉS d'après l'id, contenu non comparé.
- Les « present » de dieux et carrières attestent l'entité, pas l'égalité des descriptions.
- Valeurs des herbes du catalogue non comparées une à une au-delà des prix ; disponibilités non comparées.
- CRB 5e lu seulement sur le yenlui (`048`) et les lignes Qhaysh de `069-070` : un recoupement 5e des carrières et sorts HEPG n'est pas fait.
- Listes de compétences des 10 origines non comparées champ à champ à `species#hauts-elfes`.

## Inventaire : Dwarf Player's Guide (DPG), lot « nains » (#7469)

**Apport** : aucun profil de créature ni de PNJ. Des SYSTÈMES (runes, rancunes, longue barbe, aéronefs, plongée) et beaucoup de DONNÉES : 9 origines, 17 niveaux de carrière alternatifs, 10 carrières, talents, armes, gromril, artillerie, 16 véhicules, 4 dieux.
**Disposition proposée** : **registre** (inscrire le livre, périmètre par passage). Déjà couvert en VF et à ne pas resaisir : origines Impériale et Norse, atouts Équipe/Dispersion, Commandant d'équipe, Longship (= Langskip).
**Systèmes manquants** :
- Forge runique, runes d'Enclume comprises (`03 l.1075-1108, 1202-1282` ; `04 l.338-350` ; `05` ; `06` listes de culte), #7464 : graver des runes entre deux aventures.
- Rancunes (`03 l.1308-1392`) : gagner des PX en vengeant des torts, à la place des Ambitions, et hériter des dettes d'un PJ mort.
- Longue Barbe (`03 l.422-432`) : jouer un nain âgé (statut relevé, +10 contre les États) au prix de 1 Destin.
- Aéronefs (`03 l.1158-1164` ; `04 l.608-714`) : piloter gyrocoptère, ballon et dirigeable, et combattre en vol.
- Plongée et torpilles (`04 l.825-897`) : combattre sous l'eau en Nautilus.

**Point d'attention** : les armes naines d'ADE I (Annexe II), le gromril de LRCC 71 et le Heaume de Gromril de Middenheim sont VF mais absents de `src/data` ; plusieurs lignes `variante` les visent.

**Conventions** : `l.` = ligne du fichier `NN` de `Source/Dwarf Player's Guide/`. Tous les éléments sont **neuf** (première édition recensée) sauf mention **republie**. Les noms de fichiers sans chemin sont sous `src/data/`. « VÉRIFIÉ » = sonde par id/label/valeur ; « SUPPOSÉ » est signalé dans la ligne.

---

### 01. The Dwarf Kingdoms (472 l.)
- `DPG 01 l.1-472` récit : histoire, chronologie, routes, politique, voyageurs, Writ of Passage (cuivre/argent/or, sans valeur chiffrée), PNJ sans profil (Izar Grimboldsson, Snorri Bograz).

### 02. Children of Grungni (225 l.)
- `DPG 02 l.1-225` récit : valeurs, âges de la vie (30/70/120/150/200/400 ans), livres de clan, régime, bière, droit nain. Âge et taille déjà chiffrés : `races.json#nain`.
- `DPG 02 l.89-97` **[règle·neuf]** Carrières runiques réservées aux clans de Maîtres des runes (Impériaux compris) → systeme-manquant (#7464)
- `DPG 02 l.163-174` **[PNJ·neuf]** Accroche « Bugman's Rangers », Jorj Ruddle, sans profil → scenario

### 03. Careers (1392 l.)

#### Création
- `DPG 03 l.14-28, 77-96` **[règle·neuf]** Suffixes de nom sson/sdottir/snev/sniz → present:races.json#nain (`lastNameSuffixes`). Le suffixe `sfind` et Khazadsson/Khazadsdottir n'y sont pas.
- `DPG 03 l.29-70` **[table·neuf]** Prénoms D1000 M/F → variante:races.json#nain (1582 M / 1210 F ; sur les 118 M et 118 F imprimés p. 39, 13 M et 76 F sans égal exact)
- `DPG 03 l.97-131` **[table·neuf]** Lieu d'origine D100 (29 lieux, 4 chaînes de montagnes, Norsca, Empire, Bretonnie, Principautés Frontalières ; le livre imprime 13 dans deux plages et omet 25, p. 41) → donnee-vo
- `DPG 03 l.132-140` **[table·neuf]** Attributs physiques : -5 % (Norse), +5 (Vaults, Black, sud) sur cheveux/yeux ; colonne des traits distinctifs. Le livre annonce la table sans l'imprimer (p. 42) → donnee-vo
- `DPG 03 l.141-341` récit : langue et glossaire khazalid (`skills.json#khazalid` présent).

#### Origines (compétences et talents)
- `DPG 03 l.345-351` **[espèce·neuf]** Nains (Karaz-a-Karak) : Commandement, Savoir Géologie/Métallurgie ; Haine ancestrale ou Déterminé → donnee-vo (`species.json` : seuls `nains`, `nains-altdorf`, `nains-norse`)
- `DPG 03 l.352-358` **[espèce·neuf]** Barak Varr : Marchandage, Orientation, Voile ; Négociateur ou Obstiné → donnee-vo
- `DPG 03 l.359-365` **[espèce·neuf]** Karak Azul : Escalade, Marchandage, Intimidation ; Haine (Orques et Gobelins) ou Déterminé → donnee-vo
- `DPG 03 l.366-372` **[espèce·neuf]** Karak Eight Peaks : Intuition, Savoir Guerre, Piégeage → donnee-vo
- `DPG 03 l.373-379` **[espèce·neuf]** Karak Kadrin : Pari, Intimidation ; Mâchoires d'acier ou Lire/Écrire → donnee-vo
- `DPG 03 l.380-386` **[espèce·neuf]** Zhufbar : Savoir Ingénierie ; Obstiné ou Bricoleur → donnee-vo
- `DPG 03 l.387-393` **[espèce·neuf]** Karak Hirn : Escalade, Jouer (Cor) ; Grimpeur (Scale Sheer Surface) ou Obstiné → donnee-vo
- `DPG 03 l.394-400` **[espèce·neuf]** Karak Izor : Escalade, Survie ; Combattant en espace clos ou Déterminé → donnee-vo
- `DPG 03 l.401-407` **[espèce·neuf]** Karak Norn : Perception, Projectiles (Arbalète) ; Déterminé ou Brouet (Stone Soup) → donnee-vo
- `DPG 03 l.408-414` **[espèce·republie]** Nains norses : 12 compétences et talents identiques → present:species.json#nains-norse (Carouser = Noctambule, Relentless = Impitoyable)
- `DPG 03 l.415-421` **[espèce·republie]** Nains impériaux → present:species.json#nains
- `DPG 03 l.422-432` **[règle·neuf]** Longue Barbe : -1 Destin et Chance (à 0 Destin : -1 Résilience et Détermination) ; statut Or 1 (Bronze/Argent) ou +1 (Or) ; +10 aux Tests contre les États ; échange d'un point de Destin → systeme-manquant (sonde `longue barbe|longbeard` sur `src/data`, `src/engine`, LDB : rien)
- `DPG 03 l.433-514` **[table·neuf]** Classe et carrière aléatoires, 11 colonnes d'origine → variante:carrieres-aleatoires.json#nain (LDB 05 ; une colonne, sans les carrières neuves)
- `DPG 03 l.515-528` **[règle·neuf]** Substitutions si Lustria / Sea of Claws → donnee-vo

#### Règles de carrière et possessions
- `DPG 03 l.539-545` **[règle·neuf]** Niveaux alternatifs, même caractéristique sauf mention → donnee-vo
- `DPG 03 l.546-550` **[règle·neuf]** Possessions requises : perdues, plus de revenu, rétrogradation possible → donnee-vo (sonde SUPPOSÉE : non cherchée dans `src/engine`)
- `DPG 03 l.551-570` **[règle·neuf]** Échanges de possessions naines (arme simple → hache/marteau ; escrime/parade → bouclier ou pistolet ; arc → arbalète ou arquebuse ; cheval → plates) et option du Talent Criminel en terre naine → donnee-vo

#### Niveaux alternatifs (carrières LDB/AA) : tous `[carrière·neuf]`
- `DPG 03 l.581-585, 598-604` Guild Engineer (Ingénieur 2 / Artilleur), Argent 3 → donnee-vo (`careerLevels.json#ingenieur-2` sert de base)
- `DPG 03 l.586-597` Sky Pilot (Ingénieur 3, Ag), Argent 3 → donnee-vo
- `DPG 03 l.605-611` Outcast Engineer (Ingénieur 3, Soc), Argent 3 → donnee-vo
- `DPG 03 l.618-625` Reckoner (Juriste 2), Argent 4 → donnee-vo
- `DPG 03 l.626-635` Grudgemaster (Juriste 3), Or 1 → donnee-vo
- `DPG 03 l.636-643` Stoneshaper (Artisan 2, I), Argent 1 → donnee-vo
- `DPG 03 l.652-663` Karak Miner (Mineur 2), Argent 1 → donnee-vo (≠ `careerLevels.json#mineur-2`)
- `DPG 03 l.667-678` Runebearer (Messager 2), Argent 1 → donnee-vo
- `DPG 03 l.679-686` Lodefinder (Mineur 3), Argent 2 → donnee-vo
- `DPG 03 l.707-725` Brother of Grimnir (Tueur 2), Brass 2 → donnee-vo
- `DPG 03 l.712-725` Doomseeker (Tueur 3), Brass 2 → donnee-vo
- `DPG 03 l.726-735` War-Mourner (Tueur 4, Soc), Brass 2 → donnee-vo
- `DPG 03 l.739-746` Axefighter (Soldat 2, F), Argent 3 → donnee-vo
- `DPG 03 l.747-754` Quarreller (Soldat 2), Argent 3 → donnee-vo
- `DPG 03 l.755-764` Thunderer (Soldat 2 / Arquebusier), Argent 3 → donnee-vo
- `DPG 03 l.687-706` **[règle·neuf]** Tueur : ni armure ni bouclier, même après changement de carrière → donnee-vo (aucune interdiction relevée dans `careers.json#tueur` ; SUPPOSÉ pour le LDB)

#### Carrières neuves (schémas : chaque caractéristique suivie du niveau qui l'ouvre)
- `DPG 03 l.765-794` **[carrière·neuf]** Brewer : Brass 3, Silver 2, Silver 4, Gold 3 ; schéma T1 I1 Dex1 Int3 WP4 Fel2 (p. 62) → donnee-vo (seul `skills.json#brasseur`)
- `DPG 03 l.795-826` **[carrière·neuf]** Doom Priest : Glorifier Brass 2, Silver 2, Berserker Priest Silver 3, Gate Sealer Silver 4 ; schéma WS1 S3 T1 Dex2 WP1 Fel4 (p. 64) ; grave des runes → donnee-vo
- `DPG 03 l.827-878` **[carrière·neuf]** Forge Priest : Brass 3, Silver 2, Forgemaster Silver 4, Forgelord Gold 3 ; schéma WS4 S2 T1 Dex1 Int3 WP1 (p. 66) → donnee-vo
- `DPG 03 l.879-917` **[carrière·neuf]** Hearth Priest : Brass 3, Silver 2, Silver 4, Hearthseer Gold 3 ; schéma T2 I4 Dex1 Int1 WP1 Fel3 (p. 67) → donnee-vo
- `DPG 03 l.918-954` **[carrière·neuf]** Hammerer : Oathsworn Silver 1, Silver 3, Gate Keeper Silver 5, Shieldbearer Gold 2 ; schéma WS1 S1 T3 I2 Ag4 WP1 (p. 68) → donnee-vo
- `DPG 03 l.955-999` **[carrière·republie]** Ironbreaker : Silver 1, 3, 5, Gold 2 ; schéma WS1 BS3 S2 T1 I4 WP1 (p. 70) ; remplace LRCC → variante:careers.json#brise-fer (statuts, compétences, talents, possessions des 4 niveaux)
- `DPG 03 l.1000-1038` **[carrière·republie]** Karak Ranger : Brass 3, Silver 1, 2, 4 ; schéma WS3 BS2 T1 I1 Ag1 Int4 (p. 72) → variante:careers.json#patrouilleur-des-karak (ADE I ; compétences, talents, possessions)
- `DPG 03 l.1039-1074` **[carrière·neuf]** Runescribe (remplace Érudit) : Brass 3, Silver 2, 5, Gold 2 ; schéma T1 I3 Dex1 Int1 WP2 Fel4 (p. 74) → donnee-vo
- `DPG 03 l.1075-1108` **[carrière·neuf]** Runesmith : Silver 2, Silver 5, Gold 2, Gold 4 ; schéma WS2 S4 T3 Dex1 Int1 WP1 (p. 76) → systeme-manquant (#7464)
- `DPG 03 l.1109-1145` **[carrière·neuf]** Thane (remplace Noble) : Gold 1, 3, 5, 8 ; schéma WS1 S3 T2 Int4 WP1 Fel1 (p. 78) → donnee-vo (`careerLevels.json#noble-1` « Héritier » homonyme)

#### Compétences
- `DPG 03 l.1152-1157` **[compétence·neuf]** Savoir (Runes), Int, avancée → systeme-manquant (#7464) (`skills.json#savoir` sans spécialisation `runes`)
- `DPG 03 l.1158, 1173-1183` **[compétence·neuf]** Runesmithing (Dex, avancée) → systeme-manquant (#7464)
- `DPG 03 l.1159-1164` **[compétence·neuf]** Voile (Aéronef) : décollage et atterrissage Accessible (+20) ; inutilisable sans Augmentation → systeme-manquant (`skills.json#voile` sans spécialisation volante)

#### Talents
- `DPG 03 l.1168-1182` **[talent·neuf]** Ancestral Grudge (max BFM) : +50 PX par victoire (75 tribu, 100 lignée) → systeme-manquant (lié aux Rancunes)
- `DPG 03 l.1184-1188` **[talent·neuf]** Bludgeoner (BF) : +1 Sonné par niveau sur Assommante gagnée → donnee-vo (`talents.json#frappe-assommante` différent)
- `DPG 03 l.1189-1197` **[talent·republie]** Crew Commander (BI) → present:talents.json#commandant-d-equipe
- `DPG 03 l.1198-1201` **[talent·neuf]** Entrenchment (BInt) : couvert d'un cran meilleur → donnee-vo
- `DPG 03 l.1202-1205` **[talent·neuf]** Forgefire (1) : Perforante aux armes alliées à BFM yards → systeme-manquant (#7464)
- `DPG 03 l.1206-1209` **[talent·neuf]** Glorious Demise (1) : attaque gratuite en gagnant Inconscient ; 1 Chance en gagnant Sonné → donnee-vo
- `DPG 03 l.1210-1216` **[talent·neuf]** Demolisher (BF) : +1 Dégât à l'armure/bouclier sur Taille, couvert réduit d'un cran → donnee-vo
- `DPG 03 l.1217-1224` **[talent·neuf]** Dragon Belcher (BCT) : +1 État Brisé par niveau (Poudre noire), aux cibles qui ratent leur Test de Calme (p. 81) → donnee-vo
- `DPG 03 l.1225-1231` **[talent·neuf]** Harpooner (BCT) : +10 par niveau au jet de Critique à l'arbalète ; -1 Mouvement par carreau → donnee-vo
- `DPG 03 l.1232-1236` **[talent·neuf]** Kingsguard (3) : -10 par niveau aux attaques contre un allié à 2 yards → donnee-vo
- `DPG 03 l.1237-1244` **[talent·neuf]** Liquid Fortification (BE) : +10 F et E pendant 1 h après un verre → donnee-vo
- `DPG 03 l.1245-1253` **[talent·neuf]** Long Memory (BInt) : souvenir parfait ; Test de Int +40 à -20 → donnee-vo (`talents.json#tour-des-souvenirs` différent)
- `DPG 03 l.1254-1259` **[talent·neuf]** Magic Defiance (BFM) : inverser les Tests contre un sort → systeme-manquant (#7464)
- `DPG 03 l.1260-1268` **[talent·neuf]** Master Rune Magic (BFM) → systeme-manquant (#7464)
- `DPG 03 l.1269-1273` **[talent·neuf]** Maverick (BAg) : pas de -20 au tir en Vol → systeme-manquant (lié aux Aéronefs)
- `DPG 03 l.1274-1282` **[talent·neuf]** Rune Magic (BInt+BFM) → systeme-manquant (#7464)
- `DPG 03 l.1283-1286` **[talent·neuf]** Short Fuse (BInt) : +1 Explosion par niveau → donnee-vo
- `DPG 03 l.1287-1292` **[talent·neuf]** Tireless (BE) : ignore 1+niveau États Exténué → donnee-vo (≠ `talents.json#infatigable`, qui porte sur l'encombrement et la Force)
- `DPG 03 l.1293-1299` **[talent·neuf]** Underminer (BAg) : À Terre sans pénalité ; +20 contre Surpris par en dessous → donnee-vo
- `DPG 03 l.1300-1307` **[talent·neuf]** Whirlwind of Death (1) : 1 Chance, frappe tous les Engagés → donnee-vo

#### Rancunes
- `DPG 03 l.1308-1347` **[règle·neuf]** Livre des Rancunes : 3 de départ (1 de sang au plus), nouvelles en fin de séance (-1 Chance par rancune de plus) → systeme-manquant (sonde `rancune|grudge` sur `src/engine`, `src/data` : lore seul)
- `DPG 03 l.1348-1355` **[règle·neuf]** Coupable : Animosité ; rancune de sang : Haine ; résolue 25 PX, de sang 50 → systeme-manquant (`psychology.json#haine` présent, déclencheur absent)
- `DPG 03 l.1356-1366` **[règle·neuf]** Rancunes de groupe (25/50 PX) → systeme-manquant
- `DPG 03 l.1367-1371` **[règle·neuf]** Mort : nouveau PJ avec la moitié des PX, -25 par rancune ouverte (-50 de sang) → systeme-manquant
- `DPG 03 l.1372-1392` **[table·neuf]** Restitutions suggérées (7 types, p. 87) → systeme-manquant

### 04. Steel and Fire (974 l.)
- `DPG 04 l.1-97` récit : ingénierie, Sven Hasselfriesian (PNJ sans profil), gromril, mines ; accroche « A Covert Operation ».

#### Gromril, atouts et défauts
- `DPG 04 l.98-104` **[règle·republie]** Armure de gromril : Raffiné 1, Durable 4 ; aucune Blessure critique sauf à 0 Blessure → variante: LRCC 71 (`docs/raw/4e/catalogue-equipement.md`, « [LRCC 71] Gromril » ; non saisi ; diffère : Raffiné 1 et Durable 4 au lieu d'Incassable)
- `DPG 04 l.105-111` **[règle·republie]** Armes de gromril : Durable 4 ; haches Dévastatrice, marteaux Percutante ; prix ×128 → variante: LRCC 71 (Incassable chez LRCC ; prix et atouts neufs)
- `DPG 04 l.112-118` **[objet·neuf]** Accroche « The King's Gift » (heaume de gromril) → scenario
- `DPG 04 l.122-126` **[qualité·republie]** Crewed (n) → present:qualities.json#arme-d-equipe
- `DPG 04 l.127-133` **[qualité·republie]** Salvo (n) → variante:qualities.json#salve (le Rechargement rend 1 munition par DR atteint ; Incident sur 00 = touches égales au reste)
- `DPG 04 l.134-142` **[qualité·republie]** Spread (n) → present:qualities.json#tir-de-zone

#### Armes de mêlée (l.151-173)
- `DPG 04 l.151-173` **[arme·neuf]** Dwarf Axe 1 CO, Enc 1, Courante, +BF+4, Taille → variante:trappings.json#arme-simple (+Taille)
- `DPG 04 l.151-173` **[arme·republie]** Dwarf Warhammer 1 CO, 1, Courante, +4, Assommante → variante: ADE I « Marteau nain » (3 CO, Enc 2, Limitée)
- `DPG 04 l.151-173` **[arme·neuf]** Whirling blades of death 5 CO, 2, Rare, Longue, +5, Fléau, Perturbante/Taille/Percutante/Épuisante/Enroulement → donnee-vo
- `DPG 04 l.151-173` **[arme·neuf]** Dwarf Greataxe 4 CO, 3, Courante, +6, Taille/Percutante/Épuisante → variante:trappings.json#grande-hache (Courante au lieu de Limitée)
- `DPG 04 l.151-173` **[arme·neuf]** Dwarf Greathammer 4 CO, 3, +7, Dévastatrice/Assommante → variante:trappings.json#marteau-de-guerre (3 CO, +6, Lente)
- `DPG 04 l.151-173` **[arme·neuf]** Dwarf Pick 1 CO, 3, +6, Dévastatrice/Empaleuse → variante:trappings.json#pioche-a-deux-mains (9 pa, +5, Lente)
- `DPG 04 l.151-173` **[arme·neuf]** Steam Drill 12 CO, 3, Rare, +6, Percutante/Empaleuse, groupe Ingénierie → donnee-vo
- `DPG 04 l.151-173` **[arme·neuf]** Cog Axe 15 CO, 1, Exotique, +4, Taille/Perforante/Piège-lame → donnee-vo
- `DPG 04 l.151-173` **[arme·neuf]** Steam Gauntlet 40 CO, 1, Exotique, Personnelle, +7, Assommante/Bouclier 1 → donnee-vo
- `DPG 04 l.151-173` **[règle·neuf]** Groupe d'armes de mêlée « Engineering » → donnee-vo

#### Armes à distance et munitions (l.174-228)
- `DPG 04 l.174-228` **[arme·republie]** Dwarf Handgun 6 CO, 2, Limitée, 50, +10, Recharge 3, Incident sur 00 seul → variante: ADE I « Arquebuse naine » (9 CO, Rare, 30, +8)
- `DPG 04 l.174-228` **[arme·republie]** Dwarf Pistol 12 CO, 0, Rare, 20, +10, Empaleuse, Recharge 1 → variante: ADE I « Pistolet nain » (18 CO, Enc 1, 30, +8)
- `DPG 04 l.174-228` **[arme·republie]** Dwarf Crossbow 5 CO, 2, Courante, 60, +10, Empaleuse, Recharge 1 → variante:trappings.json#arbalete (+10, Empaleuse) ; ADE I diffère aussi (9 CO, 80, +9)
- `DPG 04 l.174-228` **[arme·neuf]** Drakegun 20 CO, 3, Rare, 30, +12, En flammes, Recharge 4 → donnee-vo
- `DPG 04 l.174-228` **[arme·neuf]** Trollhammer Torpedo 5 CO, 1, Exotique, 40, +14, Recharge 6 → donnee-vo
- `DPG 04 l.174-228` **[arme·republie]** Drakefire Pistol 25 CO, 1, Exotique, 20, +11, Recharge 4 → variante: ADE I « Pistolet Drac de feu » (+8, Spécial)
- `DPG 04 l.174-228` **[arme·neuf]** Repeating Dwarf Handgun 10 CO, 3, Exotique, 50, +10, Recharge 4, Répétition 3 → variante:trappings.json#arquebus-a-repetition (30, +9, Recharge 5, Répétition 4)
- `DPG 04 l.174-228` **[arme·neuf]** Grudge-raker 15 CO, 2, Exotique, 30, +10, Explosion 1, Salve 2 → donnee-vo
- `DPG 04 l.174-228` **[arme·neuf]** Blasting Charge 2 CO, 0, Limitée, BF, +12, Explosion 2 → donnee-vo (`trappings.json#bombe` différente)
- `DPG 04 l.174-228` **[arme·republie]** Cinderblast Bomb 3 CO, Exotique, BF×2, +10, Explosion 5 → variante:trappings.json#bombe-calcinante (BF, +14, Explosion 3)
- `DPG 04 l.174-228` **[arme·neuf]** Dwarf Throwing Axe 1 CO, 1, BF×2, +4, Taille → variante:trappings.json#hache-de-lancer (+3)
- `DPG 04 l.180-186` **[objet·republie]** Munitions : 12 balles 3/3, 12 carreaux 5/-, 12 tirs Drac de feu 1 CO (Rare, ou Activité) → variante:trappings.json#balle-et-poudre et #carreau (prix des carreaux égal ; Drac de feu : ADE I 4/-)

#### Armures (l.229-256)
- `DPG 04 l.229-256` **[armure·neuf]** Gromril Breastplate 1280 CO, 3 PA → variante: LRCC 71 (3 PA ; prix, Durable 4, Raffiné 1)
- `DPG 04 l.229-256` **[armure·republie]** Gromril Open Helm 256 CO, 3 PA, -10 % Perception → variante: Middenheim 02 l.1285 « Heaume de Gromril » (100 CO ; Raffiné, Incassable)
- `DPG 04 l.229-256` **[armure·neuf]** Gromril Bracers 1024 CO, Plate Leggings 1280 CO (-10 Discrétion), Helm 384 CO (-20 % Perception), 3 PA → variante: LRCC 71 (prix, atouts)
- `DPG 04 l.229-256` **[armure·neuf]** Mail Skirt 1 CO, Enc 2, Limitée, 2 PA, Flexible/Partielle → variante:trappings.json#chausses-de-mailles (2 CO, Enc 3, sans Partielle)
- `DPG 04 l.229-256` **[armure·neuf]** Miner's Helm 2 CO, 1, 2 PA, Partielle, -10 % Perception, porte-bougie → variante:trappings.json#heaume-ouvert (mêmes chiffres, nom et éclairage propres)

#### Éclairage, outils, héritages (l.257-350)
- `DPG 04 l.257-350` **[objet·republie]** Bougies (douzaine) 1/-, 10 yards → present:trappings.json#bougie
- `DPG 04 l.257-350` **[objet·neuf]** Candélabre 4/-, 15 yards → donnee-vo
- `DPG 04 l.257-350` **[objet·republie]** Lanterne/Torche 12/-, 20 yards → present:trappings.json#lanterne
- `DPG 04 l.257-350` **[objet·republie]** Lampe tempête 1 CO, 20/30 yards → present:trappings.json#lampe-tempete
- `DPG 04 l.257-350` **[objet·neuf]** Brasero 2 CO, Enc 2, 40 yards → donnee-vo (seul `props.json#brasero`, décor)
- `DPG 04 l.257-350` **[objet·neuf]** Étendard de clan 8 CO, Enc 3, Limitée ; porte une rune de protection à 12 yards → variante:trappings.json#etendard (sans prix)
- `DPG 04 l.257-350` **[objet·neuf]** Metal Foil Sheets 1/6 ; Reckoner's Log 10 CO, Enc 3 (1 en parchemin) ; Stone Tablet 2/- → donnee-vo
- `DPG 04 l.257-350` **[objet·republie]** Trade Tools 3 CO, Enc 1, Rare → present:trappings.json#outils-professionnels
- `DPG 04 l.257-350` **[objet·republie]** Workshop 80 CO, Exotique → present:trappings.json#atelier
- `DPG 04 l.257-350` **[objet·neuf]** Shield Platform 15 CO, Enc 4 : 2 porteurs, monture de taille Grande, accepte des runes → donnee-vo
- `DPG 04 l.257-350` **[objet·neuf]** Oathstone 25 CO, Enc 3 : +20 contre le déplacement forcé, pas de bonus de surnombre/flanc, -20 Esquive → donnee-vo
- `DPG 04 l.257-350` **[objet·neuf]** Anvil of Doom 1000 CO, Enc 20 : +20 aux Tests étendus de runes, couvert lourd, +20 pour dissiper à 2 yards → systeme-manquant (#7464)

#### Artillerie (l.351-466)
- `DPG 04 l.351-357` **[règle·neuf]** Catapulte = groupe d'armes distinct → present:weaponGroups.json#catapulte ; équipe de 3, -10 par servant manquant (l.355-357)
- `DPG 04 l.358-369` **[table·neuf]** Incidents de tir D100 (01-45, 46-85, 86-00) → variante:artillery-misfire.json#artillery-misfire (AA : d10, armes à Salve)
- `DPG 04 l.351-466` **[véhicule-arme·republie]** Swivel Gun 20 CO, 5, Limitée, 30, +15, Recharge 4, Dispersion 3 → variante:siege-engines.json#pierrier (Rare, +14)
- `DPG 04 l.351-466` **[arme·republie]** Bombard 40 CO, 30, 50, +10, Explosion 2, Équipe 2, Recharge 4 → variante:siege-engines.json#canon-petit (Explosion, disponibilité)
- `DPG 04 l.351-466` **[arme·neuf]** Dwarf Mortar 45 CO, 30, Rare, 75, +10, Équipe 2, Recharge 3 → variante:siege-engines.json#mortier (50 CO, Enc 50, 100, Équipe 3, Recharge 4)
- `DPG 04 l.351-466` **[arme·republie]** Field Cannon 100 CO, 50, Rare, 75, +14, Équipe 3, Recharge 6 → variante:siege-engines.json#canon-moyen (Exotique, Explosion 2) (p. 100)
- `DPG 04 l.351-466` **[arme·neuf]** Grudge Thrower 40 CO, 60, 50, +15, Imprécise, Équipe 3, Recharge 3 → variante:siege-engines.json#catapulte-moyenne (Enc 40, 100)
- `DPG 04 l.351-466` **[arme·republie]** Bolt Thrower 40 CO, 30, 100, +13, Précise/Empaleuse/Perforante, Équipe 3, Recharge 3 → variante:siege-engines.json#baliste (30 CO, 150, +12, Équipe 2)
- `DPG 04 l.351-466` **[arme·neuf]** Firethrower 25 CO, 5, Rare, 15, +9, 1+DR En flammes, Dispersion 4 → donnee-vo
- `DPG 04 l.351-466` **[arme·republie]** Flame Cannon 300 CO, 75, 30, +11, Équipe 3, Recharge 6, Dispersion 6 → variante:siege-engines.json#canon-a-flammes-nain-ade2 (200 CO, 60, Explosion 5, Recharge 3, Équipe 4)
- `DPG 04 l.351-466` **[arme·neuf]** Dwarf Volley Gun 15 CO, 5, 30, +10, Salve 10, Équipe 2 → variante:siege-engines.json#canon-a-repetition (10 CO, 50, +9, Salve 7)
- `DPG 04 l.351-466` **[arme·republie]** Organ Gun 250 CO, 60, 50, +13, Explosion 1, Équipe 3, Salve 4 → variante:siege-engines.json#canon-a-repetition-feu-d-enfer (500 CO, 100, +10, Salve 9)
- `DPG 04 l.351-466` **[arme·neuf]** Goblin-hewer 150 CO, 50, 50, +10, Taille, Équipe 3, Recharge 2, Salve 8 → donnee-vo
- `DPG 04 l.434-446` **[PNJ·neuf]** Accroche « Illegal Experiments » (Alfrik Nunhesson), sans profil → scenario

#### Armes installées (l.467-542)
- `DPG 04 l.467-542` **[arme·neuf]** Clattergun 15 CO, 50, +10, Recharge 4, Dispersion 2 → donnee-vo
- `DPG 04 l.467-542` **[arme·neuf]** Breaker Cannon 60 CO, 60, +12, Explosion 2, Équipe 2, Recharge 4 → donnee-vo
- `DPG 04 l.467-542` **[arme·neuf]** Tempest Cannon 150 CO, 120, +15, Équipe 3, Recharge 6 → donnee-vo
- `DPG 04 l.467-542` **[arme·neuf]** Thunder Cannon 500 CO, 200, +20, Équipe 5, Recharge 10 ; Métier (Ingénierie) Intermédiaire pour viser → donnee-vo
- `DPG 04 l.467-542` **[arme·neuf]** Steam Gun 10 CO, 5, +8, Recharge 3, Dispersion 5 → donnee-vo
- `DPG 04 l.467-542` **[arme·neuf]** Brimstone Gun 25 CO, 30, +12, En flammes, Répétition 3 → donnee-vo
- `DPG 04 l.467-542` **[arme·neuf]** Nautilus Torpedo Tube 250 CO, 100, +14, Explosion 4, Recharge 8 → donnee-vo
- `DPG 04 l.467-542` **[arme·neuf]** Aerial Bomb 3 CO, 50 (vertical), +10, Explosion 3 → donnee-vo
- `DPG 04 l.467-542` **[arme·neuf]** Grudgebuster Bomb 10 CO, +10, Explosion 6, second souffle Explosion 3 (raté sur 9-10) → donnee-vo

#### Véhicules (l.543-897)
- `DPG 04 l.543-575` **[règle·republie]** Profil de véhicule ; -1 aux Tests par 10 % de surcharge ; réparation temporaire Métier -10, 1d10+DR → variante: MDG 13 l.647 (réparations temporaires ; Tests, Métier et effets diffèrent)
- `DPG 04 l.543-897` **[véhicule·neuf]** Earth Borer Cab 200 CO, équipage 4, Move 3, E 50, B 50 → donnee-vo
- `DPG 04 l.543-897` **[véhicule·neuf]** Borer Drill Bit 40 CO, E 80, B 10 ; Move 1 en forant → donnee-vo
- `DPG 04 l.543-897` **[véhicule·neuf]** Kolbrokdul Mining Carriage 150 CO, 1, Move 6, E 55, B 60, charge 200, +100 par wagonnet → donnee-vo
- `DPG 04 l.597-607` **[objet·neuf]** Accroche « Runaway Drill » → scenario
- `DPG 04 l.608-635` **[règle·neuf]** Skycraft : Test +20 au décollage et à l'atterrissage, Critique = perte d'altitude → systeme-manquant (sonde `airship|gyrocopt|aéronef` sur `src/engine`, `src/data`, sources VF : récit seul dans LRC ; EIR VO non autorisée)
- `DPG 04 l.543-897` **[véhicule·neuf]** Gyrocopter 250 CO, 1, Move 20, E 40, B 10 ; Move ×5 sur Test → donnee-vo
- `DPG 04 l.543-897` **[véhicule·neuf]** Gyrobomber 350 CO, 1, Move 15, E 45, B 10 → donnee-vo
- `DPG 04 l.543-897` **[véhicule·neuf]** War Balloon 800 CO, 2, Move 4, E 45, B 15 ; -20 Perception pour le repérer → donnee-vo
- `DPG 04 l.543-897` **[véhicule·neuf]** Airship petit/moyen/grand 1000/2000/5000 CO, équipage 2/3/10, Move 6, E 35/40/50, B 15/20/30 → donnee-vo
- `DPG 04 l.543-897` **[véhicule·neuf]** Variantes « fast » (+25 %, E 5) et « Pack Mule » (300 Enc, 250 armé, -25 %) → donnee-vo (l.679-701)
- `DPG 04 l.710-714` **[PNJ·neuf]** Accroche « Conspiracy in the Darklands » → scenario
- `DPG 04 l.543-897` **[véhicule·republie]** Longship 250 CO, 32, E 50, B 60, charge 100 → present:vehicles.json#langskip (le DPG ajoute un Breaker Cannon et Move 6 à 8 rameurs, l.769-773)
- `DPG 04 l.543-897` **[véhicule·neuf]** Gunboat 750 CO, 8, Move 4, E 60, B 120 ; 2 PA (éperon 5) → donnee-vo
- `DPG 04 l.543-897` **[véhicule·neuf]** Steam Barge 500 CO, 4, Move 3, E 55, B 90, charge 600 (800 au texte) → donnee-vo
- `DPG 04 l.543-897` **[véhicule·neuf]** Monitor 1000 CO, 20, Move 6, E 65, B 150 → donnee-vo
- `DPG 04 l.543-897` **[véhicule·neuf]** Ironclad 2000 CO, 75, Move 6, E 70, B 200 → donnee-vo
- `DPG 04 l.543-897` **[véhicule·neuf]** Dreadnought 5000 CO, 120, Move 6, E 80, B 300 → donnee-vo
- `DPG 04 l.543-897` **[véhicule·neuf]** Nautilus Submersible 2500 CO, 20, Move 4, E 60, B 120 → donnee-vo
- `DPG 04 l.825-841` **[règle·neuf]** Plongée : 30 yards, 1 h puis suffocation (3 h de surface), Move 2 ; E +0 toutes les 10 min plus bas, échec 30 Blessures → systeme-manquant (sonde `sous-marin|submersible` : MDG récit seul)
- `DPG 04 l.842-863` **[PNJ·neuf]** Accroches « Slaughter at Blood River » et « Captain Nihmok » → scenario
- `DPG 04 l.864-888` **[arme·neuf]** Torpedo 500 CO, Enc 100, 1000, +14, Dévastatrice/Dangereuse, Recharge 5 → donnee-vo
- `DPG 04 l.889-897` **[table·neuf]** Incidents de torpille D100 → systeme-manquant (avec la plongée)
- `DPG 04 l.867-869` **[PNJ·neuf]** Accroche « The Guns of Navak-Rhon » → scenario

#### Armes runiques de renom (l.898-974), sans profil chiffré
- `DPG 04 l.898-974` **[objet·neuf]** Barrakul (épée, ignore les protections non magiques) → scenario
- `DPG 04 l.898-974` **[objet·neuf]** Bryngandaz (pioche) → scenario
- `DPG 04 l.898-974` **[objet·neuf]** Ghal Maraz (« Two Hammer Theory ») → scenario
- `DPG 04 l.898-974` **[objet·neuf]** Gnoldron (marteau, foudre) → scenario
- `DPG 04 l.898-974` **[objet·neuf]** Grimmaz (hache, vitesse, brise les armes) → scenario

### 05. Runesmithing (479 l.), ticket #7464
- `DPG 05 l.1-60` récit : guilde, apprentis, lois de possession, forge du karak.
- `DPG 05 l.61-76` **[activité·neuf]** Forge Rune (Activité) et Enclumes du Destin → systeme-manquant (#7464)
- `DPG 05 l.77-98` **[PNJ·neuf]** Conseils de campagne, faussaires de Kemperbad → scenario
- `DPG 05 l.99-110` **[règle·neuf]** Test étendu, 1 par semaine ou Activité : Runesmithing +0, rune majeure -20 ; outils de forgeron et atelier → systeme-manquant (#7464)
- `DPG 05 l.111-130, 136-142` **[règle·neuf]** Règles de Trois, de Forme, de Jalousie et d'Orgueil (100 yards) → systeme-manquant (#7464)
- `DPG 05 l.131-135` **[règle·neuf]** Défaut volontaire : +5 DR → systeme-manquant (#7464)
- `DPG 05 l.143-153` **[table·neuf]** Défauts runiques 1d10 (5 entrées) → systeme-manquant (#7464)

#### Runes d'armes (l.157-241), DR requis entre parenthèses ; `[rune·neuf]` sauf mention
- `DPG 05 l.157-241` **[rune·neuf]** Cleaving (10) → systeme-manquant (#7464)
- `DPG 05 l.157-241` **[rune·neuf]** Grudge (10) → systeme-manquant (#7464)
- `DPG 05 l.157-241` **[rune·neuf]** Might (10) → systeme-manquant (#7464)
- `DPG 05 l.157-241` **[rune·neuf]** Retribution (12) → systeme-manquant (#7464)
- `DPG 05 l.157-241` **[rune·republie]** Speed (10), voir MDG 06 « Rune de Vitesse » (+10 Initiative) → systeme-manquant (#7464)
- `DPG 05 l.157-241` **[rune·neuf]** Cutting (10) → systeme-manquant (#7464)
- `DPG 05 l.157-241` **[rune·republie]** Striking (14), voir MDG 06 « Rune de Frappe » (+10 CC) → systeme-manquant (#7464)
- `DPG 05 l.157-241` **[rune·neuf]** Daunting (14) → systeme-manquant (#7464)
- `DPG 05 l.157-241` **[rune·neuf]** Fire (16) → systeme-manquant (#7464)
- `DPG 05 l.157-241` **[rune·neuf]** Fury (15) → systeme-manquant (#7464)
- `DPG 05 l.157-241` **[rune·neuf]** Majeure Alaric the Mad (30) → systeme-manquant (#7464)
- `DPG 05 l.157-241` **[rune·neuf]** Majeure Breaking (20) → systeme-manquant (#7464)
- `DPG 05 l.157-241` **[rune·neuf]** Majeure Flight (20) → systeme-manquant (#7464)
- `DPG 05 l.157-241` **[rune·neuf]** Majeure Skalf Blackhammer (28) → systeme-manquant (#7464)
- `DPG 05 l.157-241` **[rune·neuf]** Majeure of the Slayer (20) → systeme-manquant (#7464)
- `DPG 05 l.157-241` **[rune·neuf]** Majeure Snorri Spangelhelm (22) → systeme-manquant (#7464)
- `DPG 05 l.157-241` **[rune·neuf]** Majeure Haste (20) → systeme-manquant (#7464)

#### Runes d'armures (l.242-274)
- `DPG 05 l.242-274` **[rune·neuf]** Fortitude (14), LRCC 71 cite une « Rune majeure d'inflexibilité » à +10 E → systeme-manquant (#7464)
- `DPG 05 l.242-274` **[rune·neuf]** Iron (12) → systeme-manquant (#7464)
- `DPG 05 l.242-274` **[rune·neuf]** Resistance (12) → systeme-manquant (#7464)
- `DPG 05 l.242-274` **[rune·neuf]** Shielding (12) → systeme-manquant (#7464)
- `DPG 05 l.242-274` **[rune·neuf]** Stone (10) → systeme-manquant (#7464)
- `DPG 05 l.242-274` **[rune·neuf]** Force (14) (le texte du livre la nomme « Rune of Impact », p. 128) → systeme-manquant (#7464)
- `DPG 05 l.242-274` **[rune·neuf]** Majeure Adamant (22) → systeme-manquant (#7464)
- `DPG 05 l.242-274` **[rune·neuf]** Majeure Gromril (20) → systeme-manquant (#7464)
- `DPG 05 l.242-274` **[rune·neuf]** Majeure Steel (20) → systeme-manquant (#7464)

#### Talismans (l.275-334)
- `DPG 05 l.275-334` **[rune·republie]** Clear Sight (8), voir MDG 06 « Clairvoyance » → systeme-manquant (#7464)
- `DPG 05 l.275-334` **[rune·neuf]** Truth (8) (le texte du livre la nomme « Runes of Disclosure », p. 129) → systeme-manquant (#7464)
- `DPG 05 l.275-334` **[rune·neuf]** Restoration (10) → systeme-manquant (#7464)
- `DPG 05 l.275-334` **[rune·neuf]** Spellbreaking (10) → systeme-manquant (#7464)
- `DPG 05 l.275-334` **[rune·neuf]** Spelleating (10) → systeme-manquant (#7464)
- `DPG 05 l.275-334` **[rune·neuf]** Warding (15) → systeme-manquant (#7464)
- `DPG 05 l.275-334` **[rune·republie]** Far Sight (10), voir MDG 06 « Vision Lointaine » (1,5 mille au lieu de 1) → systeme-manquant (#7464)
- `DPG 05 l.275-334` **[rune·neuf]** Furnace (10) → systeme-manquant (#7464)
- `DPG 05 l.275-334` **[rune·neuf]** Luck (10) → systeme-manquant (#7464)
- `DPG 05 l.275-334` **[rune·neuf]** Majeure Balance (20) → systeme-manquant (#7464)
- `DPG 05 l.275-334` **[rune·neuf]** Majeure Industry (20) → systeme-manquant (#7464)
- `DPG 05 l.275-334` **[rune·neuf]** Majeure Kingship (24) → systeme-manquant (#7464)
- `DPG 05 l.275-334` **[rune·neuf]** Majeure Passage (20) → systeme-manquant (#7464)
- `DPG 05 l.275-334` **[rune·neuf]** Majeure Spite (24) → systeme-manquant (#7464)

#### Protection (l.335-375, et Slowness l.376-382), portée 6 yards
- `DPG 05 l.335-375` **[rune·neuf]** Discovery (8) → systeme-manquant (#7464)
- `DPG 05 l.335-375` **[rune·neuf]** Enemy Detection (8), nommée en VF (ADE I 05, MDG 06) → systeme-manquant (#7464)
- `DPG 05 l.335-375` **[rune·neuf]** Locking (6), nommée en VF (ADE I 05) → systeme-manquant (#7464)
- `DPG 05 l.335-375` **[rune·neuf]** Alarm (8) → systeme-manquant (#7464)
- `DPG 05 l.335-375` **[rune·neuf]** Battle (18) → systeme-manquant (#7464)
- `DPG 05 l.335-375` **[rune·neuf]** Purification (10) → systeme-manquant (#7464)
- `DPG 05 l.335-375` **[rune·neuf]** Retribution (8), homonyme de la rune d'arme → systeme-manquant (#7464)
- `DPG 05 l.335-375` **[rune·neuf]** Courage (14) → systeme-manquant (#7464)
- `DPG 05 l.335-375` **[rune·neuf]** Sanctuary (10) → systeme-manquant (#7464)
- `DPG 05 l.335-375` **[rune·neuf]** Slowness (12) → systeme-manquant (#7464)
- `DPG 05 l.335-375` **[rune·neuf]** Verminkill (10), nommée en VF (ACE 08) → systeme-manquant (#7464)
- `DPG 05 l.335-375` **[rune·neuf]** Majeure Expel Chaos (20) → systeme-manquant (#7464)
- `DPG 05 l.335-375` **[rune·neuf]** Majeure Grimnir (22) → systeme-manquant (#7464)
- `DPG 05 l.335-375` **[rune·neuf]** Majeure Grungni (22) → systeme-manquant (#7464)
- `DPG 05 l.335-375` **[rune·neuf]** Majeure Stromni Redbeard (20) → systeme-manquant (#7464)
- `DPG 05 l.335-375` **[rune·neuf]** Majeure Valaya (22) → systeme-manquant (#7464)

#### Ingénierie (l.376-460)
- `DPG 05 l.376-460` **[rune·neuf]** Accuracy (14) → systeme-manquant (#7464)
- `DPG 05 l.376-460` **[rune·neuf]** Burning (16) → systeme-manquant (#7464)
- `DPG 05 l.376-460` **[rune·neuf]** Forging (10) → systeme-manquant (#7464)
- `DPG 05 l.376-460` **[rune·neuf]** Penetrating (14) → systeme-manquant (#7464)
- `DPG 05 l.376-460` **[rune·neuf]** Reloading (12) → systeme-manquant (#7464)
- `DPG 05 l.376-460` **[rune·neuf]** Seeking (10) → systeme-manquant (#7464)
- `DPG 05 l.376-460` **[rune·neuf]** Stalwart (14) → systeme-manquant (#7464)
- `DPG 05 l.376-460` **[rune·neuf]** Valiant (10) → systeme-manquant (#7464)
- `DPG 05 l.376-460` **[rune·neuf]** Majeure Defence (20) → systeme-manquant (#7464)
- `DPG 05 l.376-460` **[rune·neuf]** Majeure Disguise (20) → systeme-manquant (#7464)
- `DPG 05 l.376-460` **[rune·neuf]** Majeure Immolation (20) → systeme-manquant (#7464)
- `DPG 05 l.376-460` **[rune·neuf]** Majeure Skewering (22) → systeme-manquant (#7464)

#### Runes de l'Enclume (l.461-471)
- `DPG 05 l.461-471` **[rune·neuf]** Hearth and Home (Test Runesmithing -20, 25 yards) → systeme-manquant (#7464)
- `DPG 05 l.461-471` **[rune·neuf]** Oath and Steel (+2 PA) → systeme-manquant (#7464)
- `DPG 05 l.461-471` **[rune·neuf]** Wrath and Ruin (12 Dégâts) → systeme-manquant (#7464)
- `DPG 05 l.472-479` récit : autres runes, runes ancestrales, création.

### 06. Honoured Ancestors (349 l.)
- `DPG 06 l.1-64` récit : croyances, les dieux ancêtres, prêtrise (runes limitées au dieu : #7464), prêtres itinérants.
- `DPG 06 l.65-95` **[table·neuf]** Calendrier nain : noms khazalid des mois et jours spéciaux → donnee-vo (`calendarMonths.json` sans ces noms)
- `DPG 06 l.96-117` récit : temples, organisation des cultes.
- `DPG 06 l.118-154` **[dieu·republie]** Grungni : fêtes (4), commandements, listes de runes → variante:gods.json#grungni (commandements et fêtes absents)
- `DPG 06 l.155-189` **[dieu·republie]** Valaya → variante:gods.json#valaya (idem)
- `DPG 06 l.190-218` **[dieu·republie]** Grimnir → variante:gods.json#grimnir (grand temple : Karak Kadrin, p. 139)
- `DPG 06 l.219-227` **[dieu·neuf]** Gazul (grand temple Karaz-a-Karak) → donnee-vo (VF : mentions dans ADE I, MDG, LRC ; absent de `gods.json`)
- `DPG 06 l.228-260` **[dieu·neuf]** Smednir (Karak Azul, Hexenstag) → donnee-vo
- `DPG 06 l.261-275` **[dieu·neuf]** Thungni (Karaz-a-Karak) → donnee-vo
- `DPG 06 l.276-315` **[dieu·neuf]** Morgrim (Zhufbar, Sonnstill) → donnee-vo
- `DPG 06 l.127-135, 164-168, 204-206, 247-249, 271-275, 285-287` **[table·neuf]** Runes accessibles par culte → systeme-manquant (#7464)
- `DPG 06 l.316-339` récit : vénération des ancêtres. `l.332-339` **[règle·neuf]** 3 commandements → donnee-vo
- `DPG 06 l.340-349` récit : autels de clan.

### Index et dos (`00`, `07`, `08`)
- Rien à recenser. `08` porte la publicité de *Tribes and Tribulations*, pas un texte du DPG.

---

### Contradictions internes au livre
- Tempest Cannon : « +50 % de portée, +2 Dégâts » (`04 l.431-433, 527-529`), table 120 et +15 contre Field Cannon 75 et +14.
- Swivel Gun : Explosion 2 au texte (`l.422-424`), Dispersion 3 à la table.
- Steam Barge : charge 600 à la table, 800 au texte.
- Volley Gun : Projectiles (Poudre noire) au texte, Ingénierie pour toute la section.
- Listes de culte (`06`) : runes citées sans description dans le livre (Blasting, Preservation, Warmth, Warning, Water, Healing, Light, Silence, Fear, Signalling, Smiting, Fate, Fortune, Communication). « Rune de Lumière » est nommée en VF (ADE I, ACE).

### Non vérifié
- Magic Defiance, Spellbreaking, l'Enclume supposent un Test de Force Mentale par Résistance à la Magie que ni le LDB (DR -2) ni le CRB 5e (-3 DR) ne décrivent aux passages lus : règle de base visée à identifier avant d'intégrer (#7464).
- « Delving Encounter » (`04`, Mining Carriage) renvoie à une règle absente du DPG (probablement *Lords of Stone and Steel*).
- Présence dans le moteur des règles de possessions requises et de groupe d'armes Ingénierie de mêlée : non sondée.
- Effets des origines et des niveaux comparés sur les listes seules ; `careerLevels.json` n'a été lu que pour Brise-fer et Patrouilleur des karak.

## Inventaire VO — *Salzenmund : City of Salt & Silver* (SALZ)

Tickets : MyEdO/game#7469 « Suppléments VO hors registre : inventaire des entités de 31 livres, puis curation de ce que la VF ne couvre pas » ; #5400 « Source : Salzenmund n'est pas registré, son schéma de progression et ses titres de niveau restent hors chaîne » (réponse ci-dessous).

### En tête
**Système(s) fourni(s) (#5400)** — deux systèmes qu'aucun livre autorisé sondé ne couvre :
1. **Contrebande** (SALZ 18 l.30-176) : le joueur gagne une boucle complète (offre, cargaison, remise, bakchich, vente, événements, rumeurs).
2. **Exploitation minière** (SALZ 16 l.124-284) : le joueur gagne prospection, filon, personnel, matériel, revenu et événements mensuels d'une mine à lui.

La carrière **Overland Smuggler** (18 l.178-221) est une donnée neuve (variante terrestre de `contrebandier`), pas un système.

**Disposition proposée : registre** (les deux systèmes l'admettent ; DSLF 063 l.9 renvoie déjà à SALZ pour les réseaux de Gunna von Sperren).

**Apports hors système** : origines Salzenmunder, clans nains Cragforge et Grumsson ; esprits du Laurelorn (profil et 4 gabarits) ; table des Masques norses ; gazetteer chiffré du Nordland ; tables de Chokan et règles locales ; gobelins génériques et pièges.

**Déjà porté** : origine Humains (Nordland) (`species.json#humains-nordland`, Middenheim) ; 4 ports (`naval-ports.json`, MDG).

**La ville** : liste des quartiers et établissements en fin de document.

### Classement et sondes
Sondes (VÉRIFIÉ pour l'absence au catalogue) : S1 = recherche regex sur `label`/`id` de tous les `src/data/*.json`, noms EN et FR ; S2 = `git grep -i` sur `src/data`, `projets`, `docs/raw`, `src/engine` ; S3 = `rg` sur les dossiers VF de `Source/`. Une absence vaut pour les termes sondés (SUPPOSÉ pour un synonyme non essayé). « scenario » se juge sur la nature (nommé, local), sans sonde par ligne.
Profils : ordre `M CC CT F E I Ag Dex Int FM Soc B`.

### 04 - Welcome to Salzenmund
- `SALZ 04 l.19-283, 285-347` **[récit·neuf]** Histoire, chronologie, peuple, année à Salzenmund (Silberfest, fêtes) — 1 ligne — scenario
- `SALZ 04 l.400-416` **[PNJ·neuf]** Theoderic Gausser (Or 7) — 4 58 38 40 41 59 43 42 51 61 45 18 — scenario (S1 `gausser`)
- `SALZ 04 l.416` **[objet·neuf]** Hafskjold (Bouclier d'Angmar) — Défensive renforcée : +3 DR aux Tests de Corps à corps en opposition — scenario (S1)
- `SALZ 04 l.416` **[arme·neuf]** Crow Feeder, Croc runique du Nordland — aucune valeur — scenario (S1 `croc|runefang`)
- `SALZ 04 l.418-434` **[PNJ·neuf]** Ingrid Gausser (Or 6) — 4 26 29 21 22 42 22 46 69 65 47 12 — scenario
- `SALZ 04 l.485-504` **[PNJ·neuf]** Werner Nikse (Or 6) — 4 50 33 38 43 38 35 35 48 37 48 14 — scenario (S1 `nikse`)
- `SALZ 04 l.504` **[arme·neuf]** Axe of Redhelm — *Ceaseless Cleaving* : touche blessante = +2 Blessures — scenario
- `SALZ 04 l.524-542` **[PNJ·neuf]** Maximilian von Kirscheschlage, bourgmestre (Or 1) — 4 31 34 30 33 42 46 43 49 33 50 12 — scenario
- `SALZ 04 l.650-671` **[PNJ·neuf]** Cap. Sigrun Neiding (Argent 4) — 4 50 33 48 52 39 51 29 40 31 30 17, Armure 2 — scenario
- `SALZ 04 l.674-680` **[règle·neuf]** Régiments (Seahawks, Boar's Teeth, Steinhafen Guard, East Watchers) — sans valeur — scenario
- `SALZ 04 l.689-698` **[règle·neuf]** Chevaliers de l'Étoile du Nord (ordre séculier) — sans règle — scenario
- `SALZ 04 l.700-722` **[PNJ·neuf]** Grand Maître Artur von Pretzer (le livre titre son profil « Maximilian von Kirscheschlage, Burgomeister (Gold 1) », p. 31) — 4 53 32 55 39 47 42 29 38 54 35 16, Armure 3 — scenario
- `SALZ 04 l.737-763` **[PNJ·neuf]** Magistra Sabine Flamius, alchimiste (Argent 4) — 4 33 28 24 43 29 33 45 60 42 22 14 — scenario (S1)
- `SALZ 04 l.772-776` **[règle·neuf]** Dieux mineurs : Stovarok, Loerk, Villich, Gnistre — sans Bénédiction ni Miracle — scenario (S1, S3 : absents)
- `SALZ 04 l.855-878` **[espèce·neuf]** Non-humains (clans, Skelfsider, Hayfoot, ogres) — récit — scenario
- `SALZ 04 l.375-377, 440-443, 634-636, 786, 842-853, 880-882, 896-897` **[récit·neuf]** Accroches d'aventure — 1 ligne — scenario

### 05 - A Visitor's Guide
- `SALZ 05 l.13-20` **[lieu·neuf]** Hôtelleries classées Fine / Average / Poor, prix du Livre de base p.302 — 3 rangs — scenario
- `SALZ 05 l.22-23` **[règle·neuf]** Péage d'entrée : 1 s piéton, +1 s cheval, +2 s charrette/coche ; exemptés nobles, chevaliers, Elfes sylvains, fermiers, guildes — scenario
- `SALZ 05 l.25` **[règle·neuf]** Armes et armures interdites intra-muros (plates, hast sauf bâton, fléaux, poudre plus grosse qu'un pistolet) — scenario
- `SALZ 05 l.30-134` **[récit·neuf]** Attraits, géographie, Ormsdeep, Salz, défenses, 3 accroches — 1 ligne — scenario

### 06 - The Zinnentor
- `SALZ 06 l.58-59` **[règle·neuf]** Bronze Tower : une créature Instable y perd le double de Blessures — scenario
- `SALZ 06 l.23-122` **[récit·neuf]** Château (7 tours, caves, tunnels) — 1 ligne — scenario
- `SALZ 06 l.79` **[objet·neuf]** Sablier d'Elstwater Keep — sans valeur — scenario
- `SALZ 06 l.281-301` **[PNJ·neuf]** Mother Agata von Durch, Grande Prêtresse (Or 1) — 4 35 31 35 45 30 40 26 45 51 42 16 — scenario (S3)
- `SALZ 06 l.228` **[maladie·neuf]** Dank Lung — nom seul, aucune règle — scenario
- `SALZ 06 l.353-358` **[lieu·neuf]** Hall of Whispering Masks (boutique de Knud) — récit — scenario
- `SALZ 06 l.358-380` **[table·neuf]** Masques norses, d10, 5 aspects : Kharnath (Frénésie + Résistance à la Magie ; pas de sorts ni prières ; +30 CC, +10 I, −20 Soc) ; Neiglen (Dur à cuire/*Hardy* ; −20 contre la maladie ; +20 E, −10 Ag, +5 Soc) ; Shornaal (Ambidextre, Distraire ; +10 I, +20 Ag, +10 Soc, −15 FM) ; Tchar (Intrigant, Seconde vue ; +20 Int, +10 FM ; Corruption si échec) ; Mermedus (Assaut féroce, Pied marin ; +50 Natation, respiration aquatique). Port > 1 h : Corruption modérée ; effet 1d10+4 jours — donnee-vo (S1 `masque`)
- `SALZ 06 l.144-275, 303-348, 385-391` **[récit·neuf]** Accroches et PNJ sans profil (Verena, université, hospice, ghoules, sceau Moltke) — 1 ligne — scenario

### 07 - Ulricshohe
- `SALZ 07 l.45-67` **[PNJ·neuf]** Lord Wolf Erich Granholm, Lecteur (Or 2) — 4 53 30 43 45 40 45 31 46 52 49 19, Armure 2, Égide/Ward 2 — scenario (S3)
- `SALZ 07 l.67` **[arme·neuf]** Frostbane — hache +8, Magique, ignore l'armure — scenario (S1)
- `SALZ 07 l.67` **[objet·neuf]** Wolfjaw Talisman — Ward 2 — scenario
- `SALZ 07 l.89-95` **[règle·neuf]** Grand Orrery, lieu de puissance : +2 DR aux sorts des Cieux ; si décisif, Test de FM Intermédiaire (+0) ou 1 Corruption — scenario (S2 `Orrery|planétaire` : non concluant, SUPPOSÉ)
- `SALZ 07 l.118-121` **[récit·neuf]** Silver Train mensuel — sans valeur — scenario
- `SALZ 07 l.182-191` **[règle·neuf]** Chokan, esprit corbeau (divination) — voir 12 l.154-169 — scenario
- `SALZ 07 l.194-198` **[récit·neuf]** Sanctuaire de Suth, prince-démon de Khorne — sans profil — scenario
- `SALZ 07 l.200-219` **[PNJ·neuf]** Olaf Knutssen, agitateur (Bronze 2) — 4 34 35 30 29 30 27 34 35 39 50 10 — scenario
- `SALZ 07 l.101-102, 123-127, 137-151, 165-166, 203-204` **[récit·neuf]** Accroches — 1 ligne — scenario

### 08 - Gnistreberg
- `SALZ 08 l.50-53` **[objet·neuf]** Bowl of Oblivion — relique de protection / invocation des morts, sans valeur — scenario (S1)
- `SALZ 08 l.129-152` **[PNJ·neuf]** Dag Olhauser, maître contrebandier (Argent 5) — 4 35 29 31 35 48 49 39 45 40 47 13, Armure 1 — scenario (S1, S3)
- `SALZ 08 l.175` **[règle·neuf]** Honest Burgher : contact criminel par Signes secrets (Voleur) ou Argot des voleurs — scenario
- `SALZ 08 l.181` **[récit·neuf]** Prime de 5 CO pour le meurtrier d'un garde des routes — scenario
- `SALZ 08 l.15-180` **[récit·neuf]** Temple de Morr, catacombes, tunnels, Bastion, 5 accroches — 1 ligne — scenario

### 09 - Walcheberg
- `SALZ 09 l.69-87` **[PNJ·neuf]** Wave Lord Otto Sider, Lecteur (Or 3) — 4 38 34 30 43 35 47 35 55 51 46 16, Ward 2 — scenario (S3 : nommé en MDG 03 et 10)
- `SALZ 09 l.87` **[objet·neuf]** Talisman palan — Ward (sans indice) — scenario
- `SALZ 09 l.137-155` **[PNJ·neuf]** Lector Germund Vorstell (Or 2) — 4 36 25 35 40 38 47 30 41 46 46 15 — scenario
- `SALZ 09 l.190` **[lieu·neuf]** Salzbad Baths : entrée 3 pence — scenario
- `SALZ 09 l.211` **[lieu·neuf]** Fosses de Steinhafen : entrée 2 pence à 2 CO — scenario
- `SALZ 09 l.216-218` **[règle·neuf]** Combats en fosse : duel, *Beast Bout*, *Duelling Circles* (équipes de 8-12 ; capitaine hors de combat = défaite ; butin + 25 % des paris) — donnee-vo (S2 : aucune Activité d'arène cherchée au-delà de `src/engine/activities.ts`, SUPPOSÉ)
- `SALZ 09 l.235` **[règle·neuf]** Redhelm Covenant : 8 victoires d'affilée = franchise de la ville + 100 CO — scenario
- `SALZ 09 l.228-233` **[lieu·neuf]** Walsturm : 60 pieds, 6 canons — scenario
- `SALZ 09 l.15-245` **[récit·neuf]** Temples, guildes, académie, École du Nord, 9 accroches — 1 ligne — scenario

### 10 - Seeufer
- `SALZ 10 l.28-29` **[lieu·neuf]** Wagonzaun : 10 pence par nuit et par chariot — scenario
- `SALZ 10 l.38-50` **[PNJ·neuf]** Bellowing Waldemar, pénitent (Bronze 0) — 4 39 27 45 42 29 41 33 31 45 34 16 — scenario
- `SALZ 10 l.15-53` **[récit·neuf]** Ruines, sangsues géantes (sans profil), accroche — 1 ligne — scenario

### 11 - Outside The Walls
- `SALZ 11 l.99-101` **[lieu·neuf]** Beeckerhoven : taxe de sortie 1 CO, atelier monétaire — scenario
- `SALZ 11 l.113` **[récit·neuf]** Chanvre de la vallée de la Rol — scenario
- `SALZ 11 l.6-160` **[récit·neuf]** Arrière-pays, Howling Kings, Mundurwald, Silver Hills, 7 bourgs, 10 accroches — 1 ligne — scenario

### 12 - Secrets of Salzenmund
- `SALZ 12 l.8-18, 26` **[créature·neuf]** Gnistre, élémentaire incarné de Chamon — aucun profil — scenario (S1)
- `SALZ 12 l.19-48` **[PNJ·neuf]** Haugfylk (5 esprits conseillers) — sans profil — scenario
- `SALZ 12 l.54-67` **[patron·neuf]** Réseaux Respectable Companions et Esben's Gang — sans valeur — scenario (S2 : `docs/raw/4e/crime-organise.md` porte Gunna von Sperren, DSLF)
- `SALZ 12 l.73-92` **[récit·neuf]** Doktor Festus et Tinean Fellowship — sans profil — scenario (S1 `festus`)
- `SALZ 12 l.98-120` **[PNJ·neuf]** Cap. Valir Staunt, prêtre de Stromfels (Argent 1), Bénédictions de Manann — 4 51 31 30 39 43 46 47 41 42 48 13 — scenario (carrière présente : `careers.json#pretre-de-stromfels`)
- `SALZ 12 l.135-139` **[règle·neuf]** Rêves du Guerrier cramoisi : après 8 nuits, 1 % ; Test de Calme Facile (+40) sinon Frénésie — scenario
- `SALZ 12 l.141-144` **[règle·neuf]** Fosses : 5 % de rêve rouge (10 % après une mort) ; Test de Calme Accessible (+20) — scenario
- `SALZ 12 l.156-169` **[table·neuf]** Chokan (5 % de réponse lucide), d100 : 01-33 +2 Chance ; 34-66 Talent Chanceux ; 67-00 +1 Destin ; chacun coûte de la Corruption à la dépense — scenario
- `SALZ 12 l.69-71, 123-133, 146-178` **[récit·neuf]** Rossignols eonir, Khorne, Red Child, Main pourpre, Couronne rouge — 1 ligne — scenario

### 13 - The Grand Barony of Nordland
- `SALZ 13 l.25-200` **[récit·republie]** Côte, rivières, hautes terres, forêts, villes (MDG 03 couvre la côte) — 1 ligne — present:naval-ports.json#dietershafen
- `SALZ 13 l.119-121` **[PNJ·republie]** Baron Ludolf Köhler et fils (sans profil ici ; profil du fils en MDG 03 l.130) — scenario
- `SALZ 13 l.167, 135-138` **[créature·neuf]** Squig colossal, Captains of Murakash — sans profil — scenario
- `SALZ 13 l.202-221, 231-241` **[récit·republie]** Dieter Helsnicht (repris en partie, LRCC 84) — 1 ligne — scenario
- `SALZ 13 l.225-228, 242` **[créature·neuf]** Agent revenant du Seigneur du Destin — 4 35 35 35 30 20 30 25 40 50 35 14 ; Armure 1, Vision nocturne, Dur à tuer, Insensible à la douleur, Régénération, Mort-vivant, Arme +7 — donnee-vo (S1 `revenant` : seul `creatures.json#chevalier-mort-vivant-revenant`, autre entité)
- `SALZ 13 l.244-257` **[PNJ·neuf]** Dieter Helsnicht — 4 48 36 45 40 50 48 32 54 50 20 17 ; Ward 7, Immunité psychologique, Arme +8 ; tous les sorts de Mort et Nécromancie — donnee-vo (S1, S3 : aucun profil VF trouvé ; personnage récurrent hors Salzenmund)
- `SALZ 13 l.257` **[arme·neuf]** Épée runique du Chaos — +BF+5, Perforante, Dévastatrice, Taille, Incassable — donnee-vo (S1)
- `SALZ 13 l.259-262` **[objet·neuf]** Rod of Flaming Death — lance *Bolt* 1×/3 Rounds ; Test de Calme Accessible (+20) sinon Brisé ; Corruption modérée hors Mort-vivant — donnee-vo (S1)

### 14 - Gazetteer (Taille/Richesse ; 1 hameau … 4 cité)
Légende et garnisons : `SALZ 14 l.125-129` (qualités a/b/c). Colonnes habitants, garnison, produits : au fichier.
- `SALZ 14 l.8` **[lieu·republie]** Salzenmund 4/4, 15 000 hab. — present:naval-ports.json#salzenmund
- `SALZ 14 l.57` **[lieu·republie]** Dietershafen 3/3, 4 600 — present:naval-ports.json#dietershafen
- `SALZ 14 l.38` **[lieu·republie]** Hargendorf 3/3, 2 900 — present:naval-ports.json#hargendorf
- `SALZ 14 l.72` **[lieu·republie]** Neues Emskrank 3/2, 1 700 — present:naval-ports.json#neues-emskrank
- `SALZ 14 l.12-31` **[lieu·neuf]** Principauté, 10 lieux : Beeckerhoven 3/3, Grafenrich 3/2, Oldenlitz 3/3, Gaussfurt 1/—, Tettens 2/2, Odisheim 2/1, Silbertief 2/2, Hohenaspe 1/1, Kurtwallen 1/1, Köhlen 1/1 — donnee-vo (S2 `naval-ports.json`, `reseau-routier.json` : absents comme lieux chiffrés)
- `SALZ 14 l.41-67` **[lieu·neuf]** Hargenfels, van der Kratt, Köhler, Kalb (Schlaghügel, Massenfels, Beilen, Ueblingen, Dunkelkiefer, Wulfhaven, Schadelbruck, Leihafen, Broghur, Hørup, Skovby, Burkal, Stavern, Alfhausen) — donnee-vo
- `SALZ 14 l.74-123` **[lieu·neuf]** Autres lieux du Grand Barony (Dreizack à Dorfmark, dont Norden 3/3, Forstfast 3/2, Frote 3/2) — donnee-vo
- `SALZ 14 l.129` **[règle·republie]** Saltfish et Stone comme marchandises — present:cargoes.json#poisson-sale (`Stone` non sondée comme cargaison : SUPPOSÉ)

### 15 - Spites of the Laurelorn
- `SALZ 15 l.6-26, 61-62` **[récit·neuf]** Nature des esprits — 1 ligne — scenario
- `SALZ 15 l.44-59` **[créature·neuf]** Spite, profil de base — 4 40 48 19 10 30 62 50 25 63 41 1 (p. 115) ; Arboricole, Rapide, Magique, Taille (Minuscule), Passe-muraille, Venin (2) ; options — donnee-vo (S1 `spite|esprit` ; `creatures.json#esprit-faible` non comparé, SUPPOSÉ distinct)
- `SALZ 15 l.30-39, 92-93` **[créature·neuf]** Gabarit Shrike — CC +10, CT +5, E +5, I +10, Dex +6, Int −5, Soc +10 (p. 115) ; Vol (8), Rage, Nuée, Pisteur — donnee-vo (S1)
- `SALZ 15 l.41-42, 66-76` **[créature·neuf]** Gabarit Mischief — CC +10, I +10, Int +20, FM +10, Soc +15 (p. 115) ; Distrayant, Vol (6), Lanceur de sorts (Magie mineure : Feux follets, Sommeil) — donnee-vo (S1 ; sorts present:spells.json#feux-follets, #sommeil)
- `SALZ 15 l.78-90` **[créature·neuf]** Gabarit Terror — CC +5, F −15, I +20, Int +5, FM +10, Soc +10 (p. 115) ; Distrayant, Terreur (2) — donnee-vo (S1)
- `SALZ 15 l.95-112` **[créature·neuf]** Gabarit Despair — CC −10, CT −10, E +15, I +15, Ag −20, Int +20, FM +10, Soc +10 ; *Dooming*, Lanceur de sorts (Vie : Forêt d'épines), Ward — donnee-vo (S1 ; sort present:spells.json#foret-d-epines)
- `SALZ 15 l.114` **[trait·neuf]** Dooming — comme Béni (Morr) + Miracle *Dooming*, jet sur la FM — donnee-vo (S1 `condamn|destinée` : aucun trait)
- `SALZ 15 l.116-121` **[règle·neuf]** Spite assistant : suivant (Livre de base p.309), nourri d'un sort de NI 3 par jour, 3 échecs = départ — donnee-vo (S2 : non cherché dans les suivants d'AA, SUPPOSÉ)
- `SALZ 15 l.121` **[sort·republie]** *Godspakt* (Hedgecraft), renvoi à *Blood and Bramble* p.10-11 — donnee-vo (S1 : absent ; à traiter par le lot Blood and Bramble)
- `SALZ 15 l.128-158` **[table·neuf]** Composition d'une *Murder of Spites* et du groupe *Thieving Little* — scenario
- `SALZ 15 l.170-217` **[règle·neuf]** 3 rencontres ; danse : Test de FM Accessible (+20) puis Intermédiaire (+0) ; d10/2 jours d'États Exténué — scenario
- `SALZ 15 l.219-272` **[PNJ·neuf]** Glitter-Wing Guard, Spirit Wind, Leafbeard Hans, Clacklecloak (énigmes, 4 présages) — sans profil — scenario

### 16 - Mining in the Empire
- `SALZ 16 l.10-76` **[récit·neuf]** Outils, traitement du minerai, économie de l'argent — 1 ligne — scenario
- `SALZ 16 l.46-69` **[carrière·republie]** Mineur et ses 4 niveaux — present:careers.json#mineur
- `SALZ 16 l.51-63` **[PNJ·neuf]** Mineur générique (Bronze 4) — 4 35 30 40 35 30 30 30 30 35 30 13 ; Armure 1, Pic +8 — donnee-vo (S1 : aucune créature « Mineur »)
- `SALZ 16 l.78-101` **[lieu·neuf]** Silver Wolf Mine (3 niveaux, 100 pieds ; poudre à plus de 20 yards des flammes) — scenario
- `SALZ 16 l.102-122` **[PNJ·neuf]** Clemens Bertwald, contremaître (Argent 4) — 4 40 30 48 38 38 27 31 35 31 35 13 — scenario
- `SALZ 16 l.141-148` **[règle·neuf]** Droit minier (licence, Guilde des orfèvres, litiges nains) — systeme-manquant (S2 `mine|mining|prospect`)
- `SALZ 16 l.150-151` **[activité·republie]** Revenus du mineur isolé — present:regles LDB « Revenus » (`docs/raw/4e/activites.md`)
- `SALZ 16 l.153-154` **[règle·neuf]** Prospection : 1 semaine, Test de Perception Très difficile (−30) — systeme-manquant (S2)
- `SALZ 16 l.156-172` **[table·neuf]** Facteurs : +1 à +2 DR / −1 à −4 DR (le livre imprime « Challenging (–20) Gossip », p. 125) — systeme-manquant
- `SALZ 16 l.174-191` **[table·neuf]** Taille du filon : +6 = 20 mineurs ; +4/+5 = 10 ; +2/+3 = 5 ; +0/+1 = 2 ; échecs : rien, outil brisé, chute d10 yards, rencontre — systeme-manquant
- `SALZ 16 l.193-229` **[table·neuf]** Personnel par semaine : Mineur 1 CO 10/– (produit d10−1 CO), Contremaître 12 CO (Commandement 70), Ingénieur 6 CO (65), Alchimiste 6 CO (+10 s/mineur ; Géologie 65), Juriste 3 CO 12/– — systeme-manquant
- `SALZ 16 l.231-239` **[table·neuf]** Matériel : Soufflet 20 CO (1/mois), Canaris 1 CO, Élévateur 20 CO (1/mois, +10 s/mineur), Fortification 40 CO, Guilde 20 CO (20 % des profits), Pompes 40 CO (2/mois) — systeme-manquant (S1 `soufflet|pompe|canari` : absents)
- `SALZ 16 l.241-284` **[table·neuf]** Événements mensuels d100 : 01-50 calme ; 51-53 épuisement ; 54-55 découverte ; 56-65 inondation ; 66-68 +1 CO/mineur ; 69-74 attaque (2d10) ; 75-78 procès ; 79-83 grève ; 84-87 vol ; 88-90 mauvais air ; 91-94 asphyxie ; 95-97 éboulement ; 98-99 panne ; 00 nouveau filon — systeme-manquant

### 17 - Da Shiny Moon tribe
- `SALZ 17 l.6-28, 100-131` **[récit·neuf]** Tribu, culte du « Moon Wurm », forces et tactiques — 1 ligne — scenario
- `SALZ 17 l.26-40` **[créature·neuf]** Skulka gobelin — 4 40 35 30 35 28 45 32 30 26 18 11 — donnee-vo (S1 `skulk` : absent)
- `SALZ 17 l.45-58` **[créature·neuf]** Gobelin de la nuit des Shiny Moon — 4 30 38 30 30 20 39 35 30 20 20 11 — variante:creatures.json#gobelin-de-la-nuit (profil local ; valeurs du catalogue non comparées)
- `SALZ 17 l.42-43, 60-68` **[créature·neuf]** Avorton/*Runt* — 4 20 30 20 26 20 35 30 25 20 20 6 ; Taille (Petite), Arme +4 — donnee-vo (S1 `runt|avorton`)
- `SALZ 17 l.77-89` **[créature·neuf]** Snotling des Shiny Moon — 4 20 15 25 20 20 30 — 15 30 — 6 — variante:creatures.json#snotling (valeurs non comparées)
- `SALZ 17 l.70-75` **[arme·neuf]** Filet lesté gobelin — Groupe Gobelins de la nuit, allonge BF×2, sans dégâts, Empêtrante (Force 40) — variante:trappings.json#filet (groupe et Force locaux ; non comparé)
- `SALZ 17 l.91-98` **[table·neuf]** 3 pièges : Deadfall (1d10+3 ; Perception +0, Esquive −10), fosse à pieux (1d10+6 ; Perception −10, Athlétisme −10), collet (À terre + Empêtré, Force 25 ; Perception −30) — donnee-vo (S1 limitée aux noms ; SUPPOSÉ absent)
- `SALZ 17 l.133-134` **[arme·neuf]** Bangstick de Grimik : tromblon dont la Maladresse tombe sur 7, 8 ou 9 — scenario (base present:trappings.json#tromblon)
- `SALZ 17 l.136-157` **[PNJ·neuf]** Grimik Snek — 4 49 55 40 50 48 45 30 42 47 30 18, Armure 2 — scenario
- `SALZ 17 l.159-183` **[PNJ·neuf]** Gibla Mooneye, chaman — 4 25 35 30 34 40 38 43 46 35 22 12 ; Blast, Bolt, Dazzle, Shock — scenario
- `SALZ 17 l.168` **[sort·republie]** *Gork'll Fix It*, *Sneaky Stabbin'*, *Vindictive Glare* (renvoi *Empire in Ruins*) — scenario (S1 : absents ; lot #7384)
- `SALZ 17 l.185-205` **[PNJ·neuf]** Skurrik da Sneeka — 4 35 35 30 40 46 50 35 30 25 20 13 — scenario
- `SALZ 17 l.207-230` **[PNJ·neuf]** Netl Birdsnatcha — 4 25 30 20 26 20 35 30 25 20 20 8 — scenario
- `SALZ 17 l.232-287` **[récit·neuf]** Accroche et 3 rencontres graduées — 1 ligne — scenario

### 18 - Smuggling
- `SALZ 18 l.14-28` **[récit·neuf]** Mobiles (cupidité, zèle, couverture) — 1 ligne — scenario
- `SALZ 18 l.35-38` **[table·neuf]** Subornation par cargaison : 0 marchandise taxée ; −10 luxe ; −20 interdit (armes, stupéfiants) ; −30 trahison/hérésie ; jamais plus facile que Intermédiaire (+0) — systeme-manquant (S2 `contrebande|smuggl` sur `docs/raw`, `src/engine` ; S3)
- `SALZ 18 l.40-44` **[règle·neuf]** Pris : Charme ou Savoir (Loi) = amende ; échec = amende + saisie ; Maladresse = arrestation — systeme-manquant
- `SALZ 18 l.46-64` **[récit·neuf]** Réseaux et 3 routes du Nordland (Smuggler Queen, Low Kings, Fish) — 1 ligne — scenario
- `SALZ 18 l.66-85` **[PNJ·neuf]** Herlinde Klein, contrebandière (Bronze 3) — 4 36 32 46 38 44 39 29 33 37 26 13 — scenario
- `SALZ 18 l.96-97` **[règle·neuf]** Obtenir une cargaison (fournisseur, offre, Ragot) — systeme-manquant
- `SALZ 18 l.100-126` **[règle·neuf]** Disponibilité : (Taille+Richesse)×10 %, +20 si Commerce ; Taille 1-4, Richesse 0-5 — systeme-manquant (S2 : `engine/cargo.ts` = commerce légal MSRC/MDG)
- `SALZ 18 l.151-160` **[table·neuf]** Générateur d100 et coût : 01-60 ordinaire taxée 50 % ; 61-85 luxe taxé 60 % ; 86-95 interdit 70 % ; 96-99 spécial 80 % ; 00 trahison 90 % ; Marchandage opposé = −10 % de plus — systeme-manquant
- `SALZ 18 l.127-141` **[règle·neuf]** Vente : acheteur (même jet), Marchandage opposé Intermédiaire : +10 % (+20 Marchandeur) / −20 % (−10) ; Charme ±1 DR — systeme-manquant
- `SALZ 18 l.143-144` **[activité·republie]** Raccourci : Activité Revenus — present:`docs/raw/4e/activites.md`
- `SALZ 18 l.146-149, 163-164` **[table·neuf]** Événements de contrebande d10 (dénonciation, aubaine, vol, marché saturé, trouvaille, associés, acheteur, faux, jour de marché, corruption) — systeme-manquant
- `SALZ 18 l.166-176` **[table·neuf]** Rumeurs d10 (Test de Ragot −10) — systeme-manquant
- `SALZ 18 l.178-221` **[carrière·neuf]** Overland Smuggler / Owler (Nain, Halfling, Haut Elfe, Humain) : Legger Bronze 2, Owler Bronze 3, Master Owler Bronze 5, Owler King Argent 2 ; compétences et talents du Livre de base ; schéma (p. 141) : N1 E, Ag, FM ; N2 CC ; N3 I ; N4 Int — donnee-vo (S1 `owler|legger` : absent ; proche `careers.json#contrebandier`, fluvial)

### 19 - Nordlander Characters
- `SALZ 19 l.6-15` **[règle·republie]** Création : 3 compétences à +5, 3 à +3 ; *Destinée* facultative en zone reculée — present:species.json#humains-nordland
- `SALZ 19 l.20-23` **[espèce·neuf]** Nains, clan Cragforge : 12 compétences (dont Savoir Géologie, Métallurgie, Métier Orfèvre) ; Résistance à la magie, Vision nocturne, Lire/Écrire ou Obstiné, Résolu ou Volonté, Robuste — donnee-vo (S1 `cragforge`, S3)
- `SALZ 19 l.25-28` **[espèce·neuf]** Nains, clan Grumsson : 12 compétences (dont Langue Norse, Voile) ; Résistance à la magie, Vision nocturne, Obstiné ou Volonté, Robuste, 1 aléatoire — donnee-vo (S1, S3)
- `SALZ 19 l.33-36` **[espèce·republie]** Humains (Nordlander) : mêmes 12 compétences et talents que la VF — present:species.json#humains-nordland
- `SALZ 19 l.43-48` **[espèce·neuf]** Humains (Salzenmunder) : Charme, Calme, Divertissement (Narration), Évaluation, Ragot, Marchandage, Langue (Norse), Commandement, Savoir (Nordland), Corps à corps (Base), Arc, Métier ; Destinée, Savvy ou Suave, 3 aléatoires — donnee-vo (S1 `salzen`, S3 Middenheim ANNEXE II)
- `SALZ 19 l.30-31, 38-41` **[espèce·republie]** Elfes, Halflings, Ogres : renvois ADE I — present:species.json

### Quartiers et établissements nommés (pour l'adaptation de la ville)
**Collines** : Zinnentor (06), Ulricshohe (07), Gnistreberg (08), Walcheberg (09).

**Zinnentor**
- Château Salzenmund — 06 l.23-122 (porterie, tours des Chiens, des Sagas, de Bronze, des Bannières, d'Automne, du Prince, des Vents ; Grande et Vieille Salle, Upper Ward, souterrains)
- **Moltkeplatz** (quartier) — 06 l.124 ; place 06 l.131 ; Radhaus l.136 ; Tribunal l.141 ; Prozessionstrasse l.150 ; Eagle's Longhouse l.155 ; Astmauer l.158 ; Black Hog Bridge l.161 ; résidence Plutz l.177 ; Lustrian House l.190 ; temple de Verena l.195 ; Université l.207
- **Entwasserung** (quartier) — 06 l.225 ; Südliche Prozessionstrasse l.232 ; Rhyasgatter l.235 ; Hammer Temple, temple de Sigmar, l.240 et l.253 (p. 52) ; Crow Tree l.248
- **Heulen** (quartier) — 06 l.265 ; temple de Shallya l.274 ; Hospice l.303 ; auberge Trout and Anchor l.322 ; Ratcatcher's Bridge l.325 ; Jarlstor l.328 ; Mémorial de la Brigade perdue l.331
- **Schmutzmarkt** (quartier) — 06 l.345 ; Bahnen l.350 ; Hall of Whispering Masks l.353 ; Taubenbruck l.382

**Ulricshohe**
- **Temple Ward** — 07 l.25 ; temple d'Ulric l.30 ; chapitre des Loups Blancs l.69 ; Grand Orrery l.89
- **Holzermarkt** (quartier) — 07 l.104 ; maison de la Guilde des orfèvres l.109 ; Guildhall l.129 (Lappenplatz, l.132) ; Woodcrafters Market l.134 ; Market Hall l.140
- **Wolfsmatze** (quartier) — 07 l.153 ; Redhelm Drinking Hall l.160 ; Bohsen Spring l.168 ; Shrine of the Raven l.179 ; Shrine to Suth l.193

**Gnistreberg**
- **Totenschutz** (quartier) — 08 l.23 ; temple de Morr et jardin l.36 ; Green Bell Tower l.58 ; Hebenbrucke l.63 ; les Sentries l.66 ; Road of Winds l.71
- **Osthafen** (quartier) — 08 l.80 ; entrepôt et quai Olhauser l.102 ; tunnels l.111 ; auberge Laughing Frog l.116
- **Reichsweg** (rattaché à Totenschutz) — 08 l.154 ; Crimson Bastion l.161 ; auberge Honest Burgher l.172 ; Lake Gate et Wagonzaun — 10 l.25, l.28

**Walcheberg**
- **Blaumantel** (quartier) — 09 l.17 ; Cathédrale de Manann l.30 ; Fischplatz l.57 ; Merchant Venturers' Guild l.62 ; Exploration Society l.64 ; préceptorerie de l'Étoile du Nord l.92
- **Magnusschild** (quartier) — 09 l.104 ; temple de Sigmar Protecteur l.114 ; chapitre des répurgateurs l.118 ; Street of the Cliff l.124
- **Addasheim** (quartier) — 09 l.157 ; Northern School l.162 ; Adler Academy l.167 ; bains Salzbad l.187
- **Steinhafen** (quartier) — 09 l.205 ; Pits l.208 ; Walsturm l.226 ; capitainerie l.240 ; tavernes Silver Pike, Shipwright's Arms, Rope Walk, Wenwoch's Rest l.199

**Ruines et abords**
- **Seeufer** (quartier en ruine) — 10 l.15
- Auberges du guide (05 l.16-20) : Rampant Griffon, Hunter's Hearth, Silver Pike, Wenwoch's Rest, Trout and Anchor, Last Chisel, Honest Burgher, Shipwright's Arms, Rope Walk, Mallet, Red Crab, Traveller's Welcome (p. 39)
- Hors les murs (11) : auberge Cartwheel l.19 ; Howling Kings l.21 ; Flachsfrau Wood l.30 ; Mundurwald l.47 ; mine Gallows Pit l.10

### Défauts d'extraction
- Le livre imprime « Sigrid » et « Sigrun » Neiding (p. 29-31) et « van Sperren » (p. 137).

### Non vérifié
- Aucune comparaison de valeurs entre les profils SALZ et `creatures.json#gobelin-de-la-nuit`, `#snotling`, `#esprit-faible` ; ni le filet gobelin contre `trappings.json#filet`.
- Contrebande et mines : sondes sur `docs/raw`, `src/engine`, `src/data` et les dossiers VF par mots-clés ; les autres VO autorisées (Lustria, ADE III, DSLF) seulement par l'Atlas et `DSLF 064` (contrebande en 2 paragraphes de prose, sans règle).
- Pièges, combats en fosse, suivant *Spite* : absence non établie (SUPPOSÉ).
- Reprise des profils SALZ dans les autres VO du lot d'inventaire non croisée.

### Lecture
20 fichiers, 4147 lignes, lus en entier (lignes vides omises à l'affichage).

## Inventaire VO : lot pierre-et-acier (MyEdO/game#7469)

**Livre** : *Lords of Stone and Steel* (LSS), `Source/Lords of Stone and Steel/`. Lu en entier : 01 (2533 l.), 02 Index (158 l.), 03 Front Matter (177 l.), 00 (5 l.). Fichier 01 pour toutes les réfs `l.`.

**Apport** : voyage et combat souterrains, intermède en forteresse naine (événements, activités), gazetteer chiffré de 63 places naines, 3 créatures, 1 rituel, 2 maladies, ~16 PNJ nommés chiffrés.
**Rien de neuf** : aucune carrière, compétence, espèce, sort ni miracle. Les talents et runes viennent du *Dwarf Player's Guide* (DPG, autre lot).
**Disposition proposée** : **registre** (livre VO admis pour ses systèmes souterrains et ses données), PNJ et intrigue skaven en scénario seul. Dépend en partie du DPG (runes, rancunes, talents, canon nain).

**Systèmes manquants** :
1. Exploration souterraine par Étapes (l.1332-1475) : conditions de tunnel, 6 activités de marche, rencontres. Le joueur gagne des expéditions jouables par la Voie souterraine.
2. Gabarit des tunnels (l.1479-1500) : la Taille impose À terre, malus, accès. Le joueur gagne un terrain tactique qui distingue nains, skavens et grandes créatures.
3. Intégrité et effondrement (l.1545-1572) : poudre, sorts et armes d'équipe peuvent faire tomber la voûte. Le joueur gagne un risque à doser.
4. Creusement de tunnel en intermède (l.1695-1716) : saper, fuir, atteindre un filon.
5. Brassage de bière avec particularités (l.1718-1733) : bières à bonus et effets secondaires.
6. Tatouages de protection de Grimnir (l.2094-2112) : le Tueur renforce Résistance à la magie.
Dépendances DPG (non comptées ici) : runes et *Forge Rune*, rancunes de groupe.

Classements : `present` · `variante` · `systeme-manquant` · `donnee-vo` · `scenario`. **V** = sonde faite, **S** = supposé.
Sondes : `git grep -i` / lecture JSON de `src/data` et `projets`, `grep` de `Source/` VF, `docs/raw/4e`, `src/engine`.

---

### Liminaires (l.1-159)
- `LSS 01 l.1-159` **[récit]** Crédits (avril 2025) et sommaire : 1 ligne, aucune entité.

### I. Karaz Ankor (l.160-709)
Récit : l.161-195 (rois, thanes, reines, richesse), l.255-308 (conseil, forteresses), l.424-608 (notices des forteresses et mines) : sans valeur mécanique. PNJ sans profil : Prince Gorrin Alriksson (l.265), Grande Prêtresse Lora Rafeksdottir (l.277), Prince Ulther (l.443). Accroches l.217, 328, 387 : 3 scénarios narratifs.

#### PNJ et objets
- `LSS 01 l.196-236` **[PNJ·neuf]** Thorgrim Grudgebearer, Or 8 : M3 CC82 CT35 F65 E75 I26 Ag30 Dex48 Int65 FM85 Soc45 B28 ; Armure 7 (18), Arme (Hache de Grimnir) +10 — `scenario` (absent, V)
- `LSS 01 l.238-254` **[objet·neuf]** Couronne-dragon de Karaz (Maître-rune de Royauté : inverser Charme/Intimidation/Commandement visant des nains), Armure de Skaldour, Hache de Grimnir — `scenario` (insignes du Haut Roi ; absents, V)
- `LSS 01 l.309-341` **[PNJ·neuf]** Kazador Thunderhorn, Or 8 : M3 CC75 CT74 F75 E67 I40 Ag30 Dex65 Int55 FM75 Soc27 B32 ; Armure 6 (12), arbalète naine +10 (80), Marteau d'Azul +14 — `scenario` (V)
- `LSS 01 l.342-362` **[objet·neuf]** Armure des rois (Résistance +10 en opposition au corps à corps ; Pierre +1 PA), Corne Thunderhorn (ennemis à E×2 m, -10 un round, 1/jour), Marteau d'Azul (+3 Dégâts contre plus grand ; +10 CàC 2 mains ; Blessures doublées +4) — `scenario` (V)
- `LSS 01 l.363-403` **[PNJ·neuf]** Ungrim Ironfist, Or 8 : M3 CC97 CT35 F85 E90 I46 Ag45 Dex48 Int55 FM100 Soc35 B47 ; Armure 7 (16), Hache de Dargo +15, hache naine +13 — `scenario` (V)
- `LSS 01 l.404-423` **[objet·neuf]** Cape-dragon de Fyrskar (+1 Fortune ; jamais En flammes, feu -4 ; 2d10 à l'attaquant au corps à corps), Couronne de Tueur (+2 B, +1 PA), Hache de Dargo (inverser les oppositions ; Blessures ×2 +4) — `scenario` (V)

#### Gazetteer des royaumes nains (l.610-702) : **[lieu·neuf]**
Format : nom (Taille 1-4 / population / Richesse / garnison a ou milice b, c). Taille 1 Hameau, 2 Village, 3 Ville, 4 Forteresse ; Richesse selon le Compagnon de Mort sur le Reik p.71 ; qualité a/b/c (l.703). Table brisée : voir Défauts.

- `LSS 01 l.618-626` Montagnes du Bord du Monde (9) — `donnee-vo` (V : aucune dans `locations`/`sites`) : Karaz-a-Karak (4/900 000/4/45 000a, 280 000b), Zhufbar (4/240 000/4/1 800a, 15 000b), Karak Kadrin (4/350 000/4/2 000a, 60 000b), Khazid Rhyn (3/2 800/3/200a, 1 000b), Karak aux Huit Pics (4/8 000/2/1 000a, 4 000b), Karak Azul (4/200 000/4/1 500a, 18 000b), Kazad Migdhal (2/3 000/2/600a, 900b), Barak Varr (4/300 000/4/3 000a, 20 000b), Khazid Varrwyndak (3/8 000/3/250a, 2 000b)
- `LSS 01 l.627-639` Montagnes Noires (12) — `donnee-vo` (V) : Karak Hirn (4/60 000/4/1 200a, 15 000b), Grung Rakadem (2/1 200/2/30a, 500b), Khazid Grentaz (3/2 500/3/50a, 1 200b), Khazid Svarkungor (3/2 000/3/40a, 1 600b), Karak Angazbar (4/12 000/4/240a, 4 000b), Grung Tepskaf (2/800/2/40a, 360b), Kazad Nardak (2/1 200/3/80a, 420b), Migdhal Vongalbavak (3/5 200/3/200a, 2 000b), Karak Gantuk (4/10 000/4/200a, 3 200b), Grung Trag (1/140/2/14a, 40b), Khazid Hafak (2/2 000/3/40a, 800b), Kazad Zhum (2/250/3/50a, 80b)
- `LSS 01 l.640-665` Voûtes (16) — `donnee-vo` (V) : Karak Izor (4/80 000/4/1 600a, 20 000b), Grung Byrn (1/120/2/12a, 30b), Hochstadt (3/4 500/3/45a, 40b, 400c ; humaine), Khazid Algikarag (2/2 400/3/30a, 1 000b), Khazid Nekewukaz (2/2 000/2/254a, 800b), Karak Eksfilaz (4/20 000/4/400a, 5 000b), Grung Mizpal (1/300/2/30a, 140b), Kazad Frukund (1/240/2/80a, 60b), Karak Bhufdar (4/10 000/4/200a, 2 200b), Karak Kaferkammaz (4/10 000/4/200a, 2 500b), Grung Wyruvalk (2/1 200/3/40a, 300b), Mont Grace (3/2 000/3/40a, 60b, 300c ; humaine), Karak Grom (4/12 800/4/240a, 2 600b), Domatburg (3/2 800/3/30a, 40b, 800c ; humaine), Kazad Sedazund (2/200/2/60a, 30b), Khazid Urbaz (2/800/3/16a, 200b)
- `LSS 01 l.666-686` Montagnes Grises, hors Azgaraz et Ziflin (10) — `donnee-vo` (V) : Grimhold (3/4 000/2/250a, 1 500b), Karak Norn (4/20 000/4/400a, 8 000b), Bergheim (3/3 000/3/40a, 20b, 400c ; humaine), Khazid Grimaz (3/2 000/3/40a, 400b), Khazid Thran (3/2 600/3/45a, 600b), Comptoir d'Azgaraz (1/80/2/8a, 30b), Grimbringrungaz (1/120/2/12a, 40b), Auberge de la Croix d'argent (1/90/2/10a, 40b), Grung Ardzufak (2/300/2/20a, 100b), Kazad Elgazund (2/400/2/40a, 120b)
- `LSS 01 l.677-679` Karak Azgaraz (4/10 000/4/200a, 3 200b) — `present:locations.json#karak-azgaraz` (sans valeurs ; guide VF ADE I, V)
- `LSS 01 l.684` Karak Ziflin (4/8 000/Richesse laissée vide par le livre, p. 24/180a, 2 800b) — `present:locations.json#karak-ziflin` (sans valeurs, V)
- `LSS 01 l.687-701` Norsca, hors Ravnsvake (13) — `donnee-vo` (V) : Kraka Drak (4/4 000/3/1 500a, 1 000b), Grung Kuldungor (2/400/2/50a, 200b), Khazid Ravik (3/3 600/3/180a, 1 800b), Grung Stekbrud (2/250/2/20a, 180b), Khazid Bordkarag (2/1 400/2/80a, 800b), Sjoktraken (3/2 000/3/120a, 1 000b), Kraka Dorden (4/24 000/4/1 200a, 10 000b), Grung Dobekzhuf (2/600/2/60a, 180b), Grung Trakekarag (2/450/2/45a, 120b), Khazid Fneldurk (3/4 000/3/120a, 1 800b), Kraka Ornsmotek (4/20 000/4/1 000a, 8 000b), Grung Diratduraz (2/800/2/80a, 300b), Kazad Dumund (2/360/2/40a, 120b) (p. 24)
- `LSS 01 l.691-694` Kraka Ravnsvake (4/40 000/4/2 000a, 14 000b) — `variante:naval-ports.json#kraka-ravnsvake` (VF : taille 2, richesse 3 ; LSS : 4 et 4 ; échelles de taille à comparer, V)
- Les productions (grain, métal, luxe, commerce…) sont dans la même table : lisibles (p. 23-24).

### II. Karak Norn (l.710-1330)
Récit (description de lieux, sans chiffre) : royaume, routes, menaces (l.710-745, abris tous les 3 miles), portes, halls, guildes, temples, caveaux, mines, casernes, Underdeep, clan Bronzebeard. Lieux nommés du niveau (auberges *Crossroads* et *Silver Hammer*, brasserie Red Spear…) : décor, `scenario`. Accroches l.754, 1105, 1153 : 3 scénarios. Karak Norn est cité en VF (ambassadeur Rungni Garilsson, `Aldorf la Couronne de l'Empire 02 l.65`, V) mais absent de `locations.json`.

- `LSS 01 l.983` **[règle·neuf]** Échelles de la bibliothèque : Grimpe Accessible (+20) ou chute — `scenario`
- `LSS 01 l.751-776` **[PNJ·neuf]** Zylra Kraggsdottir, Argent 2 : M3 CC41 CT32 F30 E43 I33 Ag31 Dex42 Int41 FM45 Soc38 B15 ; tromblon +8, marteau de guerre nain +7 — `scenario` (V)
- `LSS 01 l.782-807` **[PNJ·neuf]** Kazgar Rognisson, Argent 5 : M3 CC65 CT45 F50 E60 I30 Ag25 Dex42 Int30 FM60 Soc25 B23 ; Armure 4 (10), grande hache runique +12 — `scenario` (V)
- `LSS 01 l.818-834` **[PNJ·neuf]** Helga Vikramsdottir, Argent 3 : M3 CC42 CT30 F40 E52 I32 Ag23 Dex57 Int34 FM52 Soc26 B19 — `scenario` (V)
- `LSS 01 l.838-854` **[PNJ·neuf]** Roi Brokk Ironpick, Or 8 : M3 CC80 CT34 F58 E68 I25 Ag20 Dex41 Int58 FM80 Soc48 B26 ; Armure 6 (12), Ironpick +11 — `scenario` (V)
- `LSS 01 l.855-866` **[objet·neuf]** Ironpick (+20 CàC 2 mains ; tout coup = Critique ; gemme 10 000 CO), Couronne de Karak Norn (tir et sorts -4) — `scenario`
- `LSS 01 l.867-895` **[PNJ·neuf]** Reine Thurma, Or 8 : M3 CC67 CT32 F53 E62 I21 Ag20 Dex45 Int50 FM77 Soc49 B24 ; marteau +9 — `scenario` (V)
- `LSS 01 l.874-885` **[objet·neuf]** Couronne de la reine Hadora (+2 Fortune), Marteau de Thurma (+40 au Critique ; inverser contre gobelins) ; ceinture à 2 runes de Protection, collier *brynduraz* 200 000 CO — `scenario`
- `LSS 01 l.1060-1084` **[PNJ·neuf]** Bradni Bronzebeard, Argent 1 : M4 CC41 CT32 F49 E39 I24 Ag20 Dex59 Int34 FM53 Soc23 B15 — `scenario` (V)
- `LSS 01 l.1104-1131` **[PNJ·neuf]** Baragor Guttrisson, forgemaître, Argent 4 : M4 CC46 CT31 F41 E48 I22 Ag20 Dex51 Int38 FM60 Soc22 B18 ; grand marteau nain +11 — `scenario` (V)
- `LSS 01 l.1160-1187` **[PNJ·neuf]** Nanna Logansdottir, prêtresse de Gazul, Argent 4 : M4 CC44 CT40 F34 E52 I22 Ag23 Dex48 Int36 FM56 Soc32 B18 ; Armure 2 (7) — `scenario` (V)
- `LSS 01 l.1301-1303` **[objet/engin·neuf]** Canon Bronzebeard : canon nain + Solide 2, Raffiné 2, aucune pénalité à Longue/Extrême portée ; 1 000 CO — `donnee-vo` (renvoi DPG p.99 ; `siege-engines.json` : pas de variante Bronzebeard, V)
- `LSS 01 l.1304-1330` **[PNJ·neuf]** Katrin Thormsdottir, Tueuse de Démons, Bronze 2 : M4 CC67 CT31 F56 E56 I30 Ag27 Dex44 Int36 FM74 Soc30 B27 ; grande hache +11 — `scenario` (V)

Runes citées sur les profils ci-dessus (Fendage, Taille) : voir « Runes » plus bas.

### III. Exploration souterraine (l.1331-1573)
- `LSS 01 l.1332-1335` **[règle·neuf]** Délve par Étapes ; Navigation Intermédiaire (+0), +2 DR avec carte : -1 Étape (min 1) — `systeme-manquant` (`docs/raw/4e/deplacement.md` et `src/engine/travelStages.ts` : Étapes EDOC de surface seulement, V)
- `LSS 01 l.1336-1346` **[table·neuf]** 5 itinéraires : Azgaraz-Norn 12 ; Norn-Hirn 20 ; Karaz-a-Karak-Barak Varr 25 ; Kadrin-Azul 50 ; « Kislev Run » 95 — `donnee-vo` (p. 52)
- `LSS 01 l.1347-1349` **[règle]** 8 h de marche/jour, environ 13 miles — `variante:regles.json#temps-de-voyage` (chiffres propres au souterrain, S)
- `LSS 01 l.1350-1393` **[table·neuf]** Condition de tunnel 1d10 en 3 colonnes (Ungdrin Ankor / Frontière / Terriers d'effroi) : Patrouillé 1-2/1/- ; Entretenu 3-4/2-3/1 ; Désert 5-6/4-5/2-4 ; Croulant 7-8/6-7/5-7 ; Occupé 9-10/8-10/8-10 — `systeme-manquant` (V)
- `LSS 01 l.1394-1401` **[règle·neuf]** Patrouillé : +10 à Monter le camp, *Récupérer* permis, 2 rencontres au choix — `systeme-manquant`
- `LSS 01 l.1402-1407` **[règle·neuf]** Entretenu : *Récupérer* permis — `systeme-manquant`
- `LSS 01 l.1408-1414` **[règle·neuf]** Désert : +1 DR Perception (ouïe), -1 DR Sang-froid — `systeme-manquant`
- `LSS 01 l.1415-1420` **[règle·neuf]** Croulant : Athlétisme +0, sinon Exténué ou Instabilité +2 — `systeme-manquant`
- `LSS 01 l.1421-1430` **[règle·neuf]** Occupé : Discrétion (Souterraine) +20 ; échec : poursuite, Distance 2 + 1/réussite — `systeme-manquant`
- `LSS 01 l.1431-1437` **[règle·neuf]** Activités de marche : 1/PJ ; échec = Exténué non récupérable hors *Monter le camp* — `systeme-manquant`
- `LSS 01 l.1438-1442` **[activité·neuf]** Trouver de l'eau : Survie +0, 1+DR jours — `variante:activities.json#approvisionnement` (eau au lieu de vivres)
- `LSS 01 l.1443-1447` **[activité]** Faire le guet : Perception +0, pas de Surprise, +20 contre *Danger tapi* — `variante:activities.json#rester-aux-aguets`
- `LSS 01 l.1448-1452` **[activité]** Monter le camp : Guérison ou Survie +0, retire 1 + DR Exténué — `variante:activities.json#monter-camp`
- `LSS 01 l.1453-1457` **[activité]** Cartographier : Métier (Cartographe) +0 ou Art (Dessin) -10 à chaque Étape ; +20 ensuite ; carte 1 CO, 3+ CO — `variante:activities.json#etablir-cartes`
- `LSS 01 l.1458-1462` **[activité]** Récupérer : + BE Blessures/jour, Patrouillé/Entretenu, pas Exténué — `variante:activities.json#recuperer`
- `LSS 01 l.1463-1475` **[table·neuf]** Rencontres de tunnel : 1d10, 8+ ; table 2d10 (p. 56) : 2 Mal oublié (Résistance +0 contre une exposition modérée à la Corruption) ; 3-4 Passage bloqué (Résistance +0 sinon Exténué, ou +1 Étape) ; 5-6 *Danger tapi* (Esquive +0 sinon 8 Dégâts) ; 7-8 Marche rude (Résistance ou Survie +20 sinon Exténué) ; 9-12 Perdu (Navigation ou Signes secrets (Mineur) +0, sinon +1 Étape) ; 13-14 Terre empoisonnée (Résistance -10 sinon 1 Blessure + DR négatifs) ; 15-16 Gouffre (Escalade +20 sinon une possession perdue) ; 17-18 Détour (+1 Étape) ; 19 Restes ; 20 Raccourci (-1 Étape) — `donnee-vo`
- `LSS 01 l.1479-1488` **[règle·neuf]** Boyau : créature Moyenne À terre ; pas d'Esquive sans Combattant en espace clos ; -20 si Allonge > Moyenne ; plus grand interdit — `systeme-manquant` (`regles.json` « Combat dans un espace clos » couvre Esquive/Allonge, pas la Taille, V)
- `LSS 01 l.1489-1497` **[règle·neuf]** Passage : -10 aux Tests de mouvement ; Maladresse : 8 Dégâts tête + Sonné ; Grande+ À terre — `systeme-manquant`
- `LSS 01 l.1498-1500` **[règle]** Grande caverne : aucune règle spéciale — `present:regles.json` (combat ordinaire, S)
- `LSS 01 l.1504-1518` **[règle]** Visibilité : Noir total -3 DR, Course = Athlétisme +0 sinon chute ; Lueur lointaine : Vision nocturne 20 m/niveau, -2 DR mêlée, -3 DR tir — `variante` de LDB p.180 (-30 sans vue ; malus en DR propres ; `lightLevels.json#tenebres`, V)
- `LSS 01 l.1519-1521` **[règle]** Éclairé : Vision nocturne +20 m/niveau — `present:talents.json` (Vision nocturne, LDB, S)
- `LSS 01 l.1522-1539` **[table]** Portées de lumière : bougie 10, lanterne/torche 20, lanterne tempête 20/30 m — `present:trappings.json#lanterne` (aussi `#bougie`, `#lampe-tempete`, V)
- `LSS 01 l.1522-1539` **[table·neuf]** Portées de lumière absentes : lueur 0, champignon 1, candélabre 15, brasero 40, bûcher 50+ m — `donnee-vo`
- `LSS 01 l.1540-1544` **[règle·neuf]** Porte-flambeau seul : -10 à la vue, tirs sur lui +20 — `donnee-vo` (V : aucune occurrence)
- `LSS 01 l.1545-1554` **[règle·neuf]** Intégrité : Roc / Usé / Fragile — `systeme-manquant` (AA : Critiques de Structure seulement, `combat.md` l.4825 ; aucun éboulement dans `src/engine`, V)
- `LSS 01 l.1555-1572` **[table·neuf]** Instabilité 1d100 (+10 Usé, +20 Fragile) × 7 actions ; résultats : rien, baisse d'intégrité, effondrement mineur (1d10 tête à 3 m, Esquive -10), éboulement (1d10+10, À terre, 10 DR cumulés pour sortir, Destin) — `systeme-manquant`

### IV. L'intermède en royaume nain (l.1574-1787)
- `LSS 01 l.1581-1587` **[règle·neuf]** Hospitalité : un non-nain n'a aucune Activité en forteresse — `donnee-vo`
- `LSS 01 l.1588-1686` **[table·neuf]** Événements de Karak, 1d100, 32 entrées (Infestation, Éboulement, Portes closes, Décret royal, Appel aux armes, Jugement de rancune…) — `donnee-vo` (remplace `tables.json` « Tableau des Événements » LDB p.193, V) (p. 61-64)
- `LSS 01 l.1690-1694` **[règle]** Nain : gain de Standing doublé avec *Réputation* — `variante:activities.json#reputation`
- `LSS 01 l.1695-1716` **[activité·neuf]** Creuser sous terre : Test étendu Résistance +20 ; DR requis Boyau 5 / Passage 10 / Caverne 20+, visibilité +0/+5/+10, intégrité +0/+5/+10 ; court ÷2, long +5, secret +5 ; +1 DR par mineur PNJ — `systeme-manquant` (V)
- `LSS 01 l.1718-1733` **[activité·neuf]** Brasser une cuvée : 6 d, Test étendu Métier (Brasseur) +20, 5 DR — `systeme-manquant` (aucun brassage dans `docs/raw/4e`, V ; `vents#brasser-une-potion` = potions)
- `LSS 01 l.1731` **[table·neuf]** Particularités (max 3) : Inspirante +2, Réparatrice +4, Étayante +6, Vivifiante +2, Apaisante +2, Clémente +4, Cuisante -4, Indigeste -4 (4 B), Ruineuse -4 (Exténué 5-DR jours) — `systeme-manquant` (même sous-système ; `drunkenness.json` porte l'ivresse)
- `LSS 01 l.1734-1738` **[activité·neuf]** Préparer du feu-dragon : 2/- d'ingrédients, Métier +0, 12 + DR tirs ; Maladresse 1d10+4 — `donnee-vo` (renvoi DPG ; absent, V)
- `LSS 01 l.1739-1745` **[activité]** Consulter les archives : Recherche/Savoir +20 ; +20 social envers un nain — `variante:activities.json#recherche-de-savoir`
- `LSS 01 l.1746-1762` **[activité]** Personnaliser une possession : Test étendu 5 DR, difficulté Commune +20 / Limitée +0 / Rare -10 / Exotique -30 ; sans matières premières ; réparer 1 point/DR — `variante:activities.json#equipement-sur-mesure-5e`
- `LSS 01 l.1763-1765` **[activité]** Forger une rune — renvoi DPG p.123-124 (non recensé)
- `LSS 01 l.1766-1780` **[activité·neuf]** Prêter serment : ajoute une Rancune de groupe, tout le groupe doit la choisir — `donnee-vo` (dépend des Rancunes DPG p.82-84)
- `LSS 01 l.1771-1780` 2 exemples de serments — `scenario`
- `LSS 01 l.1781-1787` **[activité·neuf]** Faire le serment de Tueur : passe Tueur niv. 1 à 0 PX ; niveau supérieur 100 PX — `donnee-vo` (carrière `careers.json#tueur` présente ; l'Activité absente, V ; variantes de carrière DPG p.58)

### V. Campagnes naines (l.1788-2331)
Récit : thèmes et accroches par forteresse (l.1788-1921, ~30 accroches), nains et Empire, rancunes (l.1922-2003), 2 encadrés : 1 ligne par bloc, aucune valeur. l.1965 Dette de Heinmann, l.2047-2071 serments : récit.

- `LSS 01 l.2004-2023` **[table·neuf]** Humeur des rancunes 1d10 (±2) : -1 Social -10 ; 0-2 -5 ; 3-9 rien ; 10-12+ Soc +5 et +1 Fortune max — `donnee-vo` (p. 74-76)
- `LSS 01 l.2024-2046` **[table]** 15 rancunes du clan Ironfist (p. 75) (datées, sans valeur mécanique) — `scenario`
- `LSS 01 l.2072-2088` **[règle]** Jouer un Tueur ; le Destin vaut pour lui — `present:careers.json#tueur` (récit)
- `LSS 01 l.2089-2093` **[règle·neuf]** Tueur exempt de « With Great Power… » (statut) — `donnee-vo` (option du MJ)
- `LSS 01 l.2094-2112` **[règle/objet·neuf]** Protections de Grimnir : Savoir (Théologie) -30, Savoir (Runes) -20, Art (Tatouage) +0 ; 10+2d10 h - BD ; Résistance à la magie +2, max BE+2 — `systeme-manquant` (absent ; `trappings.json#tatouage` sans effet, V)

#### PNJ et objets
- `LSS 01 l.2113-2153` **[PNJ·neuf]** Gotrek Gurnisson, Bronze 2 : M3 CC95 CT25 F75 E85 I45 Ag45 Dex65 Int51 FM85 Soc18 B55 ; 3 Destin ; borgne — `scenario` (V ; `Gottri Gurnisson` VF est un autre PNJ)
- `LSS 01 l.2141-2147` **[arme·neuf]** Hache de Gotrek : +2 Dégâts, ignore 2 PA, +5/+10/+15 Blessures contre Grande/Énorme/Monstrueuse — `scenario`
- `LSS 01 l.2154-2189` **[PNJ·neuf]** Felix Jaeger, Bronze 2 : M4 CC55 CT45 F46 E47 I53 Ag35 Dex34 Int62 FM48 Soc44 B16 ; Armure 2 (6), Karaghul +9 — `scenario` (V)
- `LSS 01 l.2169-2175` **[arme·neuf]** Karaghul : +30 Initiative au combat ; contre Dragons ignore BE, Blessures ×2 ; Rapide, Pénétrante — `scenario` (V)

#### Créatures
- `LSS 01 l.2190-2230` **[créature·neuf]** Engloutisseur (Gorger) : M6 CC30 CT- F55 E55 I20 Ag35 Dex15 Int15 FM30 Soc5 B46 ; Morsure +8, Griffes +9 (Empaleuse), Vision dans le noir, Endurci, Affamé, Immunité psychologie, Infecté, Infestation, Grande, Pisteur ; options Fureur, Mutation, Insensible, Territorial, Grimpeur — `donnee-vo` (aucune entrée `creatures.json` ; VF : seulement « Goinfre costaud », V)
- `LSS 01 l.2213-2216` **[trait·neuf]** Mâchoires distensibles (Morsure Immobilisante) ; Dents remplaçables (1d10 j) — `donnee-vo`
- `LSS 01 l.2231-2249` **[créature·neuf]** Dragon de magma : M6 CC65 CT60 F65 E75 I60 Ag25 Dex15 Int45 FM85 Soc15 B112 ; Armure 6 (13), Morsure +10, Souffle +17, Vol 80, Sinistre 3, Immunité feu/fumée, Énorme, Queue +9, Griffes +10 (Taille, Pénétrante) — `variante:creatures.json#dragon` (I60/Ag25, B112 contre 104, traits propres) ; profil distinct absent, V
- `LSS 01 l.2250-2261` **[PNJ·neuf]** Hagdar : M5 CC60 CT60 F69 E79 I40 Ag10 Dex5 Int45 FM85 Soc10 B224 ; Armure 8 (15), Démoniaque 9+, Monstrueux — `scenario` (V)
- `LSS 01 l.2259-2261` **[trait·neuf]** Souffle de soufre : 2 Avantages, 20+BE m, zone BF m, opposé CT/Esquive, ignore l'armure, En flammes + Aveuglé + 2 Empoisonné, magique — `donnee-vo` (`breath-types.json` : aucun souffle cumulant ces États, S)
- `LSS 01 l.2262-2272` **[récit]** 3 volcans possibles pour un repaire — `scenario`
- `LSS 01 l.2273-2290` **[créature·neuf]** Idole sauvage de Gork (ou Mork) : M6 CC45 CT- F70 E65 I20 Ag10 B52 ; Armure 4 (10), Fabriqué, Increvable, Infecté, Insensible à la douleur, Grande (option Énorme/Monstrueuse), Stupide, Instable, Poings +11 — `donnee-vo` (`Tribes and Tribulations 11 l.446` l'évoque sans profil ; absent de `creatures.json`, V)
- `LSS 01 l.2291-2313` **[rituel·neuf]** Éveiller l'idole : NI 100 (200 Énorme, 400 Monstrueuse), PX 0, idole de taille suffisante ; chaque Round Résistance +20 ou -1 F ou E définitif ; Commandement +0 par Round pour la guider — `donnee-vo` (absent de `spells.json`, V)
- `LSS 01 l.2314-2331` **[table·neuf]** Idole sans chaman 1d10 : Détruite 1-2, Effigie 3-4 (NI ÷2), Rage 1d10 j 5-6, 1d10 mois 7-8, Possédée 9-10 — `donnee-vo`

### VI. Les skavens des Montagnes Grises (l.2332-2533)
Récit : clans Morbidus, Pestilens, Septik (l.2332-2352) ; complot, fioles, usage, plans (l.2359-2372, 2443-2461, 2488-2508) : `scenario`.

- `LSS 01 l.2353-2358` **[PNJ]** Archipontife Sitch, chef de bêtes Grotchrot : sans profil — `scenario`
- `LSS 01 l.2373-2378` **[règle]** Composition de la meute : chef, 1 moine nommé, 6 moines, 18 guerriers, 30 rats — `scenario`
- `LSS 01 l.2379-2394` **[créature]** Moine de la peste : M5 CC35 CT30 F35 E45 I40 Ag35 Dex30 Int30 FM25 Soc20 B13 — `variante:creatures.json#jeune-moine-de-la-peste` (FM 25 au lieu de 30, B 13 au lieu de 14, V)
- `LSS 01 l.2395-2416` **[créature]** Guerrier du clan Morbidus : M5 CC35 CT30 F35 E35 I50 Ag35 Dex30 Int30 FM25 Soc20 B11 — `variante:creatures.json#guerrier-des-clans` (CC/F/E +5, I 50, FM 25, V)
- `LSS 01 l.2417-2429` **[PNJ·neuf]** Hesh le Contaminateur : CC45 F45 E50 I40 FM45 B13 ; Arme +8 — `scenario`
- `LSS 01 l.2430-2442` **[créature]** Rat pestiféré : M4 CC35 F30 E25 I25 Ag35 Int15 FM15 Soc11 B5 ; Maladie (Poumon écumant), Dressé — `variante:creatures.json#rat-geant` (CC 35 au lieu de 25, maladie et dressage, V)
- `LSS 01 l.2462-2478` **[maladie·neuf]** Fièvre du ventre noir : Résistance +0, incubation 1d10 j, durée 2d10 j, Toxine/Fléau (Grave), Persistant (+0), Fièvre, Malaise, Nausée ; -3 DR pour identifier/soigner ; fioles 13 mois, eau souillée 6 mois — `donnee-vo` (absent de `maladies.json`, V ; liée au complot)
- `LSS 01 l.2479-2487` **[maladie·neuf]** Poumon écumant (Foaming Lungrot) : Résistance +20, incubation 1d10 j, durée 1d10+7 j, Toux, Persistant (+0), Malaise, Blessé ; skavens sans Blessé ; immunité après — `donnee-vo` (absent, V)
- `LSS 01 l.2509-2525` **[PNJ·neuf]** Chef Blistrox Blyte : M5 CC55 CT40 F50 E50 I55 Ag50 Dex30 Int35 FM45 Soc30 B19 ; Armure 4 (9), hallebarde +9 — `scenario` (V)
- `LSS 01 l.2526-2529` **[arme]** Hallebarde maleforgée : Défensive, Empaleuse ou Taille (2A), Pénétrante, magique ; un Critique = corruption mineure — `scenario` (règle VF des armes maleforgées, `Rat Cornu Compagnon 21 l.75-77`, non saisie, V)
- `LSS 01 l.2530-2531` **[objet]** Charme en malepierre : Talent Chance 3 ; non-skaven : corruption modérée/heure — `variante:trappings.json#talisman-a-malepierre` (VF : relance 1 Test/13 h, V)
- `LSS 01 l.2532-2533` **[objet]** Skalm : 1d10+1 Blessures, corruption modérée — `present:trappings.json#skataplasme` (V)

### Runes citées par LSS (renvoi DPG chap. 5, non recensé)
Présentes en titre dans le DPG (sonde V), absentes du catalogue (aucune donnée de rune dans `src/data`) :
- `LSS 01 l.236-885` Alaric le Fou, Skalf Blackhammer, Royauté, Pierre, Résistance, Puissance, Chance, Fournaise, Dépit, Fer, Fendage, Taille, Protection (Shielding), Châtiment, Sauvegarde (Warding), Fureur, Vérité — renvoi DPG, non compté
- `LSS 01 l.250-885` Rune de Frappe (+10/+20) — `present:` VF non saisie (`La Mer de Griffe 06 l.253`, +10 CC ; LSS l'écrit sur CàC 2 mains)
Titres **non trouvés** dans le DPG (sonde sur les intitulés, V) :
- `LSS 01 l.238` Tueuse de géants (inverser l'attaque et le Critique contre un Géant) — `donnee-vo`
- `LSS 01 l.248` Préservation (retire le Défaut *Points faibles*) — `donnee-vo`
- `LSS 01 l.250` Maître-rune de Skaldour (-4 Dégâts reçus) — `donnee-vo`
- `LSS 01 l.356` Maître-rune de Consternation (voir Thunderhorn) — `donnee-vo`
- `LSS 01 l.362` Maître-rune d'Écrasement (*Smiting* : Blessures ×2 +4) — `donnee-vo`
- `LSS 01 l.421` Parade (inverser les oppositions) — `donnee-vo`
- `LSS 01 l.884` Maître-rune du Tueur de gobelins — `donnee-vo`

### Talents cités sur les profils (renvois, non recensés)
Rancune ancestrale, Longue mémoire, Défi magique, Feu de forge, Magie runique (maîtrise), Fortification liquide : titres présents au DPG (V). `Tunnel Rat` : probablement `talents.json#rat-d-egout` (S).

### Renvois au DPG à signaler à l'autre lot
Dorin et Katalin (p.13-14), laissez-passer (p.18), carrières Tueur alternatives (p.58), Brasseur nain (p.60), Rancunes (p.82-84), canon nain (p.99), forge de runes (p.123-124).

### Défauts d'extraction (`01 - Lords of Stone and Steel.md`)
- Le livre imprime « Migdhal Vongalbarak » (p. 15) et « Vongalbavak » (table, p. 23), le roi « Alfrik » (p. 15) et « Alrik » Ranulfsson (table), et laisse vide la Richesse de Karak Ziflin (p. 24).
- La table d'Instabilité imprime des bornes qui se chevauchent : « 01 to 50 » puis « 50 to 75 » (p. 59).

### Non vérifié
- Effets des runes LSS non comparés un à un avec le DPG (autre lot).
- Titres de runes « non trouvés » : sonde sur les libellés exacts du DPG ; un équivalent sous un autre nom reste possible.
- Équivalents VF des lignes `donnee-vo` : sondés par mots-clés, pas par lecture des livres VF.
- Productions du gazetteer non transcrites (table lisible, p. 23-24).

## Inventaire VO : Temple of Spite (TOS) — MyEdO/game#7469

**Apport** (supplément **5e**, 47 fichiers, 4 851 lignes, toutes lues ; catalogue sondé à `798edab9f9`) : 4 profils elfes noirs et 15 gabarits, montures et bêtes, 24 sorts de Magie Noire, Dons de Khaine, armes, artillerie, poisons, 2 chariots, 7 navires, 22 PNJ à profil.
**Disposition proposée : registre** (bestiaire elfe noir, sorts, équipement, navires) ; aventures, factions, PNJ et tables de l'arche : **scénario seul**.

**Systèmes manquants** (aucun livre autorisé, sondes `docs/raw/`, `src/engine`, `src/data`) :
- **Magie Noire elfique** (`TOS 27 l.34-53`, `28 l.5-24`) : incidents toujours majeurs, complications, pactes d'âme payés en DR de surincantation. Gain : jouer ou affronter une sorcière druchii.
- **Dons de Khaine** (`TOS 29 l.5-43`) : manœuvres déclenchées après avoir blessé, Test de CC à seuil de DR ou 1 point de Chance. Gain : assassins et furies qui se battent autrement.
- **Navire tiré par une bête** (`TOS 24 l.11-16`) : Dressage à la place de Voile ou Aviron, encalminé si la bête meurt. Gain : navires à helldrake ou dragon de mer.

**Comparaison** : La Mer des Griffes a déjà le Kharibde, Triton et les arches noires en récit (`MDG 02 l.288-306`), sans profil d'elfe noir ni navire elfe. Lustria a le Sang-froid (**non saisi** dans `creatures.json`) et son onguent ; son artillerie et ses navires elfes ne sont pas saisis non plus.

**Dépendances hors TOS** (livres VO non intégrés : *High Elf Player's Guide*, *Sea Wardens of Cothique*, *The Corsairs of Captain Flariel*) : Yenlui sombre, chariots hauts-elfes.

---

### Conventions

`TOS NN l.X` = fichier `Source/Temple of Spite/NN - *.md`. « V » = VÉRIFIÉ par sonde, « S » = SUPPOSÉ. Sondes : libellés et ids de `src/data/*.json` (noms FR et EN), `git grep` sur `src/data` et `projets`, `grep` sur `Source/`.

### Récit (une ligne par chapitre)

- `TOS 00` : index. `01-05` : sous-titre seul.
- `TOS 06` : crédits et sommaire.
- `TOS 07` : histoire et image des Druchii. `08-10` : Naggaroth (fichiers quasi identiques), Malerion. `11` : six cités, tours de guet. `12` : l'arche.
- `TOS 13` : arches noires célèbres, histoire du *Temple of Spite*. `14` : visite des lieux. `15` : factions et politique.
- `TOS 16` : abordage, rencontres. `17` : campagnes, puis bestiaire et gabarits. `25-27` : magie noire, récit.
- `TOS 30-31` Blackswords ; `32` Fell Brethren ; `33` Glass Thorn ; `34` Khaine's Eyes ; `35-36` ménagerie ; `37` Nightwake ; `38` Knives of Khaine ; `39` culte de Khaine ; `40-41` créer un elfe noir ; `42-44` Helbane, Kheitalla, Grimwitch ; `45` suite Grimwitch ; `46` index.

### Profils et gabarits elfes noirs (`TOS 17`)

Ordre : M CC CT F E I Ag Dex Int FM Soc B.

- `TOS 17 l.282-296` **[créature·neuf]** Dark Elf — 5 40 40 30 30 50 40 40 40 40 30 13 ; Haine (Hauts Elfes), Vision nocturne ; arbalète à répétition (Recharge 6) ; optionnels Frenzy, Stealthy (p. 45) — donnee-vo (V : seul `groups.json#elfe-noir`, aucun profil)
- `TOS 17 l.300-318` **[créature·neuf]** Dark Elf City Lowborn — 5 40 40 30 30 50 40 45 45 40 30 13 ; arbalète de poing à répétition (Recharge 9) ; optionnels Champion, Frenzy (p. 45) — donnee-vo (V)
- `TOS 17 l.322-338` **[créature·neuf]** Dark Elf Highborn — 5 45 40 30 30 50 40 40 40 40 45 13 ; optionnels Champion, Corruption mentale, Protection 9 — donnee-vo (V)
- `TOS 17 l.342-361` **[créature·neuf]** Dark Elf Wilderness Lowborn — 5 40 45 30 30 50 40 40 45 40 30 13 ; Belliqueux, Foulée (Forêt) ; optionnels Champion, Frénésie, Venin (Challenging) — donnee-vo (V)
- `TOS 17 l.426-440` **[règle·neuf]** Options d'armure des elfes noirs — BE 3, légère +1, moyenne +3, casque +2 tête, bouclier +2, cape de dragon des mers +2 corps (Partielle) — donnee-vo (V)
- `TOS 17 l.796-807` **[table·neuf]** Gabarit Druchii Warrior — CC+10 CT+10 F+5 I+5 Ag+10 FM+10 ; Rechargement rapide ou Porte-bouclier — donnee-vo (V : `creatureTemplates.json` sans gabarit elfe noir, sondes `druchii|elfe noir`)
- `TOS 17 l.812-824` **[table·neuf]** Gabarit Druchii Elite — CC+15 CT+10 F+15 I+20 Ag+10 FM+15 ; variante chevaliers — donnee-vo (V)
- `TOS 17 l.829-841` **[table·neuf]** Gabarit Druchii Officer — CC+25 CT+20 F+10 I+20 Ag+10 FM+15 Soc+20 — donnee-vo (V)
- `TOS 17 l.846-860` **[table·neuf]** Gabarit Reaver Captain — CC+20 CT+20 F+10 I+20 Ag+20 FM+15 Soc+20 — donnee-vo (V)
- `TOS 17 l.865-880` **[table·neuf]** Gabarit Corsair — CC+10 CT+5 F+5 I+10 Ag+10 FM+10 — donnee-vo (V)
- `TOS 17 l.885-897` **[table·neuf]** Gabarit Bloodshade — CC+10 CT+20 F+10 I+15 Ag+20 FM+15 Soc+10 — donnee-vo (V)
- `TOS 17 l.899-928` **[table·neuf]** Gabarit Scout (Shade, Dark Rider) — CT+15 I+10 Ag+15 FM+10 (p. 54) — donnee-vo (V)
- `TOS 17 l.930-944` **[table·neuf]** Gabarit Assassin — CC+30 CT+20 F+10 I+20 Ag+20 Dex+10 Int+20 FM+20 Soc+10 ; 1-3 Dons de Khaine — donnee-vo (V ; `creatures.json#assassin` est un autre profil)
- `TOS 17 l.949-985` **[table·neuf]** Gabarit Druchii Sorceress — I+10 Int+15 FM+15 Soc+10 (p. 55) ; jusqu'à 5 sorts mineurs et 7 autres — donnee-vo (V)
- `TOS 17 l.967-983` **[table·neuf]** Gabarit Supreme Sorceress — CC+5 I+20 Ag+10 Dex+10 Int+30 FM+30 Soc+20 ; jusqu'à 12 sorts — donnee-vo (V)
- `TOS 17 l.995-1009` **[table·neuf]** Gabarit Witch Elf — CC+10 F+10 I+10 Ag+10 FM+10 (p. 55) — donnee-vo (V)
- `TOS 17 l.1014-1021` **[table·neuf]** Gabarit Hag — CC+20 F+10 I+20 Ag+20 Int+10 FM+20 Soc+10 — donnee-vo (V)
- `TOS 17 l.1026-1029` **[table·neuf]** Gabarit Highborn Entourage — CC+10 CT+5 I+10 Ag+5 Dex+5 Int+10 Soc+15 (compétences en `l.1051-1057`) — donnee-vo (V)
- `TOS 17 l.1043-1049` **[table·neuf]** Gabarit Beastmaster — CC+5 CT+10 I+5 Ag+5 Int+5 FM+5 (p. 56) — donnee-vo (V)
- `TOS 17 l.1062-1080` **[table·neuf]** Gabarit Servant — CC+5 F+5 E+5 I+15 Ag+10 Dex+5 Int+5 Soc+15 (p. 56) — donnee-vo (V)
- `TOS 33 l.60-61` **[règle·neuf]** Espion : retirer Haine (Hauts Elfes) — scenario (V)
- `TOS 40 l.9-30` **[table·neuf]** Générateur de noms elfes noirs — donnee-vo (S)
- `TOS 40 l.35-41` **[espèce·neuf]** Compétences et Talents d'espèce « Dark Elf » (sans caractéristiques ni carrières) — donnee-vo (V : `species.json` = hauts-elfes et elfes-sylvains seulement)

### Créatures, montures, bêtes (`TOS 17`, `35`)

- `TOS 17 l.366-391` **[créature·neuf]** Dark Steed — M9 CC25 F45 E35 I15 Ag30 Int10 FM10 Soc10 B22 ; Sabots +12 ; Bestial, Vision nocturne, Taille (Grande), Skittish — donnee-vo (V : `coursier` est un autre profil, aucun destrier noir)
- `TOS 17 l.393-418` **[créature·republie]** Dark Pegasus — M8 CC45 F45 E40 I25 Ag40 Int15 FM25 B28 (mêmes chiffres) ; diffère : Vision nocturne au lieu d'Infravision, Vol 100 au lieu de 120, Sabots +12 (Pummel), Cornes +8 — variante:creatures.json#pegase-noir (V)
- `TOS 17 l.442-467` **[créature·republie]** Naggarothi Cold One — M7 CC45 F45 E45 I25 Ag30 Int15 FM35 B30 ; Griffes +12, Morsure +7, Écailles +2 ; le profil `Lustria 74 l.19` a CC42 F42 et **n'est pas saisi** — donnee-vo (V : sondes `sang-froid|cold one|nauglir`)
- `TOS 17 l.469-494` **[créature·republie]** Kharibdyss — mêmes caractéristiques, B68 au lieu de 72 ; Griffes +14, Morsure +9, Queue +8, BE 5 +2 écailles ; ajoute Many Heads 5, Belliqueux, Pisteur ; Venin (Difficult) — variante:creatures.json#kharibde (V) (p. 46)
- `TOS 17 l.515-562` **[créature·republie]** War Hydra — M6 CC45 F55 E55 I15 Ag35 Int15 FM25 B68 (F55 au lieu de 50) ; Serres +14, Morsure +8, Souffle feu ou poison ; Many Heads 5, Foulée (Montagnes, Marais) — variante:creatures.json#hydre (V)
- `TOS 17 l.529-533` **[créature·republie]** Manticore — renvoi au CRB — present:creatures.json#manticore (V ; le profil 5e `CRB 106 l.297` diffère du profil saisi)
- `TOS 17 l.564-565` **[trait·republie]** Many Heads (n) — identique à `CRB 115 l.152`, livre autorisé, **non saisi** dans `traits.json` — present:CRB (V : sondes `tête|têtes|heads`)
- `TOS 17 l.567-597` **[créature·republie]** Harpy — M5 CC40 F35 E30 I56 Ag52 Dex35 Int20 FM25 Soc10 B11 ; Griffes +6 ; Vol 60, Affamé, Infecté, Skittish — variante:creatures.json#harpies (V : M4, F40, E40, B18, source non officielle)
- `TOS 17 l.611-618, 644-661` **[créature·neuf]** Helldrake — M7 CC55 F65 E65 I60 Ag35 Dex10 Int45 FM45 Soc10 B80 ; Griffes +16, Morsure +9, Queue +8 ; Créature marine, Frénésie, Taille (Monstrueuse) — donnee-vo (V)
- `TOS 17 l.619-642` **[créature·neuf]** Juvenile Helldrake — M7 CC50 F55 E55 I60 Ag35 Dex10 Int35 FM40 Soc10 B38 ; Griffes +15, Taille (Énorme) — donnee-vo (V)
- `TOS 17 l.666-692` **[créature·neuf]** Sea Dragon — M10 CC70 CT60 F70 E80 I60 Ag25 Dex10 Int55 FM60 Soc25 B168 ; Griffes +25, Morsure +10, Queue +9, Souffle, BE 8 +3 — donnee-vo (V : `dragon*`, `leviathan*` sont d'autres bêtes)
- `TOS 17 l.694-754` **[créature·neuf]** Druchii Anointed — M5 CC85 CT75 F55 E45 I90 Ag90 Dex90 Int55 FM65 Soc65 B19 ; Épée +9 ; Champion, Corruption (Mineure), Perturbant, Peur, Protection 8 — donnee-vo (V)
- `TOS 17 l.747` **[trait·republie]** Mark of Slaanesh — present:traits.json#marque-de-slaanesh (V : même texte que `CRB 115 l.164`)
- `TOS 17 l.756-785` **[créature·neuf]** Doomfire Warlock — 5 40 40 40 30 50 40 40 40 40 10 14 ; Épée +8 ; Venin, Protection 8 — donnee-vo (V)
- `TOS 17 l.773-781` **[trait·neuf]** Afraid (Followers of Slaanesh), Coven Sorcerer, Prey of the Dark Prince (perd Protection) — donnee-vo (V : absents de `traits.json`)
- `TOS 17 l.352, 460, 490, 492, 595-597, 635` **[trait·republie]** Belligerent, Cold-blooded, Constrictor, Distracting, Skittish, Marine Creature — present:traits.json#belliqueux, a-sang-froid, constricteur, perturbant, nerveux, creature-marine (V sur les ids ; S que Skittish = `nerveux`)
- `TOS 35 l.76` **[créature·republie]** Chien de meute — profil Dog + Taille (Moyenne), Pisteur, Dressé — present:creatures.json#chien (V)
- `TOS 35 l.91-101` **[créature·neuf]** Hydre modifiée — Sang corrosif, Furtif, sans Souffle ni Régénération — scenario (V : `traits.json#sang-corrosif` existe)
- `TOS 36 l.13` **[créature·republie]** Culchan (les macaws, doomwings et lion de Chrace cités sans valeur) — present:creatures.json#culchans (V, source non officielle)
- `TOS 33 l.82-90` **[créature·neuf]** Dockside Thug — 4 35 35 40 30 35 30 35 30 35 30 13 ; Gaffe +8 — scenario (V)

### Magie Noire (`TOS 27-28`)

- `TOS 27 l.34-39` **[règle·neuf]** Incidents : tout incident majeur sauf Diction instinctive ; ingrédients sans effet ; 8 aux unités = incident majeur + 1 Corruption ; avance vers le Yenlui sombre — systeme-manquant (V : `domains.json#dhar` sans sort ni règle ; `docs/raw/4e/magie.md:703` n'a que `LDB 45 l.107-111`)
- `TOS 27 l.41-42, 55-65` **[table·neuf]** Dark Magic Complications 1d100, 8 entrées (01-11 … 88-00) ; déclencheurs : dissipation, Rituel interrompu, DR > NI+4 — systeme-manquant (V)
- `TOS 27 l.44-49` **[règle·neuf]** Soul Pacts — systeme-manquant (V : sondes `pacte d'âme|soul pact` ; `regles.json#sombre-pacte` est autre chose)
- `TOS 27 l.51-53` **[talent·neuf]** Soul Pact — Max 4, elfes seuls — donnee-vo (V : absent de `talents.json`)
- `TOS 28 l.6` **[règle·neuf]** Attribut de domaine : blessure et 3 DR au-delà du NI = effet de pacte — donnee-vo (V)
- `TOS 28 l.8-24` **[table·neuf]** Sorceress Pacts : Hekarti (Spiteful Conjuration ou Syphon Harm), Slaanesh (Object of Desire), Tzeentch (Reality Warp), Démon non aligné (Infernal Influence) (p. 64) — donnee-vo (V)

Les 24 sorts : tous donnee-vo (V : `spells.json` n'a aucun sort au domaine `dhar` ; les 7 de `sorcellerie` et les 5 de `demonologie` sont d'autres sorts ; sondes de libellés FR/EN sans homonyme). NI, portée, cible, durée :

- `TOS 28 l.14-19` **[sort·neuf]** Arnzipal's Dimensional Door — NI 10, FM yd, zone BFM, BFM Rounds — donnee-vo
- `TOS 28 l.25-28` **[sort·neuf]** Arnzipal's Black Horror — NI 13, FM yd, zone BFM, vortex 1d10+5 yd — donnee-vo
- `TOS 28 l.32-35` **[sort·neuf]** Bladewind — NI 9, BSoc×2 yd, zone BSoc, Dégâts BFM+4 — donnee-vo
- `TOS 28 l.37-40` **[sort·neuf]** Death Spasm — NI 6, FM yd, 1 cible, +4 ignore l'armure — donnee-vo
- `TOS 28 l.42-48` **[sort·neuf]** Chillwind — NI 10, Soc yd, zone BSoc, BFM Rounds, +8 ignore PA — donnee-vo
- `TOS 28 l.45-50` **[sort·neuf]** Disturbing Voices — NI 7, BFM yd, 1, 1d10 h — donnee-vo
- `TOS 28 l.52-65` **[sort·neuf]** Dominion — NI 10, Soc yd, zone BFM, BSoc Rounds, Sang-froid −30 — donnee-vo
- `TOS 28 l.55-58` **[sort·neuf]** Dark Hand of Destruction — NI 5, contact, +12, détruit l'armure non magique — donnee-vo
- `TOS 28 l.60-63` **[sort·neuf]** Darkstar Cloak — NI 8, soi, BFM Rounds, DR de Focalisation doublés — donnee-vo
- `TOS 28 l.67-70` **[sort·neuf]** Doombolt — NI 7, FM yd, 1, +8 (+4 sur Test de Savoir) — donnee-vo
- `TOS 28 l.72-77` **[sort·neuf]** Grasping Darkness — NI 9, Int yd, 1, Spéciale — donnee-vo
- `TOS 28 l.79-80, 96-98` **[sort·neuf]** Memory Leech — NI 10, contact, permanent, vole Talent ou Compétence — donnee-vo
- `TOS 28 l.82-93` **[sort·neuf]** Poisoned Whispers — NI 8, FM yd, 1, Spéciale — donnee-vo
- `TOS 28 l.100-103` **[sort·neuf]** Paralysing Nightmares — NI 6, contact, 1d10 nuits — donnee-vo
- `TOS 28 l.95, 105-107` **[sort·neuf]** Power of Darkness — NI 8, BFM yd, zone, +10 F et +10 I — donnee-vo
- `TOS 28 l.109-112` **[sort·neuf]** Shroud of Despair — NI 8, FM yd, zone BFM, Exténué par DR — donnee-vo
- `TOS 28 l.116-119` **[sort·neuf]** Skies Made Subservient — NI 10, Spéciale, BFM heures (météo MDG) — donnee-vo
- `TOS 28 l.121-124` **[sort·neuf]** Unravelling Will — NI 7, contact, 1d10 min, −4 DR en FM — donnee-vo
- `TOS 28 l.126-129` **[sort·neuf]** Soul Stealer — NI 10, FM yd, 1, +0 ignore BE et PA, vole des B maximum — donnee-vo
- `TOS 28 l.131-134` **[sort·neuf]** Stricken Voices — NI 9, FM yd, 1 + BFM, asphyxie — donnee-vo
- `TOS 28 l.136-141` **[sort·neuf]** Stolen Aspect — NI 7, FM yd, 1, BFM Rounds — donnee-vo
- `TOS 28 l.143-146` **[sort·neuf]** Witch Flight — NI 9, FM yd, soi, instantané — donnee-vo
- `TOS 28 l.148-151` **[sort·neuf]** Withering Presence — NI 8, contact, 1d10 h, −5 DR en Soc — donnee-vo
- `TOS 28 l.153-156` **[sort·neuf]** Word of Pain — NI 7, FM yd, zone BFM, BFM Rounds — donnee-vo
- `TOS 33 l.149` **[objet·neuf]** Veilstone Ring — sort *Illusion* (Ombres) 1 fois par jour — donnee-vo (V : absent de `trappings.json`)

### Dons de Khaine (`TOS 29`)

- `TOS 29 l.8-11` **[talent·neuf]** Gifts of Khaine — Test de CC après avoir blessé, action gratuite ; +2 DR si mort — systeme-manquant (V : sondes `Don de Khaine|Gifts of Khaine`, rien dans `src/engine` ni `docs/raw`)
- `TOS 29 l.13-15` **[règle·neuf]** Cry of War — 4 DR, Terreur à portée d'arme — donnee-vo (V)
- `TOS 29 l.17-19` **[règle·neuf]** Dance of Doom — 1 DR, +2 DR en Esquive — donnee-vo (V)
- `TOS 29 l.21-23` **[règle·neuf]** Dagger of Khaine — 1 DR, Dévastatrice, Magique, Précise — donnee-vo (V)
- `TOS 29 l.25-27` **[règle·neuf]** Eternal Torment — 3 DR, sur un coup mortel, +1 Chance — donnee-vo (V)
- `TOS 29 l.29-31` **[règle·neuf]** Hand of Khaine — 1 DR, Opposé Représentation/Sang-froid, Surpris — donnee-vo (V)
- `TOS 29 l.33-35` **[règle·neuf]** Hidden Blade — 2 DR, attaque de dague gratuite — donnee-vo (V)
- `TOS 29 l.37-39` **[règle·neuf]** Sting in the Tail — 2 DR, Empoisonné pendant 6 Rounds — donnee-vo (V)
- `TOS 29 l.41-43` **[règle·neuf]** Touch of Khaine — 2 DR, +3 DR en Corps à corps — donnee-vo (V)

### Armes, armures, artillerie (`TOS 18-20`)

- `TOS 18 l.13` **[arme·neuf]** Spineblade — 42 CO, Base, Courte, BF+3, Fine 2, Empaleuse, Précise — donnee-vo (V)
- `TOS 18 l.13` **[arme·neuf]** Soultaker — 126 CO, deux mains, Longue, BF+5, Dévastatrice, Fine 2, Empaleuse — donnee-vo (V)
- `TOS 18 l.13` **[arme·neuf]** Vambrace Blades — 212 CO, Pugilat, Personnelle, BF+2, Rapide, Fine 2, Slash (sans indice) — donnee-vo (V)
- `TOS 18 l.13, 38` **[arme·neuf]** Net (une main) — 12 CO, Parade, BF+0, Entangle, Fine 1, Défensive, À enroulement, Lente, Inoffensive — variante:trappings.json#filet-leste (V : 1 PA 10 s, deux mains, sans Fine)
- `TOS 18 l.16-20` **[arme·republie]** Sword, Spear, Draich (= Grande hache ou Zweihänder) — present:trappings.json#epee, lance (S pour le Draich)
- `TOS 20 l.8` **[arme·neuf]** Repeater Crossbow — 12 CO, portée 48, +8, Recharge 9, Répétition 3, Fine 1 (profils : portée 45, parfois Recharge 6) — donnee-vo (V : `trappings.json` n'a à répétition que pistolet et arquebuse)
- `TOS 20 l.9` **[arme·neuf]** Repeater Handbow — 14 CO, 10, +6, Pistolet, Recharge 9, Répétition 3, Fine 1 — donnee-vo (V : `arbalete-de-poing` = 6 CO, +7, sans répétition)
- `TOS 20 l.10` **[arme·neuf]** Reaper Bolt Thrower — 120 CO, 120, +9 ou +12, Précise, Salve 6, Équipe 2, Recharge 12 — donnee-vo (V : `siege-engines.json#baliste` = 150, +12, Recharge 3, sans salve)
- `TOS 20 l.11` **[arme·neuf]** Sky Reaper — 160 CO, 90 (vertical sans perte), +8 ou +10, Précise, Salve 6, Équipe 2, Recharge 12 — donnee-vo (V)
- `TOS 20 l.12` **[arme·neuf]** Ravager Harpoon — 96 CO, 36, +10, Précise, Barbed Bolt, Empaleuse, Recharge 3 — donnee-vo (V : `lance-harpon` = 20, +10, autres atouts)
- `TOS 20 l.19-20` **[qualité·republie]** Slash (n) — critique : Hémorragique, Avantage dépensé pour un second — present:qualities.json#taillade (V)
- `TOS 20 l.26-27` **[qualité·neuf]** Barbed Bolt — Esquive ou À terre et traîné de 1d10 yd ; arracher : Difficile (−20), 1 B — donnee-vo (V : `filet-barbele` diffère)
- `TOS 20 l.32` **[armure·republie]** Dalakoi (cotte de mailles) — present:trappings.json#cotte-de-mailles (V)
- `TOS 20 l.34` **[règle·neuf]** Visière ou camail : retire Partielle — donnee-vo (S : règle du heaume non comparée)
- `TOS 20 l.36` **[armure·neuf]** Sea Dragon Cloak — 2 PA corps, Partielle, −1 PA par semaine sans vrasha ; sans prix — donnee-vo (V)

### Poisons, potions, drogues (`TOS 20-22`)

Aucun prix ni disponibilité donnés. Autres occurrences de ces noms dans `Source/` : seulement *Sea Wardens of Cothique* (non intégré).

- `TOS 20 l.24` **[objet·neuf]** Barvalk — retire Exténué, réduit d'un Test l'Exposition au froid — donnee-vo (V)
- `TOS 20 l.29`, `22 l.7` **[objet·neuf]** Hushalta — sommeil 1d10 h, BE B puis BE/h, +2 DR contre infection, −20 I et Int 2 h — donnee-vo (V)
- `TOS 22 l.9` **[objet·republie]** Black Lotus — present:trappings.json#lotus-noir (V)
- `TOS 22 l.11` **[objet·neuf]** Manbane — Endurance −10 sinon 2 Hémorragique et 3 Empoisonné — donnee-vo (V)
- `TOS 22 l.13` **[objet·neuf]** Sildru — Endurance −20 sinon Inconscient et 2 Empoisonné — donnee-vo (V)
- `TOS 22 l.22` **[objet·neuf]** Valikh — 1d10 Dégâts par Round ignore PA, Endurance −10 pour finir — donnee-vo (V)
- `TOS 22 l.24` **[objet·republie]** Vrasha — Insensible à la douleur 1d10 h, permanent après 10 usages ; sur plaie : retire Hémorragique, +2 B, 2 Exténué — variante:regles.json#montures-sang-froid (V : `Lustria 74 l.17` demande un Test d'Endurance et ne soigne pas)
- `TOS 22 l.26` **[objet·neuf]** Witchbrew — Frénésie et Haine (tous) 2d10 min — donnee-vo (V)
- `TOS 22 l.28` **[objet·neuf]** Zha'Kheril — +5 CC +5 Ag 1 h, puis −5 1 h — donnee-vo (V)

### Véhicules et navires (`TOS 22-24`)

- `TOS 22 l.18-19`, `24 l.30` **[véhicule·neuf]** Scourgerunner Chariot — Enc 15, porte 26, Exotique, 2 A, E50 B18, Choc M — donnee-vo (V : `vehicles.json` sans char elfe)
- `TOS 22 l.21, 30`, `24 l.31` **[véhicule·neuf]** Cold One Chariot — 20, 30, Limitée (« Scarce »), 2 A, E60 B20, Choc M+1 — donnee-vo (V)

Équipage, voile M(équipage), aviron, manœuvre, Taille, E, B, charge, traits. Aucun prix. Tous donnee-vo (V : `vehicles.json` sans navire elfe).

- `TOS 22 l.35-36`, `24 l.36` **[navire·neuf]** Ravenship — 65, 10(18), 4(30), +1 DR, 50, 75, 180, 350, Blindage, Clinfoc ; 12 balistes — donnee-vo
- `TOS 22 l.38-39`, `24 l.37` **[navire·neuf]** Storm Barque — 80, 11(35), –, –, 60, 75, 210, 450, Blindage, Clinfoc ; 18 balistes — donnee-vo
- `TOS 24 l.5-6, 38` **[navire·neuf]** Wrackhold — 35, 8(20), 4(20), –, 40, 65, 150, 450 ; 2 balistes (p. 60) — donnee-vo
- `TOS 24 l.8-9, 39` **[navire·neuf]** Tidescourge — 3, 4(2), 3(2), +1 DR, 15, 35, 25, 120 — donnee-vo
- `TOS 24 l.18-19, 44` **[navire·neuf]** Doomreaver — 10, nage 6(2), +2 DR, 30, 60, 100, 300, Captive Beast — donnee-vo
- `TOS 24 l.21-22, 45` **[navire·neuf]** Death Fortress — 20, 6(2), –, 50, 60, 200, 600, Blindage, Captive Beast ; 3 balistes — donnee-vo
- `TOS 24 l.24-25, 46` **[navire·neuf]** Harbinger — 2, 4(1), +2 DR, 15, 30, 40, 80, Captive Beast — donnee-vo
- `TOS 24 l.11-16` **[trait·neuf]** Captive Beast — Dressage pour les Tests de manœuvre ; encalminé si la bête meurt — systeme-manquant (V : `naval-traits.json` sans traction animale)

### Divinités, calendrier, monnaie

- `TOS 17 l.496-499`, `17 l.988-991`, `34 l.95-98` **[règle·neuf]** Anath Raema, Hekarti, Ladrielle — récit sans Bénédiction ni Miracle — donnee-vo (V : absentes de `gods.json`)
- `TOS 32 l.111-114`, `39 l.7-31` **[règle·republie]** Mathlann, culte de Khaine — present:gods.json#mathlann, khaine (V)
- `TOS 17 l.5-33` **[table·neuf]** Calendrier : 4 saisons de 100 jours (Sang, Désespoir, Décadence, Sauvagerie) et fêtes — donnee-vo (V : fichiers `calendar*.json` impériaux)
- `TOS 18 l.11` **[règle·neuf]** 1 lune d'argent = 8 CO ; vente aux seuls « elfes noirs » — scenario (V)

### L'arche : lieux chiffrés et tables (`TOS 14-16`)

- `TOS 14 l.40` **[lieu·neuf]** Moon Spire — Mannslieb pleine : 2 Chance et Talent Doomed — scenario (V)
- `TOS 16 l.9` **[règle·neuf]** Maze of Mists — Sang-froid +20, Perception −10 ; collision 52 — scenario (V)
- `TOS 16 l.17-22` **[règle·neuf]** Accostage et escalade — petit bateau Taille ≤ 18, Perception −30 ; 3 balistes, 5 si Taille ≥ 60 ; Escalade −20 — scenario (V)
- `TOS 16 l.43-57` **[table·neuf]** Encounters on Temple of Spite (4 zones, 1d100) et réactions 1d10 — scenario (V)
- `TOS 16 l.59-86` **[règle·neuf]** 6 réactions, 5 manières de converser — scenario (V)
- `TOS 16 l.106-128` **[table·neuf]** Événements 1d100, 20 entrées — scenario (V)
- `TOS 14 l.122, 140` **[lieu·neuf]** Arène (200 places) ; cellules de 20 à 100 captifs — scenario (V)

### Factions, rencontres, objets d'intrigue (`TOS 17`, `30-38`)

- `TOS 31 l.50-64` **[patron·neuf]** Valerion's Blackswords, environ 130 — scenario (V)
- `TOS 32 l.64-85` **[patron·neuf]** Fell Brethren, 34 corsaires, 27 marins, 32 captifs — scenario (V)
- `TOS 33 l.37` **[table·neuf]** Réseau Glass Thorn, 12 agents et couvertures — scenario (V) (p. 84)
- `TOS 34 l.54-77` **[patron·neuf]** Khaine's Eyes — scenario (V)
- `TOS 35 l.50-57` **[patron·neuf]** Scaleflayer Menagerie — scenario (V)
- `TOS 37 l.66-79` **[patron·neuf]** Company of the Nightwake — scenario (V)
- `TOS 38 l.68-79` **[patron·neuf]** Knives of Khaine — scenario (V)
- `TOS 31-38` **[activité·neuf]** 21 rencontres graduées (3 par faction ; `37 l.93` : 200 Enc de marbre, prix de base 6 ; `35 l.64` : 15 + 30 CO) — scenario (V)
- `TOS 17 l.37-228` **[activité·neuf]** 2 campagnes, 5 parties chacune — scenario
- `TOS 17 l.169-173` **[objet·neuf]** Periapt of Lileath — scenario (V)
- `TOS 34 l.57, 227` **[objet·neuf]** Power Familiar (Lior), Ebonswift ; `31 l.229` Impossible Prism ; `15 l.65` doomstones — scenario (S : familiers d'ADE3 non comparés)

### PNJ à profil (sonde V : aucun dans `creatures.json`)

- `TOS 31 l.94-137` **[PNJ·neuf]** Valerion Temendros — 5 70 60 40 30 70 50 40 40 55 65 15 — scenario
- `TOS 31 l.139-174` **[PNJ·neuf]** Damina Hroska — 5 70 60 40 30 70 60 55 65 60 50 16 ; éventail +6 — scenario
- `TOS 31 l.176-216` **[PNJ·neuf]** Hermizor — 5 55 45 30 30 60 45 45 50 40 60 13 — scenario
- `TOS 32 l.116-166` **[PNJ·neuf]** Jareth Brackblood — 5 60 60 40 30 70 60 40 40 55 60 15 — scenario
- `TOS 32 l.168-219` **[PNJ·neuf]** Demeth Soulbane — 5 50 65 35 30 60 50 40 40 50 30 14 — scenario
- `TOS 32 l.221-259` **[PNJ·neuf]** Zarugh Kelvain — 5 50 45 35 30 60 50 40 40 50 30 14 — scenario
- `TOS 33 l.122-149` **[PNJ·neuf]** Harzeth Duskmantle — 5 60 45 35 30 75 60 40 85 75 70 16 — scenario
- `TOS 33 l.154-181` **[PNJ·neuf]** Selin Ebonspite — 5 55 45 35 35 80 60 40 70 55 45 14 — scenario
- `TOS 33 l.186-215` **[PNJ·neuf]** Daleathra Bladeborn — 5 85 60 40 30 85 65 45 60 85 75 18 — scenario
- `TOS 34 l.100-131` **[PNJ·neuf]** Gref — 5 50 65 40 30 65 60 40 45 55 40 15 — scenario
- `TOS 34 l.133-176` **[PNJ·neuf]** Kalimel Nightpiercer — 5 40 55 30 30 60 55 40 40 50 30 14 — scenario
- `TOS 34 l.178-227` **[PNJ·neuf]** Samuril Meurlith — 5 45 40 30 30 70 50 50 70 70 50 16 — scenario
- `TOS 35 l.135-169` **[PNJ·neuf]** Scorath Scaleflayer — 5 60 70 37 35 72 60 58 67 66 48 17 — scenario
- `TOS 35 l.174-208` **[PNJ·neuf]** Kelrathi — 5 45 50 35 30 66 52 65 70 66 30 15 ; sorts mineurs et de Bête — scenario
- `TOS 37 l.130-187` **[PNJ·neuf]** Nyandra Filvanir — 5 60 60 40 30 70 60 45 45 55 60 15 — scenario
- `TOS 37 l.189-236` **[PNJ·neuf]** Anuidethar Veilthorn — 5 41 40 30 30 75 48 45 86 53 73 13 — scenario
- `TOS 38 l.133-171` **[PNJ·neuf]** Selthira Heartrender — 5 50 40 40 30 60 50 45 45 50 30 15 — scenario
- `TOS 38 l.173-218` **[PNJ·neuf]** Haidrath — 5 60 45 40 30 70 60 40 55 60 40 13 — scenario
- `TOS 38 l.220-244` **[PNJ·neuf]** Hulreth — 5 76 40 40 30 85 65 40 84 65 80 16 ; « Knife of Khaine » absent de la liste des Dons — scenario
- `TOS 42 l.43-81` **[PNJ·neuf]** Duriath Helbane — 5 75 75 50 35 80 70 60 65 70 75 18 — scenario
- `TOS 44 l.16-33, 48` **[PNJ·neuf]** Death Hag Kheitalla — 5 75 74 47 38 80 71 38 56 65 65 17 (p. 124) — scenario
- `TOS 45 l.13-39` **[PNJ·neuf]** Kernethar Grimwitch — 5 54 34 31 36 68 55 50 70 70 41 16 — scenario

### Non vérifié

- Talents et compétences des gabarits et PNJ non sondés un à un (noms LDB/CRB supposés présents) ; seuls Soul Pact et Gifts of Khaine sont établis neufs.
- Variantes 5e des atouts d'arme (Fine, Salve, Répétition, Recharge) non comparées valeur par valeur ; « Salve 6 » de TOS face à `qualities.json#salve` (AA) : S.
- `Sea Wardens of Cothique`, `The Corsairs of Captain Flariel`, `High Elf Player's Guide` non lus : doublons possibles avec leurs lots.

## Inventaire VO — lot cothique : Sea Wardens of Cothique (SWC)

**Disposition proposée : registre** (`books.json`, VO, `Source/Sea Wardens of Cothique`). 9 fichiers, 2 567 lignes lues en entier.
**Apporte** : règles de char de guerre (seul vrai système), 6 profils de créatures chiffrés (+1 roc divergent), 2 gardes génériques de Tor Koruali, 2 améliorations navales, navigation des Îles Changeantes (table), ~14 PNJ profilés et un complot (scénario).
**N'apporte pas** : aucune carrière, espèce, sort, miracle ou compétence nouveaux ; aucun profil de navire.

**Face à La Mer des Griffes** (`mer-des-griffes`, MDG) :
- Port de Tor Koruali : déjà saisi (`naval-ports#tor-koruali`), surplus et demande identiques ; SWC ajoute 4 cargaisons disponibles.
- Navires : SWC ne fait que les nommer. Profils : `HEPG 10` et `12` (lot hauts-elfes), `Lustria 38`. L'esquif renvoie à MDG p.93 (`vehicles#esquif`).
- Améliorations : les 9 « de MDG p.97-99 » citées par le chantier naval sont au catalogue ; **Elven Sails** et **Outrigger** sont neuves.
- Navigation : SWC renvoie à MDG p.103-120 pour le voyage et n'ajoute que la table des brumes et ses modificateurs ; un bonus d'Humeur de Manann.
- Aucune règle de MDG n'est contredite.

**Systèmes manquants** (aucun autre livre autorisé sondé ne les donne) :
1. Char de guerre en combat (`SWC 04`) : vitesse et pénalités, manœuvres, piétiner, frappe et fuite, plateforme de combat, lames de moyeu, mort d'une bête de trait. Le joueur y gagne de conduire et combattre en char. Sonde : `docs/raw/4e/combat.md` (char : seulement attaques contre véhicule, AA 10, et poursuites) ; `src/engine/vehicle.ts` (coque à PV, problèmes, allure forcée ; aucune manœuvre de combat) ; `Source/Enemy in Shadows Companion`, `Up in Arms` (aucun « war chariot / fighting platform » trouvé).

Compléments à l'Intrigue de HEPG (système déjà compté au lot hauts-elfes), sans système propre : réputation suivie, 2 activités, leviers chiffrés par PNJ, réussite à un coût.

**Dépendance inter-lots** : SWC suppose HEPG (yenlui, intrigue, Haute Magie, navires) ; `Temple of Spite` reprend ses chars (p.76) et ses Dons de Khaine avec des valeurs différentes.

### Chapitre par chapitre

Classement après `→`. `[V]` = sonde faite ; `[S]` = supposé.

#### 00, 07, 08 — index et couverture
- `SWC 00`, `07`, `08` : index, sommaire, 4e de couverture → scenario

#### 01 — Le royaume de Cothique
- `SWC 01 l.5-72` récit (géographie) → scenario
- `SWC 01 l.33-39` **[règle·neuf]** Cartes magiques des Îles Changeantes — Test combiné Savoir (Magie) Difficile (−10) + Navigation, lire l'elthárin → donnee-vo [V] (`Shifting Isles|Îles Changeantes` : rien)
- `SWC 01 l.40-48` **[règle·neuf]** Navigation des Îles Changeantes — 1 Test de Navigation/jour ; sans Seconde vue −2 DR, carte lue +2 DR, wayshard +1 DR → donnee-vo [V] (p. 6)
- `SWC 01 l.49-72` **[table·neuf]** Through the Mists — +4 : arrivée en avance ; 0/+3 : réussite ; −0/−1 : échouage 2d10 h ; −2/−4 : dérive 100+1d100 milles ; −5 : retour au point d'entrée → donnee-vo [V]
- `SWC 01 l.73-129` récit (13 lieux, sans valeur) → scenario
- `SWC 01 l.130-195` récit (culture, conseil des sept, armée ; Eagleclaw, hawkships, Skycutters nommés) → scenario
- `SWC 01 l.196-247` récit (religion et cultes) → scenario
- `SWC 01 l.248-269, 286-289` 5 amorces (Embers of Resistance, Shattered Glass, Endless Hunt, Like Cattle to Slaughter, manbane) → scenario
- `SWC 01 l.270-285` récit (serres, bœuf cothiqui) → scenario

#### 02 — Tor Koruali
- `SWC 02 l.1-52` récit ; 7 intrigues en cours résumées → scenario
- `SWC 02 l.53-65` **[table·neuf]** Peines types (Modérée / Grave / Odieuse ; 1-5 ans ; ≤ 5 ans aux Îles) → scenario (renvoi des catégories à `Deft Steps Light Fingers`)
- `SWC 02 l.66-68` **[objet·neuf]** Thauma Ataractic Gem — bracelet traqueur (Seconde vue), sorts stockés Choc ou Sommeil → scenario [V] (`Thauma|Ataracti` : rien de tel)
- `SWC 02 l.69-71` **[lieu·republie]** Commerce de Tor Koruali — Surplus pièces de navire +1, Demande bois +1 (MDG p.135) → present:naval-ports.json#tor-koruali [V]
- `SWC 02 l.71` **[lieu·neuf]** Autres cargaisons : Luxes, Sel, Poisson salé, Vin → variante:naval-ports.json#tor-koruali (production = `commerce-mer` seul) [V]
- `SWC 02 l.72-108` récit (districts) → scenario
- `SWC 02 l.109-232` récit (7 princes, palais ; parrainages : 300 Enc de grain, 200+ CO) → scenario
- `SWC 02 l.226-232` **[patron·neuf]** Dalloran comme Patron — +1 DR Marchandage à Skeggi, Marienburg, Miragliano → scenario
- `SWC 02 l.236-254` **[PNJ·neuf]** Prince Dalloran — M5 CC85 CT45 F44 E30 I88 Ag75 Dex65 Int88 FM83 Soc75 B18, Armour 4 (7), Weapon +8 → scenario
- `SWC 02 l.255-263` **[arme·neuf]** Blade of Sea Gold — Enc 1, +BF+4, Durable 3, Fine 3, Practical, ignore les PA → scenario
- `SWC 02 l.264-286` récit (Nemesis, jugement, palais) → scenario
- `SWC 02 l.287-387` **[table·neuf]** Leviers d'Intrigue de 6 princes (−3 à +5 DR) → scenario (système : HEPG 50)
- `SWC 02 l.388-392` récit (Scions of Mathlann) → scenario
- `SWC 02 l.393-406` **[créature·neuf]** Scion of Mathlann — M5 CC55 CT40 F30 E40 I50 Ag50 Dex50 Int40 FM50 Soc40 B16, Argent 3, Armour 4 (8), Lance +7, Épée +7 → donnee-vo [V] (`Scions|Mathlann` : aucun profil)
- `SWC 02 l.407-420` **[créature·neuf]** Scion of Mathlann Sentinel — CC60 CT45 E45 I65 FM55, B16, Argent 5 → donnee-vo [V]
- `SWC 02 l.421-427` **[règle·neuf]** ≥ 10 Scions à bord : +2d10 Humeur de Manann → donnee-vo [V] (`sea-events.json` : rien sur les Scions)
- `SWC 02 l.428-451` récit (cultes de Morathi, N'Kari, revivalistes) → scenario
- `SWC 02 l.452-526` récit (temples, sous-sanctuaires) ; `l.484-499` code de conduite Cadai (6 préceptes, sans valeur) → scenario
- `SWC 02 l.524-526` prime aux Spites : ≥ 1 CO → scenario
- `SWC 02 l.527-550` récit (port, défenses : ≤ 40 hawkships, 10 eagleships, 3 dragonships ; ylvathoi) → scenario
- `SWC 02 l.551-587` récit (base navale, marché au poisson : prix de départ doublés) → scenario
- `SWC 02 l.588-606` **[PNJ·neuf]** Princess Litharys — M6 CC82 CT81 F32 E46 I87 Ag77 Dex55 Int85 FM84 Soc60 B19, Armour 2 (7) → scenario
- `SWC 02 l.607-615` **[arme·neuf]** Incandescent Spear — Enc 2, Très longue, +BF+5, Durable 3, Fine 3, Impale, lumière de lanterne → scenario
- `SWC 02 l.616-672` récit (phare, gymnase, House of Reflection, temple, réservoir) → scenario
- `SWC 02 l.673-699` récit (observatoire, palais de Repos) → scenario
- `SWC 02 l.700-709` récit (Dalroth et Dannor ; pot-de-vin 10-20 CO) → scenario
- `SWC 02 l.710-727` **[PNJ·neuf]** Prince Dalroth — M5 CC73 CT41 F31 E31 I76 Ag42 Dex55 Int34 FM40 Soc42 B13 → scenario
- `SWC 02 l.728-734` **[arme·neuf]** Blade of Darting Steel — Enc 1, +BF+4, Durable 3, Fast, Fine 3, Precise → scenario
- `SWC 02 l.735-752` **[PNJ·neuf]** Prince Dannor — M5 CC59 CT51 F31 E31 I70 Ag44 Dex54 Int42 FM44 Soc53 B13 → scenario
- `SWC 02 l.753-759` **[arme·neuf]** Bow of Anirain — Enc 1, portée 150, +BF+5, Durable 3, Damaging, Fine 3, Precise → scenario
- `SWC 02 l.760-780` récit (House of Law, The Flying Fish) → scenario
- `SWC 02 l.781-789` récit (Rocs' Roost, 4 rocs) → scenario
- `SWC 02 l.790-804` **[créature·republie]** Swiftfeather Roc — M3 CC45 F40 E40 I50 Ag55 Int15 FM35 B32, Flight 100, Acute Sense → variante:creatures.json#roc-vifplume (Lustria : M2, Int 25, FM 45, Vol 160) [V]
- `SWC 02 l.805-850` récit (Hall of Sea Trade : +1 DR pro-Litharys ; Halls of Solace) → scenario
- `SWC 02 l.842-877` **[PNJ·neuf]** Illorahin Seabrow — M5 CC53 CT41 F38 E35 I62 Ag50 Dex50 Int43 FM45 Soc42 B13, Bronze 4 → scenario
- `SWC 02 l.878-887` récit (quartier culturel, musée) → scenario
- `SWC 02 l.888-890` **[objet·neuf]** Mirkwine — Test de Résistance à l'alcool raté : yenlui vers Sombre ; surdose = Frenzy → scenario [V] (`mirkwine|vin noir` : rien)
- `SWC 02 l.891-911` récit (Grey Oak) → scenario
- `SWC 02 l.912-933` **[PNJ·neuf]** Torrelain Moonrose — M5 CC44 CT42 F31 E32 I75 Ag65 Dex62 Int66 FM66 Soc65 B15, Domaine des Ombres → scenario
- `SWC 02 l.934-994` récit (académie navale, Azure Halls, amphithéâtre) → scenario
- `SWC 02 l.995-1040` **[PNJ·neuf]** High Receiver Fialthra — M5 CC66 CT42 F32 E44 I68 Ag63 Dex66 Int83 FM81 Soc67 B23, ~60 sorts listés, tous de livres tiers → scenario
- `SWC 02 l.1041-1061` récit (Chamber of Accords ; pots-de-vin 30-70 / 40-80 CO) → scenario
- `SWC 02 l.1062-1087` **[PNJ·neuf]** Herwig Algnar — M4 CC33 CT35 F31 E31 I45 Ag42 Dex31 Int58 FM38 Soc59 B12, Or 1 → scenario
- `SWC 02 l.1088-1099` récit (chantier Silverwave ; 9 améliorations MDG p.97-99) → present:naval-traits.json#ancre, #nid-de-pie, #figure-de-proue, #clinfoc, #cabine-de-luxe, #embarcation-de-bord, #belier, #lissage, #ralentisseurs-lateraux [V]
- `SWC 02 l.1100-1106` **[trait naval·neuf]** Elven Sails — 20 CO / 10 Enc (Tiny-Average), 120 CO / 60 Enc (plus grands), M +1 ; de série sur les navires de HEPG → donnee-vo [V] (`Elven Sail|voile elfique` : rien ; effet voisin de #lissage, source différente)
- `SWC 02 l.1107-1113` **[trait naval·neuf]** Outrigger — 2 / 200 / 600 CO, 15 / 150 / 350 Enc, Carries +25 % → donnee-vo [V] (`Outrigger|balancier` : rien)
- `SWC 02 l.1114-1116` amorce Twilight Regatta → scenario
- `SWC 02 l.1117-1145` récit (sanctuaire d'Asuryan, Driftspine, Lianllach, parcs) → scenario
- `SWC 02 l.1146-1148` amorce Hot Tea, Hot Blood (stimulant ≈ Délice de Ranald, LDB) → scenario
- `SWC 02 l.1149-1193` récit (Spites, superstitions, bois d'étoile) → scenario
- `SWC 02 l.1194-1198` **[lieu·neuf]** Starwood Grove — Test de Calme +2 DR ; créatures du Chaos : Calme Accessible (+0) pour entrer, sinon Fatigued → scenario
- `SWC 02 l.1199-1230` récit (Ceyluii ; détecter ses sorts Très Difficile −30, malédictions rompues au bois d'étoile) → scenario
- `SWC 02 l.1231-1247` **[PNJ·neuf]** Ceyluii, Shrike (Spite) — M4 CC50 CT53 F19 E35 I60 Ag88 Dex56 Int45 FM83 Soc51 B1 → scenario (p. 63)
- `SWC 02 l.1248-1287` 11 monuments et sites, sans valeur → scenario
- `SWC 02 l.1288-1343` **[PNJ·neuf]** Cireon Fleetcrest — M5 CC39 CT32 F29 E32 I68 Ag56 Dex62 Int75 FM49 Soc64 B12, Argent 4 ; 4 manigances → scenario
- `SWC 02 l.1344-1396` **[PNJ·neuf]** Revna Tharvig, espionne norse — M4 CC38 CT48 F49 E50 I33 Ag34 Dex39 Int41 FM34 Soc37 B17 ; déguisement percé par Intuition Difficile (−10) → scenario
- `SWC 02 l.1397-1401, 1407-1409` récit (oracles) → scenario
- `SWC 02 l.1402-1406` **[objet·neuf]** Dream Fish / caelain — Résistance Très Difficile (−30), visions 10d10 min, puis Sixième sens 1d10 jours → scenario [V]
- `SWC 02 l.1410-1424` **[règle·neuf]** Rite de Drakira (mare marron) — yenlui Sombre ; l'arme perd Undamaging, gagne Damaging, Fast, Impale, Practical, Precise contre la cible → scenario

#### 03 — A Poisonous Plot
- `SWC 03 l.1-71` complot et calendrier → scenario
- `SWC 03 l.72-85` **[maladie·neuf]** Crippling Plague — Résistance Difficile (−20), incubation 1d10 h, durée 5d10 j, Flux (grave), Malaise, Nausée, Blessé ; soins −3 DR → scenario [V] (`Crippling Plague` : rien ; symptômes présents dans `symptoms.json`)
- `SWC 03 l.86-114` **[PNJ·neuf]** Shadowblade — M6 CC95 CT89 F38 E41 I105 Ag90 Dex68 Int65 FM70 Soc53 B18, Armour 1 (5), Weapon +8 → scenario
- `SWC 03 l.111-112` esquif enchanté (MDG p.93), Test de Voile +4 DR → variante:vehicles.json#esquif (objet d'intrigue) [V]
- `SWC 03 l.115-121` **[objet·neuf]** Potion of Diabolic Strength — F +60, 1d10+3 Rounds, périme en 2d10 j → scenario
- `SWC 03 l.122-124` **[objet·neuf]** Heart of Woe — explose à la mort du porteur (Bombe, `l.134-136`) → scenario
- `SWC 03 l.125-127` **[objet·neuf]** Dark Venom — Résistance Difficile (−10), sinon Blessure purulente immédiate → donnee-vo [V] (`trappings.json` : lotus noir seul ; `Temple of Spite 23 l.13` donne d'autres valeurs : Difficile −20, Inconscient + 2 Empoisonné)
- `SWC 03 l.128-130` **[règle·republie]** Dons de Khaine (PNJ) — action gratuite, 1 point de Chance → donnee-vo (source : `Temple of Spite 29`, talent) [V]
- `SWC 03 l.131-133` **[talent·republie]** Dance of Doom — +2 DR Esquive → donnee-vo (identique à ToS 29) [V]
- `SWC 03 l.137-141` **[talent·republie]** Hand of Khaine, comme ToS 29 (Représentation (Danse) / Calme opposé, Surpris) → donnee-vo [V]
- `SWC 03 l.142-143` **[talent·republie]** Touch of Khaine — +2 DR Corps à corps (ToS : +3) → donnee-vo [V]
- `SWC 03 l.144+` **[arme·neuf]** Rending Stars — 15/–, Enc 0, Exotique, portée BF×4, +BF+1, Undamaging → donnee-vo [V] (`trappings.json` : seul #etoile-de-malepierre, autre arme)

#### 04 — Charioteering
- `SWC 04 l.5-12` **[règle·neuf]** Encombrement d'équipage par Taille (2 / 5 / 10 / 30 Enc), attelage = Enc total /10 → donnee-vo [V] (`docs/raw/4e/combat.md:1824` : seul le passager humain ≈ 10 Enc, concordant ; barème par Taille et dixième non trouvés)
- `SWC 04 l.15-31` **[table·republie]** Cart, Light/Medium/Heavy Wagon (20/75/100/125 CO ; E25-50 ; B10-95) → present:vehicles.json#charrette, #chariot-leger, #chariot-moyen, #chariot-lourd [V] (valeurs concordantes ; « chariot » FR = *wagon*)
- `SWC 04 l.15-31` **[véhicule·neuf]** Light Chariot — 80 CO, Enc 10, Carries 16, Exotique, 2 bêtes, E35, B10, Strike M/2 (p. 76) → donnee-vo [V] (aucun char de guerre dans `vehicles.json`)
- `SWC 04 l.15-31` **[véhicule·neuf]** Medium Chariot — 110 CO, 20, 24, 2-4, E50, B20, Strike M (p. 76) → donnee-vo
- `SWC 04 l.15-31` **[véhicule·neuf]** Tiranoc Chariot — 440 CO, 15, 24, 2, E50, B20, Strike M+1 (p. 76) → donnee-vo
- `SWC 04 l.15-31` **[véhicule·neuf]** White Lion Chariot — 440 CO, 25, 24, 2, E50, B20, Strike M+1 (p. 76) → donnee-vo
- `SWC 04 l.15-31` **[véhicule·neuf]** Heavy Chariot — 150 CO, 50, 32, 4, E50, B30, Strike M (p. 76) → donnee-vo
- `SWC 04 l.33-46` **[table·neuf]** Vitesse et pénalité de manœuvre : M 1-4 / 5-8 / 9-12 / 13-16 / 16+ → 0 à −4 DR ; charrette −2 DR de plus → systeme-manquant
- `SWC 04 l.47-64` **[règle·neuf]** Attaques contre char ; Tir ciblé −20 ; Critique : plateforme (½ Dégâts à un passager), harnais (−4 DR), roues → systeme-manquant (proche de `driving-mishap.json` et AA 10, sans les recouvrir)
- `SWC 04 l.65-73` **[règle·neuf]** Frappe du char — M à la place du BF, petit véhicule M/2, Undamaging → systeme-manquant
- `SWC 04 l.74-82` **[règle·neuf]** Lames de moyeu — perd Undamaging, gagne Impact, +2 DR piétiner → systeme-manquant
- `SWC 04 l.83-94` **[table·neuf]** Résultats de manœuvre (échec ; crash 2d10, Athlétisme −30) → systeme-manquant
- `SWC 04 l.95-109` **[règle·neuf]** Actions du conducteur : maintenir, manœuvre simple / rapide (+20) / complexe (−10), arrêt brusque → systeme-manquant
- `SWC 04 l.110-155` **[règle·neuf]** Trample and Crush — Test +0 puis opposé Conduite/Esquive, table +6 à −3 DR → systeme-manquant
- `SWC 04 l.156-166` **[règle·neuf]** Hit and Run → systeme-manquant
- `SWC 04 l.167-173` **[véhicule·neuf]** Tidecutter (40 CO) et Skycutter (≥ 500 CO) — comptent comme char léger → donnee-vo [V] (`Tidecutter|Skycutter` : rien dans `src/data`)
- `SWC 04 l.174-190` **[règle·neuf]** Plateforme de combat — +2 DR contre plus petit, −10, Esquive −20 sans Trick Rider → systeme-manquant
- `SWC 04 l.191-216` **[table·neuf]** Mort d'une bête de trait → systeme-manquant

#### 05 — Wild Beasts of Ulthuan
- `SWC 05 l.6-25` **[créature·republie]** White Lion — M8 CC55 F52 E48 I38 Ag42 Int15 FM50 B36, Armour 2, Bite +9 (Fast, Penetrating), Griffes +10, Fury, Grim 2, Large, Skittish, Stealthy, Stride, Tracker → variante:creatures.json#lion-de-guerre-de-chrace (Int 35, Soc 30, sans Nerveux ni Atouts d'arme ; options différentes) [V]
- `SWC 05 l.26-40` **[créature·republie]** Great Eagle — M3 CC65 F44 E43 I55 Ag52 Int38 FM43 Soc25 B32, Large, Bite +6, Claws +8, Flight 100 → variante:creatures.json#grand-aigle (ZI : M2 F55 E43 I35 Ag40 B68, Énorme, Vol 120) [V]
- `SWC 05 l.41-57` **[créature·neuf]** Kraken — M6 CC45 F80 E75 I35 Ag55 Dex35 Int10 FM65 B224, Monstrous, 8×Tentacules +9, Bec +12, Constrictor, Grim 3 → donnee-vo [V] (`creatures.json` : #leviathan, #leviathan-noir, #leviathan-phare, aucun kraken)
- `SWC 05 l.58-95` **[créature·neuf]** Flamespyre Phoenix — M3 CC70 F54 E53 I55 Ag52 Int40 FM50 Soc25 B40 (p. 83) ; Flight 100, Bite +7, Claws +9, Ward 8+ → donnee-vo [V] (aucun phénix au bestiaire)
- `SWC 05 l.72-84` **[table·neuf]** Phénix et vents tourbillonnants (1d10) → donnee-vo (complète `vents-tourbillonnants.json`) [S]
- `SWC 05 l.85-95` **[trait·neuf]** Attuned to Magic, Vulnerable to Cold (−4 DR), Wake of Fire (En flammes), Phoenix Reborn (NI 2, 2d10 Rounds) → donnee-vo [V] (`traits.json` : aucun)
- `SWC 05 l.96-107` **[créature·neuf]** Frostheart Phoenix — M2 CC75 F60 E60 I40 Ag52 Int40 FM60 Soc25 B48, Armour 2 (8), Flight 80 → donnee-vo [V]
- `SWC 05 l.108+` **[trait·neuf]** Freezing Aura (Exposition au froid chaque tour), Vulnerable to Heat (−4 DR) ; montures sans Dressé → donnee-vo [V]

#### 06 — Intrigue and Adventure
- `SWC 06 l.1-34` conseils de campagne → scenario
- `SWC 06 l.35-53` **[règle·neuf]** Coût de l'échec — 7 exemples de réussite à un coût → donnee-vo (complète HEPG 50-51) [S]
- `SWC 06 l.54-117` thèmes et intrigues politiques, 3 amorces → scenario
- `SWC 06 l.118-134` **[règle·neuf]** Réputation suivie, réputation de départ (étape 7 de la création) → donnee-vo (complète l'Intrigue HEPG) [S]
- `SWC 06 l.135-137` récit (poudre noire) → scenario
- `SWC 06 l.138-146` **[règle·neuf]** Marchandage opposé, défaut 2d10+45 → donnee-vo [S]
- `SWC 06 l.150-158` **[activité·neuf]** Cast Aspersions — Ragot Accessible (+20), opposé si la cible a des agents ; 1 fois par cible entre aventures → variante:activities.json#campagne-de-rumeurs (DSLF) [V] (mécanique à comparer)
- `SWC 06 l.159-171` **[activité·neuf]** Repair Reputation — Charme (+20) ou autre compétence ; pour autrui Ragot (+0) → variante:activities.json#reputation (LDB p.201) [V]
- `SWC 06 l.172-206` **[règle·neuf]** PNJ d'intrigue : Motivation, ambitions ; compétence 50-80 ou 2d10+40 → donnee-vo (complète HEPG) [S]
- `SWC 06 l.207-261` conseils de jeu des Hauts Elfes → scenario

### Comptes (une ligne d'entité ou de bloc)

donnee-vo 31 · present 3 · scenario 66 · systeme-manquant 10 · variante 7 · total 117

### Défauts d'extraction

- Le livre imprime la compétence « Tidcutter » au profil d'Illorahin (p. 49).
- À la ligne « Jink » (−3 DR) de Trample and Crush, le livre imprime le texte d'un Crash (p. 79).
- Le livre imprime « 40 CG » pour le prix du Tidecutter (p. 79).

### Non vérifié

- Talents, traits et sorts cités dans les profils de PNJ : non réconciliés un à un (renvois à des livres tiers, rien n'y est défini).
- Équivalences de noms FR non trouvées : absences SUPPOSÉES au-delà des motifs sondés.
- Sondes : `src/data`, `projets`, `docs/raw`, `src/engine` (hors générés et tests), et `Source/*/*.md` pour les reprises.
- Charrette et chariots VF : Coût, Enc, Carries, E, B vérifiés sur les quatre ; disponibilité et attelage non comparés.
- Contenu des activités `campagne-de-rumeurs` et `reputation` non comparé ligne à ligne.

## Inventaire VO, lot « cadre » (MyEdO/game#7469) : HOW, POW1, POW2, TAV, SOS, BAB

### En tête
| Livre | Apport neuf | Disposition proposée |
|---|---|---|
| HOW (Hirelings) | 7 profils, tarifs par mercenaire, Activités déléguées à un mercenaire | registre + PNJ en scénario |
| POW1 (Patrons I) | 6 profils, Skitter, 2 qualités eoniennes, 2 Activités de patron | registre + PNJ en scénario |
| POW2 (Patrons II) | 5 profils, fléau-encensoir, Momie des tourbières, trait Null, 4 Activités de patron | registre |
| TAV (Taverns) | générateur de taverne complet, 12 profils de personnel, boissons et chères tarifées | registre (priorité 1) |
| SOS (Shrines) | 5 sanctuaires à table d100, balles anti-magie, Cavaliers d'orage | scénario seul (table de prière à trancher) |
| BAB (Blood and Bramble) | 24 sorts (12 Magie naturelle, 12 Sorcellerie), pactes d'esprits, table d'invocation | registre (priorité 1) |

Systèmes manquants (détail dans le corps) :
1. **Générateur de taverne** (`TAV 04-25`) : le joueur trouve une auberge différente, peuplée et jouable à chaque halte.
2. **Activité déléguée à un mercenaire** (`HOW 01 l.15-19, 88-92, 181-187`) : agir en ville pendant que le groupe est à l'aventure.
3. Candidat faible, **prière à un sanctuaire avec issue aléatoire** (`SOS 01 l.10-13, 45-58`) : une offrande peut bénir ou maudire. Règles propres à chaque lieu dans le livre, classées `scenario`.

À savoir avant de coder :
- **RM (Reikland Miscellanea, mis à jour le 29/09/2023, VO, inscrit dans `books.json` sans `dir`)** republie POW1, POW2, SOS et BAB. Écarts relevés : fléau-encensoir (5 CO et *Dangerous*, contre 3 CO sans), Momie des tourbières (CC 25 contre 35), Guttra « Human » contre « Dwarf ». À trancher : RM est-il la source de citation ?
- `TAV 16` donne une difficulté par boisson : la bière y est Accessible (+20), alors que `trappings.json#biere-pinte` porte une valeur maison Intermédiaire.
- Hors lot : `activities.json` n'a « Passer commande » et « Faites-moi une faveur » qu'en 5e (`passer-commande-5e`, `faites-moi-une-faveur-5e`), alors que `docs/raw/4e/activites.md l.379, 435` les décrit en 4e.

Convention : `neuf` = absent des livres intégrés ; `republie` = déjà couvert par un livre autorisé. Les PNJ nommés sont classés `scenario` (brief), même quand leur profil est réutilisable.

---

### HOW : Hirelings of the Old World (`01`)

#### Introduction (l.1-20) : récit, plus une règle
- `HOW 01 l.15-19` **[règle·neuf]** Activités pour le compte du groupe : un mercenaire aide ou mène seul une Activité, pendant l'intermède ou pendant une aventure, contre paiement ; coût réductible par la confiance — systeme-manquant (`git grep` « henchm|hireling|mécène » sur `docs/raw`, `src/engine` ; `docs/raw/4e/economie.md l.424-440` ne traite que la paie ; DSLF 50-53 « Contact » ne délègue pas d'Activité)
- `HOW 01 l.8, 100-106` **[règle·republie]** Mercenaires et Hommes de main (LDB 75) — present:docs/raw/4e/economie.md#mercenaires (paie au Statut implémentée, `implemente.generated.md l.1331`)

#### Lantern (l.21-108) : 5 accroches et 1 aventure de prestige, récit
- `HOW 01 l.32-44` **[PNJ·neuf]** Luhrguhr « Lantern » Angryfist, Ogre docker (Bronze 3) : M6 CC35 CT19 F42 E55 I24 Ag21 Dex35 Int15 FM39 Soc31 B39 ; Armure 1, Affamé, Taille (Grande), Arme +9 — scenario (sonde `Angryfist|Poingcol` : aucun PNJ)
- `HOW 01 l.88-92` **[mercenaire·neuf]** Tarifs de Lantern : 6/– tâche, 1 CO jour, 6 CO semaine (ou en viande) ; porte +15 Enc. ; seul, Test de FM Intermédiaire (+0) sinon carnage — variante:docs/raw/4e/economie.md#mercenaires (LDB 75 : Bronze 3 donne 3 sous la tâche ; tarif propre au PNJ)
- `HOW 01 l.71-75` **[véhicule·republie]** La Gull Maraz : barge type + lissage de coque, superstructure allégée, gréement de course (DRC p.33, 64, 66), équipage 8 — present:src/data/vehicles.json#barge-fluviale (`naval-traits.json` « Lissage », « Gréement de course » ; superstructure allégée non sondée)

#### Liriwen (l.109-225) : 4 accroches et 1 aventure, récit
- `HOW 01 l.119-129` **[PNJ·neuf]** Liriwen Amberbloom, espion elfe sylvain (Argent 3) : M5 CC40 CT36 F28 E24 I50 Ag43 Dex44 Int44 FM43 Soc38 B10 ; Animosité (guetteurs), Armure 1, Arme +2 — scenario (sonde `Liriwen|Amberbloom` : rien)
- `HOW 01 l.152-179` **[PNJ·neuf]** Valette « The Baron » Meyer, cheffe de gang (Argent 3) : M4 CC44 CT25 F43 E44 I29 Ag28 Dex34 Int39 FM41 Soc46 B16 ; Armure 2, Arme +8, À distance +9 (Bribery et Charm imprimés sans valeur) (p. 11) — scenario (sonde `Valette|La Baronne` : rien ; Starter Set VO)
- `HOW 01 l.212-224` **[PNJ·neuf]** Soldat nain Harataki (Argent 3) : M3 CC45 CT45 F30 E45 I30 Ag30 Dex45 Int40 FM50 Soc20 B14 ; Armure 2, Arme +7 — scenario (sonde `Harataki|Vilda` : rien)
- `HOW 01 l.181-187` **[activité·neuf]** Avec Liriwen, « Observer une cible » ou « Dernières nouvelles » passent d'Intermédiaire (+0) à Accessible (+20), l'employeur présent ; ou il les mène seul ; maladresse : repéré — variante:src/data/activities.json#observer-une-cible (et `#dernieres-nouvelles` : difficulté et délégation)
- `HOW 01 l.194` **[mercenaire·neuf]** Tarifs de Liriwen : 3/– tâche, 9/– jour, 3 CO semaine, ou information, ou Délice de Ranald — variante:docs/raw/4e/economie.md#mercenaires (24 × Argent 3 = 3 CO 12/–)
- `HOW 01 l.129` **[objet·republie]** Délice de Ranald (3 CO) — present:src/data/trappings.json#« Délice de Ranald »

#### Henrietta (l.226-314) : 5 accroches et 1 aventure, récit
- `HOW 01 l.236-247` **[PNJ·neuf]** Henrietta « Corny » Cornflower, servante halfling (Argent 5) : M3 CC15 CT37 F19 E20 I35 Ag30 Dex47 Int38 FM44 Soc45 B8 ; Opinions tranchées (Bronze −10, Or +10) — scenario (sonde `Cornflower` : rien)
- `HOW 01 l.289-299` **[activité·neuf]** Avec Henrietta, « Réputation » coûte la moitié du revenu maximal et le Test devient « Easy (+10) » (p. 17) ; Échec stupéfiant : elle prend ses distances — variante:src/data/activities.json#reputation (coût, difficulté)
- `HOW 01 l.291-299` **[mercenaire·neuf]** Refuse un employeur de Bronze ; 3/– tâche, 9/– jour, 3 CO 4/– semaine ; Homme de main d'un personnage Or pour la moitié de son revenu — variante:docs/raw/4e/economie.md#mercenaires (tarif, condition de Statut, entretien d'Homme de main)
- `HOW 01 l.305-307` **[objet·neuf]** Remède d'Henrietta : Brise-cœur dilué, 2 États Empoisonné seulement — variante:src/data/trappings.json#« Brise-cœur » (dose diluée ; objet d'intrigue)
- `HOW 01 l.255-288` **[lieu·neuf]** Grey Lady Reform Society, Ella von Leyen, Rupert Lehman (vampire), sans profil — scenario (sonde `von Leyen|Grey Lady` : seul « Dame Grise » homonyme dans `locations.json`)

#### Angela the Red (l.315-422) : 5 accroches et 1 aventure, récit
- `HOW 01 l.324-337` **[PNJ·neuf]** Angela, maître de chasse (Argent 3) : M4 CC32 CT43 F26 E42 I26 Ag27 Dex35 Int28 FM33 Soc35 B13 ; Mutation (yeux écarlates), Arc +5 (60), Arme +3 ; sort Amitié animale — scenario (sonde `Angela la Rouge|Taalhoffer` : rien ; mutation « yeux écarlates » absente de `mutations.json`)
- `HOW 01 l.366-380` **[PNJ·neuf]** Helena Taalhoffer (Or 1) : M4 CC38 CT34 F33 E36 I30 Ag27 Dex36 Int39 FM39 Soc32 B18 ; Mutation (Atroces désirs, Accro à l'adrénaline), Arc long +9 (100), Dague +5, Rapière +7 — scenario (mutations : `mutations.json#atroces-desirs`, `#accro-a-l-adrenaline`)
- `HOW 01 l.400-404` **[activité·neuf]** Angela entraîne à Pistage ou Chevaucher (Cheval) ; éclaireuse en forêt et campagne seulement ; en ville Pistage Complexe (−10) ; paiement en faveurs — variante:src/data/activities.json#entrainement (maître nommé, paiement en faveur)
- `HOW 01 l.412-416` **[règle·republie]** Sacrifice à l'autel : corruption mentale « Unholy Rage » — present:src/data/mutations.json#colere-impie

### POW1 : Patrons of the Old World I (`01`)

#### Introduction (l.1-27) : récit
- `POW1 01 l.8-9, 20-22` **[règle·republie]** Compétences au-delà de 100 (LDB p.151) ; chaque patron offre une Activité, parfois après avoir gagné sa confiance — present:docs/raw/4e/tests.md (l.407)

#### Shelley Thorncobble (l.28-111) : 5 accroches et 1 aventure, récit
- `POW1 01 l.39-51` **[patron·neuf]** Scealleah « Shelley » Thorncobble, détective halfling (Or 2) : M3 CC14 CT42 F17 E25 I82 Ag72 Dex85 Int77 FM85 Soc90 B11 ; Effrayé (Rats), Mutation (Rêves chaotiques), Arme +3 — scenario (sonde `Thorncobble` : rien)
- `POW1 01 l.68-72` **[objet·neuf]** Skitter : 2/–, Enc 0, Rare ; Test de Résistance Très difficile (−30) sinon Inconscient 2 × DR négatif heures (min. 4) ; Corruption mineure, modérée au-delà de 8 h ; réveil : Résistance Difficile (−20) sinon Exténué 3 jours — donnee-vo (sonde `Skitter` : aucune drogue dans `trappings.json`)
- `POW1 01 l.101-111` **[activité·neuf]** « A Study in Skaven » : Recherche de savoir pour un Lettré de confiance, +10 ; à +6 DR, *Rattus Rex Conspiratus* : Savoir (Skaven) ajouté aux Carrières, 1d10 Augmentations à la première étude — variante:src/data/activities.json#recherche-de-savoir (bonus, livre, gain de Compétence)

#### Farforian Whiteshore (l.112-250) : livraisons, 3 aventures, récit
- `POW1 01 l.124-134` **[patron·neuf]** Farforian, ambassadeur haut elfe (Or 5) : M6 CC55 CT48 F23 E42 I75 Ag62 Dex41 Int60 FM45 Soc51 B14 — scenario (sonde `Whiteshore|Farforian|Blancrivage` : rien)
- `POW1 01 l.154-165` **[PNJ·neuf]** Capitaine Ophelion : M5 CC59 CT60 F34 E53 I65 Ag44 Dex49 Int46 FM63 Soc46 B19 ; Armure 3, Bouclier 2, Lance +7, Arc elfique +8 — scenario (sonde `Ophelion` : rien)
- `POW1 01 l.167-183` **[créature·neuf]** Garde maritime de Lothern : M5 CC45 CT45 F30 E35 I50 Ag45 Dex45 Int40 FM50 Soc35 B14 ; Armure 3, Bouclier 2, Lance +7, Arc elfique +7 ; 120 hommes, 3 sergents — donnee-vo (sonde `Garde maritime|Lothern` : seuls des ports ; carrière décrite au High Elf Player's Guide 26, VO, hors lot)
- `POW1 01 l.186-188` **[règle·neuf]** Coursier haut elfe payé le quadruple (15/– semaine, 1/10 jour), moitié pour les autres — scenario
- `POW1 01 l.233-239` **[activité·neuf]** « Only the Best » : Passer commande jusqu'à Exotique sans fournisseur connu, −20 % ; 1d10 = 6 : objet source mineure de Corruption — variante:src/data/activities.json#passer-commande-5e (disponibilité, remise, risque ; entrée 4e absente)

#### Nayadaryn Frostweald (l.251-355) : 4 accroches et 1 aventure, récit ; pas d'Activité (RM non plus)
- `POW1 01 l.264-275` **[patron·neuf]** Nayadaryn « Bonemonger », receleur elfe sylvain (Argent 4) : M5 CC45 CT36 F53 E34 I79 Ag68 Dex71 Int64 FM56 Soc51 B19 ; Animosité (Humains), Arme +9 — scenario (sonde `Frostweald|Bonemonger|Nayadaryn` : rien)
- `POW1 01 l.315-317` **[qualité·neuf]** Spiderborn : arme dotée du trait Toile (40 à 80), magique — donnee-vo (sonde `Spiderborn|Née de l'araignée` : rien ; trait support `traits.json#toile`)
- `POW1 01 l.318, 323` **[qualité·neuf]** Warded : armure donnant le trait Protection (7+ à 9+) — donnee-vo (même sonde ; trait support `traits.json#protection`)
- `POW1 01 l.334-355` **[objet·neuf]** Anneau de laiton de Khaine, carte du Sky-Titan, tablette sans nom : aucune valeur — scenario

#### Guttra Morbinssniz (l.356-435) : 4 accroches et 1 aventure, récit ; pas d'Activité (RM non plus)
- `POW1 01 l.366-380` **[patron·neuf]** Guttra, championne judiciaire (Or 3 ; naine ici, « Human » dans RM 02) : M4 CC82 CT68 F44 E56 I56 Ag61 Dex61 Int32 FM67 Soc52 B20 ; Armure 1, Pistolet +8, Main-gauche +6, Rapière +8 — scenario (sonde `Morbinssniz|Guttra|Rode Rogue` : rien)

### POW2 : Patrons of the Old World II (`01`)

#### Wilhelm von Vaulk (l.28-110) : 5 accroches et 1 aventure, récit
- `POW2 01 l.31-40` **[patron·neuf]** Pr Wilhelm von Vaulk (Or 1) : M3 (en fauteuil) CC57 CT29 F39 E59 I80 Ag51 Dex52 Int84 FM79 Soc63 B20 ; Haine (officiers), Null, Lanceur de Sorts (Ulgu) — scenario (sonde `Vaulk` : rien)
- `POW2 01 l.62-64` **[trait·neuf]** Null : ne lance aucun sort, ne peut en être la cible ; sorts à 30 ft : NI doublé ou porté à 4, le pire des deux — donnee-vo (sonde `Nul|Néant` sur `traits.json` : rien ; `docs/raw/4e` « anti-magie » : rien de tel)
- `POW2 01 l.102-110` **[activité·neuf]** « Null Hypothesis » : Consulter un expert ; puis Résistance Facile (+40), un cran plus dur à chaque fois ; échec : 1er sort visant le héros rate, sorts à 30 ft +1 DR requis pendant l'aventure ; 3 échecs : trait Null définitif — variante:src/data/activities.json#consulter-un-expert (risque ajouté)

#### Angela Hedamme (l.111-199) : 4 accroches et 1 aventure, récit
- `POW2 01 l.120-132` **[patron·neuf]** Angela Hedamme, Sorcière de village (Bronze 5) : M4 CC27 CT29 F32 E46 I77 Ag52 Dex73 Int83 FM85 Soc76 B21 ; Lanceur de Sorts (19 sorts mineurs et des arcanes), Bâton +7 — scenario (sonde `Hedamme` : rien)
- `POW2 01 l.189-198` **[activité·neuf]** « Hedge School » : Entraînement (Savoirs Anatomie, Folklore, Généalogie, Herbes, Local, Magie, Médecine, Noblesse), puis Apprentissage particulier (Magie des Arcanes (Magie naturelle), Magie mineure, Langue (Magick)) contre faveur ; d100 ≤ points de Destin restants : Test de Calme Intermédiaire (+0), échec : plus jamais d'entraînement ; 1 point de Destin gagné — variante:src/data/activities.json#entrainement (et `#learn` : maître, coût, gain de Destin)

#### Bryannah Rosendorn (l.200-279) : 4 accroches et 1 aventure, récit
- `POW2 01 l.205-226` **[patron·neuf]** Rosendorn « der Briekäse » (Argent 2) : M4 CC52 CT35 F35 E50 I82 Ag69 Dex67 Int62 FM48 Soc76 B17 ; Effrayé (Chaos), Animosité (aristocrates), Lanceur de Sorts (Azyr), Protection 9+, Bâton +7 — scenario (sonde `Rosendorn|Briek` : rien)
- `POW2 01 l.269-279` **[activité·neuf]** « No Use for Visionaries » : Semer la dissension avec elle, Ragot et Charme un cran plus faciles ; son Test de Divertissement (Prophétie) Difficile (−20) : objet donnant +5 DR à un Test ; maladresse : −10 au Calme pendant l'aventure — variante:src/data/activities.json#semer-dissension-reperage (difficulté, issue)

#### Diel Ulricsson (l.280-385) : 4 accroches et 1 aventure, récit
- `POW2 01 l.300-314` **[patron·neuf]** Diel Ulricsson (Argent 4) : M4 CC60 CT31 F45 E72 I79 Ag48 Dex36 Int61 FM84 Soc81 B26 ; Armure 5, Haine (Hommes-bêtes), Mutation (Esprit solitaire), Fléau-encensoir +9, Marteau +8 — scenario (sonde `Ulricsson` : rien)
- `POW2 01 l.325-332` **[arme·neuf]** Fléau-encensoir (2 mains) : 3 CO, Enc 2, Exotique, Longue, +BF+5 ; Perturbante, Percutante, Épuisante, À enroulement ; +DR États En flammes. RM 02 l.727-730 : 5 CO et *Dangereuse* en plus — donnee-vo (sonde `encensoir` : seul `trappings.json` « Encensoir de la peste », skaven, autre arme)
- `POW2 01 l.346-359` **[créature·neuf]** Momie des tourbières : M4 CC35 (25 dans RM) F25 E50 I5 Ag10 Dex15 B14 ; Souffle 1 (poison), Fabriqué, Corruption (mineure), Vision dans le noir, Peur 3, Infecté, Infestation, Insensible à la douleur, Arpenteur des marais, Territorial, Mort-vivant, Instable, Arme +6 ; Corps à corps 55 (p. 34 de RM) — donnee-vo (sonde : `creatures.json#momies` est la momie générique, autre profil)
- `POW2 01 l.368-374` **[activité·neuf]** « Bear Witness » : Recherche de savoir ouverte à toute classe, Théologie ou Sigmar ; illettré : Intelligence Complexe (−10) ; 1d10 1-3 : savoir jugé blasphématoire ; d100 ≤ points de Destin : tout marteau tenu est magique tant que les préceptes sont suivis — variante:src/data/activities.json#recherche-de-savoir (accès, risque, bénédiction)
- `POW2 01 l.316-324` **[lieu·neuf]** The Wyrm and the Bucket (taverne sous un squelette de dragon) ; The Fifth Angle (`l.65-71`) ; aucune valeur — scenario

### TAV : Taverns of the Old World

#### 01-03 Sommaire, crédits, mode d'emploi : récit
- `TAV 03 l.16-27` **[règle·neuf]** Procédure de génération : rang (Bronze, Argent, Or), nom, description, particularité facultative, statistiques vitales, capacité, jeux, spectacle — systeme-manquant (sonde `docs/raw/4e` « tableau des auberges|tavernes|clients » : rien ; `tables.json` : aucune ; `Batiments du Reikland 07` : 2 exemples sans générateur)

#### 04-07 Rang, noms, description
- `TAV 04 l.25-32` **[table·neuf]** Rang aléatoire 2d10, urbain ou rural (Bronze 2-12 dans les deux) — donnee-vo (même sonde)
- `TAV 04 l.12-49, 05 l.54-86` **[table·neuf]** 12 styles de noms, exemples à l'appui — donnee-vo
- `TAV 06 l.8-45` **[table·neuf]** 100 noms de taverne (d100) — donnee-vo (sonde `générateur de taverne` : rien)
- `TAV 07 l.8-21` **[table·neuf]** Description rapide : 1d10, +5 Argent, +10 Or ; 10 ambiances (p. 7) — donnee-vo

#### 08-09 Particularités
- `TAV 08 l.10-37` **[table·neuf]** Particularités : 2d10, +5 Argent, +10 Or ; prix +25 %, moitié prix, rang de chère ±1, 2d10 pintes restantes, piège à aiguille (Escamotage +0, Résistance −20), tournois (+2d10 clients, mises doublées, Alvatafl 3 CO) — donnee-vo
- `TAV 09 l.6-34` **[table·neuf]** Particularités exotiques : 2d10 ; sorcière (Focalisation et Langue 35+4d10, 4 sorts mineurs, 4 de Sorcellerie), hantise 3 % (1d10 Rounds), malédiction (Calme +0, Chance perdue), araignée, rats, snotlings, malepierre, vampire (1d10 B, 50 %) — donnee-vo
- `TAV 09 l.6-34` **[règle·republie]** Moisissure bleue (5 m, 1d10 Rounds, Résistance +20, Empoisonné) et jaune (Aveuglé, 1 B par Round) — present:Source/Warhammer v4 - 4.0 Le Rat Cornu/019 (l.140-150 ; Discrétion différente dans TAV ; absentes de `src/data`)

#### 10-11 Statistiques vitales
- `TAV 10 l.13-39, 11 l.6-17` **[table·neuf]** d10 par rang (Bronze, Argent, Or) : personnel, boissons, chère, couchage (capacités chiffrées) — donnee-vo (même sonde)
- `TAV 11 l.19-30` **[règle·neuf]** Composition des personnels : sans personnel qualifié, réduit, adéquat, de qualité, excellent ; relais : palefreniers — donnee-vo

#### 12-15 Personnel (profils M CC CT F E I Ag Dex Int FM Soc B)
- `TAV 12 l.7-19` **[PNJ·neuf]** Aubergiste médiocre (Argent 1) : 4 30 30 30 30 30 35 30 35 30 40 12 ; Dague +5 — donnee-vo (sonde `creatures.json` « tavernier|aubergiste » : rien)
- `TAV 12 l.21-33` **[PNJ·neuf]** Aubergiste (Argent 1) : 4 30 30 35 35 30 35 35 35 30 40 12 ; Dague +5 — donnee-vo
- `TAV 12 l.35-47` **[PNJ·neuf]** Aubergiste de qualité (Argent 5) : 4 30 30 40 40 40 40 40 40 30 50 15 ; Coup-de-poing +6, Dague +6 — donnee-vo (p. 14)
- `TAV 12 l.49-61` **[PNJ·neuf]** Aubergiste excellent (Or 1) : 4 30 30 45 45 45 45 45 45 45 55 16 — donnee-vo
- `TAV 13 l.7-19` **[PNJ·neuf]** Domestique (Bronze 1) : 4 30 30 35 35 30 35 30 30 30 35 12 — donnee-vo (sonde « serviteur|serveur » : rien)
- `TAV 13 l.21-33` **[PNJ·neuf]** Serviteur (Bronze 3) : 4 30 30 40 40 35 40 30 30 30 35 15 ; Dague +6 — donnee-vo
- `TAV 14 l.7-19` **[PNJ·neuf]** Cuisinier (Bronze 2) : 4 30 30 35 35 30 30 35 30 30 30 12 ; Métier (Cuisinier) 40 — donnee-vo
- `TAV 14 l.21-33` **[PNJ·neuf]** Cuisinier de qualité (Argent 1) : 4 30 30 40 40 30 30 45 30 30 40 15 ; Métier 55 — donnee-vo
- `TAV 14 l.35-47` **[PNJ·neuf]** Cuisinier excellent (Argent 3) : 4 30 30 45 45 30 30 50 30 45 45 16 ; Métier 65 — donnee-vo
- `TAV 15 l.7-19` **[PNJ·neuf]** Videur (Argent 1) : 4 40 30 30 35 30 35 30 30 30 35 12 ; Armure 1, Épée +7 — donnee-vo (sonde « videur|portier » : rien)
- `TAV 15 l.21-33` **[PNJ·neuf]** Videur de qualité (Argent 2) : 4 50 30 40 40 35 40 30 30 30 35 15 ; Épée +8 — donnee-vo
- `TAV 15 l.35-47` **[PNJ·neuf]** Videur excellent (Argent 4) : 4 55 30 45 45 45 45 30 30 30 35 15 ; Désarmement, Menaçant — donnee-vo

#### 16 Boissons
- `TAV 16 l.8-15` **[objet·republie]** Ale : 3 s la pinte, Résistance à l'alcool Accessible (+20) — variante:src/data/trappings.json#biere-pinte (même prix ; difficulté maison Intermédiaire)
- `TAV 16 l.17-21` **[objet·republie]** Bière naine : 9 s la pinte, trois Tests Accessibles (+20) — variante:src/data/trappings.json#biere-de-bugman-xxxxxx-pinte (LDB : compte pour 4 chopes, immunité à la Peur)
- `TAV 16 l.34-37` **[objet·neuf]** Petite bière : 2 s la pinte, Test Facile (+40) — donnee-vo (seul `#tonneau-de-petite-biere`, 11/–)
- `TAV 16 l.49-55` **[objet·neuf]** Bière forte : 5 s la pinte, Intermédiaire (+0) — donnee-vo
- `TAV 16 l.11-15` **[objet·neuf]** Alcool grossier : 2 s le verre, 1/– la bouteille (8), Accessible (+20) — donnee-vo
- `TAV 16 l.29-33` **[objet·republie]** Alcool courant : 4 s le verre, 2/– la bouteille — variante:src/data/trappings.json#vin-spiritueux-verre (même prix ; TAV Accessible, maison Difficile) et `#spiritueux-pinte` (2/–)
- `TAV 16 l.22-28` **[objet·neuf]** Alcool fin : 8 s le verre, 4/– la bouteille — donnee-vo
- `TAV 16 l.56-59` **[objet·republie]** Vin : 4 s le verre, 1/4 la bouteille (5) — variante:src/data/trappings.json#vin-bouteille (LDB 10 s)
- `TAV 16 l.39-43` **[objet·neuf]** Vin fin : 8 s le verre, 2/8 la bouteille — donnee-vo
- `TAV 16 l.44-48` **[objet·neuf]** Vin de légende : dès 4/– le verre, 18/– la bouteille — donnee-vo

#### 17 Chère
- `TAV 17 l.11-15` **[objet·neuf]** En-cas : 2 s ; seul aliment pendant plus de Bonus d'Endurance jours : Tests de famine — donnee-vo (sonde « en-cas » : rien)
- `TAV 17 l.24-28` **[objet·neuf]** Ragoût : 4 s, suffit contre la famine — donnee-vo (sonde « ragoût » : rien)
- `TAV 17 l.29-33` **[objet·neuf]** Repas simple : 10 s — donnee-vo
- `TAV 17 l.34-40` **[objet·republie]** Repas : 1/– — present:src/data/trappings.json#repas-auberge
- `TAV 17 l.16-23, 48-49` **[règle·neuf]** Carte, carte fine (prix × 2), carte fastueuse (× 3) — variante:src/data/trappings.json#repas-auberge (LDB 66 : grande qualité = double ; le × 3 est neuf)
- `TAV 17 l.41-47` **[règle·republie]** Piètre qualité : moitié prix, 1d10 = 1 : Courante galopante — present:Source/Warhammer v4 - Livre de base version corrigee/66 (LDB : 10 % ; TAV ajoute un Test Facile (+40) pour la détecter)

#### 18-19 Couchage et mobilier
- `TAV 18 l.17-21, 28-32` **[objet·republie]** Dortoir 10 s par personne ; chambre 10/– — present:src/data/trappings.json#chambre-commune-nuit, `#chambre-privee-nuit`
- `TAV 18 l.33-37` **[objet·republie]** Grande chambre : 14/– — variante:src/data/trappings.json#chambre-privee-nuit (LDB 66 l.28 : grande chambre = double, 20/–)
- `TAV 18 l.38-42` **[objet·neuf]** Chambre fine : 1 CO — donnee-vo
- `TAV 18 l.43-45` **[règle·neuf]** Couchage de piètre qualité : moitié prix ; 1d10 = 1 : Démangeaisons — donnee-vo (LDB 66 ne couvre le risque que pour la nourriture et la boisson)
- `TAV 18 l.11-27, 46-48` **[règle·neuf]** Tabourets, bancs, tables (4 à 6), alcôve : Escamotage et Perception −1 DR contre ses occupants — donnee-vo

#### 19-20 Capacité, jeux, spectacle
- `TAV 20 l.34-72` **[table·neuf]** d10 par rang : capacité (tabourets, bancs, tables, alcôves), jeu disponible, spectacle — donnee-vo
- `TAV 20 l.26-33` **[règle·neuf]** Ragot en taverne : information à livrer sur réussite, baratin ou complot sur échec — donnee-vo (LDB 09 décrit Ragot sans ce cadre : SUPPOSÉ)

#### 21-23 Clientèle
- `TAV 21 l.10-31` **[table·neuf]** Clients : 2d10, +5 Argent, +10 Or ; environ 28 groupes avec difficulté de Ragot (+40 à −30), joueurs (Pari 25+3d10 à 30+4d10, tricheur 20 %) — donnee-vo (sonde `tables.json` : aucune)
- `TAV 22 l.6-19` **[table·neuf]** Clients criminels : d10, +5, +10 ; receleur (bijoux 10 CO pour 4), braconnier (6 s), coupe-bourse 25+4d10, duelliste, prêtre-voleur, escroc — donnee-vo
- `TAV 23 l.6-21` **[table·neuf]** Clients exotiques : d10, +5, +10 ; 15 entrées sur 20 résultats (p. 23), dont médecin (Guérison 30+3d10), prêtre de Sigmar (Prière 35+4d10), sorcier patenté (35+4d10) — donnee-vo

#### 24-25 Jeux et spectacles
- `TAV 24 l.8-14` **[règle·neuf]** Mises par rang : 3 s, 2/–, 1 CO ; maison sans jeux : Perception du personnel tous les 10 Rounds — donnee-vo (mises non sondées dans `tavernGames.json`)
- `TAV 24` **[jeu·republie]** Al-zahr (cible 7 à 15, ou 20) — present:src/data/tavernGames.json#al-zahr
- `TAV 24` **[jeu·republie]** Alvatafl (10 DR) — present:src/data/tavernGames.json#alvatafl
- `TAV 24` **[jeu·republie]** Bras de fer (10 DR) — present:src/data/tavernGames.json#bras-de-fer
- `TAV 24` **[jeu·republie]** Bête chez les tailleurs (3 Tests de CT +20) — present:src/data/tavernGames.json#bete-tailleurs
- `TAV 24` **[jeu·republie]** Boules (3 Tests +0) — present:src/data/tavernGames.json#boules
- `TAV 24` **[jeu·republie]** Cerevis (Pari et Initiative, +20) — present:src/data/tavernGames.json#cerevis
- `TAV 24` **[jeu·republie]** Fléchettes (501) — present:src/data/tavernGames.json#flechettes
- `TAV 24` **[jeu·republie]** Dominos (Pari opposé +20) — present:src/data/tavernGames.json#dominos
- `TAV 24` **[jeu·republie]** Moulins (9 DR, +40) — present:src/data/tavernGames.json#moulins
- `TAV 24` **[jeu·republie]** Impératrice Écarlate (Pari +20) — variante:Source/Warhammer v4 - Nuits agitees & dures journees (version abrégée ; absente de `tavernGames.json`)
- `TAV 24` **[jeu·republie]** Pierres (10 DR, +20) — present:src/data/tavernGames.json#pierres
- `TAV 25 l.8-28` **[règle·neuf]** 7 spectacles (conte, musique, combats d'animaux, saynètes, mimes, grand numéro) sans valeur — donnee-vo

#### 26-27 Exemples
- `TAV 26 l.8-30` **[lieu·neuf]** The Crossed Pikes (Bögenhafen) : 8 tabourets, 4 tables, salons à 10 CO la soirée — scenario (Ennemi dans l'ombre ; sonde `Piques croisées` : rien)
- `TAV 27 l.8-29` **[lieu·neuf]** The Coach and Horses : dortoir 20 lits (15 s, ou 10 s au sol), 8 chambres, bière 2 s, vin 2/– à 6/–, soupe 3 s, ragoût 6 s, rôti 1/– — scenario (Fondleburger présent dans `projets/jeu-de-role/campagnes/diligence`)

### SOS : Shrines of Sigmar (`01`)

#### Introduction (l.1-14)
- `SOS 01 l.10-13` **[règle·neuf]** Prière au sanctuaire : % de chance d'intervention, un jet par personnage, dispensé si dévot — scenario (candidat système ; sonde `sanctuaire|autel` + `%|d100|offrande` sur les livres VF : seul un cas local, `LRC 082`)

#### Steinplatz (l.15-59) : 3 accroches, récit
- `SOS 01 l.38-44` **[objet·neuf]** Balles anti-magie : pas de +1 Dégâts, ignorent l'armure magique, −8 DR à l'incantation jusqu'à extraction (Guérison étendue +0, 8 DR, 30 min par Test, Chirurgie) — donnee-vo (sonde « balle enchantée|anti-magie » : rien)
- `SOS 01 l.45-58` **[table·neuf]** 2 % (5 % sur Prière +20) ; d100 : sorts bénéfiques sans effet 24 h, deux Bénédictions, Haine du Chaos 3 jours, +30 Commandement 5 jours, renvoi d'un sort — scenario
- `SOS 01 l.15-30` **[lieu·neuf]** Main de Helmgart, ordre clandestin anti-magie — scenario (sonde `Helmgart` main : rien)

#### Uathach (l.60-139) : 2 accroches, récit
- `SOS 01 l.91-96` **[créature·neuf]** Storm Rider : M4 CC45 CT25 F30 E30 I20 Ag20 Dex25 B12 ; Armure 2, Fabriqué, Vision dans le noir, Peur 2, Insensible à la douleur, Mort-vivant, Instable, Arme +7 — scenario (lié à la malédiction d'Uathach)
- `SOS 01 l.98-103` **[créature·neuf]** Cheval squelette : M7 CC20 F45 E35 I10 Ag25 B20 ; Bestial, Vision dans le noir, Peur 2, Insensible, Mort-vivant, Instable, Taille (Grande), Foulée, Arme +7 — donnee-vo (sonde : seul `creatures.json#destrier-squelettique`, profil d'élite différent)
- `SOS 01 l.105-106` **[règle·neuf]** Charge de char : après Avantage de charge, attaque suivante +1d10 Dégâts — scenario
- `SOS 01 l.107-117` **[PNJ·neuf]** Uathach : M4 CC65 CT25 F40 E40 I30 Ag20 Dex25 B16 ; Armure 2, Champion, Haine (Nains), Peur 2, Arme +9 — scenario (sonde `Uathach` : rien)
- `SOS 01 l.118-128` **[table·neuf]** 10 % (40 % par orage), +15 au d100 pour un prêtre de Sigmar : malus I, FM, Soc −5, cauchemars, Corruption et Morale douteuse, −25 Soc, attaque de 3 cavaliers — scenario

#### Hammer's Stand (l.140-223) : 2 accroches, récit
- `SOS 01 l.167-178` **[PNJ·neuf]** Halenna Grahl (Bronze 3) : M4 CC42 CT46 F39 E41 I38 Ag41 Dex40 Int32 FM32 Soc48 B18 ; Armure 1, Tromblon +8, Marteau +7 — scenario
- `SOS 01 l.180-193` **[créature·neuf]** Bandit de la bande du Masque (×6) : M4 CC33 CT36 F34 E36 I30 Ag32 Dex35 Int28 FM31 Soc34 B12 ; Armure 1, Pistolet +8, Épée +7 — scenario
- `SOS 01 l.197-218` **[table·neuf]** 2 % (5 % sur Prière +0) : Exténué 1d10 h, +15 Soc 24 h, jamais surpris et +20 I, +2 BF, révélation (bornes d100 brouillées) — scenario

#### Lowengen (l.224-280) : 2 accroches, récit
- `SOS 01 l.243-251` **[PNJ·neuf]** Crataegra, dryade : M5 CC58 CT24 F47 E49 I53 Ag43 Dex40 Int53 FM40 Soc60 B20 ; Arboricole, Armure 2, Rusé, Vision dans le noir, Increvable, Fureur, Coriace, Territorial, Endurant, Griffes +10 — variante:src/data/creatures.json#dryades (PNJ nommé ; CC, F, E, FM, traits différents)
- `SOS 01 l.265-275` **[table·neuf]** 1 % (5 % sur Prière +20) : −10 Int, FM, Soc, +5 aux Tests de psychologie, −10 aux Tests, +20 FM et Immunité (poison) définitive, trait Arboricole — scenario

#### Sumpftor (l.281-338) : 2 accroches, récit
- `SOS 01 l.303-319` **[table·neuf]** 10 % +2 % par point de Corruption : 1 à 3 Corruption, Colère impie, Bubons, Esprit suspicieux, Atroces désirs — scenario
- `SOS 01 l.281-302` **[lieu·neuf]** Sanctuaire de « Sigmar Élu Éternel », incantation en Langue noire — scenario (sonde `Sumpftor|Élu Éternel` : rien)

### BAB : Blood and Bramble (`01`)

#### Cadre (l.62-108) : récit (chasseur de sorcières)
- `BAB 01 l.102-108` **[règle·republie]** Composants obligatoires de la Magie naturelle : DR+1 par cueillette (Savoir (Herboristerie)) ou 5 sous ; BAB écrit « 1 + SL » — present:Source/Warhammer v4 - Livre de base version corrigee/48 (l.792-800)

#### Magie naturelle (l.109-248, rappel l.662-767) : NI 0 partout
- `BAB 01 l.110-118` **[sort·neuf]** Badwill : portée soi, ZdE (Bonus de Soc) yards, BFM Rounds ; −10 aux Tests de Sociabilité, Préjugé devient Haine — donnee-vo (miroir de `spells.json#bonne-volonte`)
- `BAB 01 l.119-135` **[sort·neuf]** Bonesetter : contact, 1, instantané ; guérison d'une fracture raccourcie de 1d10 jours, +1d10 par DR — donnee-vo (sonde 24 sorts : aucun nom FR ni EN dans `spells.json`)
- `BAB 01 l.109-146` **[sort·neuf]** Cleanslate : contact, 1, instantané ; eau courante ou de source, Dissipation réussie d'office — donnee-vo
- `BAB 01 l.136-146` **[sort·neuf]** Fertilise : contact, 1, instantané ; récolte au moins moyenne, payée 1/20 — donnee-vo
- `BAB 01 l.147-159` **[sort·neuf]** Fetterfetch : contact, 1, BFM heures ; Navigation étendue Complexe (−10), 5 à 15 DR, 1 h par Test ; fantôme près de son entrave : Régénération — donnee-vo
- `BAB 01 l.160-172` **[sort·neuf]** Geistbane : contact, 1, BFM heures ; esprits : FM Difficile (−20) pour entrer ; arme magique contre esprits, sinon Dévastatrice — donnee-vo
- `BAB 01 l.173-183` **[sort·neuf]** Kindle : contact, 1, BFM heures ; feu inextinguible, +20 Résistance au froid, nourriture assainie — donnee-vo
- `BAB 01 l.184-197` **[sort·neuf]** Onerion : contact, 1, BFM minutes ; rêve choisi, +1 boisson par DR ; Exténué possible — donnee-vo
- `BAB 01 l.198-208` **[sort·neuf]** Stout Spirit : contact, 1, BFM heures ; 10 gorgées ; premier Test de Peur réussi d'office — donnee-vo
- `BAB 01 l.209-219` **[sort·neuf]** Trankraft : contact, 1, BFM heures ; Exténué d'effort ou d'exposition ignorés, reviennent ensuite — donnee-vo
- `BAB 01 l.220-234` **[sort·neuf]** Woecharm : contact, 1 bijou, BFM jours ; −10 Pari, −10 contre la magie nocive, +20 à la gravité des Critiques — donnee-vo
- `BAB 01 l.235-248` **[sort·neuf]** Godspakt : soi (rappel l.761 : contact, 1), instantané ; un esprit accomplit une tâche contre un don — donnee-vo

#### Esprits des pactes (l.249-278)
- `BAB 01 l.252-260` **[créature·neuf]** Morock the Bonetaker : esprit ; fractures, interrogation d'esprits ; paiement en os — donnee-vo (sonde `Morock` : rien ; sans profil)
- `BAB 01 l.261-267, 275-278` **[créature·neuf]** Brück : esprit d'eau ; dieux fluviaux, bateaux, noyade ; paiement croissant jusqu'à une vie — donnee-vo (sonde `Bruck` : homonymes de lieux seulement)
- `BAB 01 l.268-274` **[créature·neuf]** The Shrike of Unterdell : filature, Critique sur dormeur ; paiement en sang — donnee-vo

#### Sorcellerie (l.279-455, rappel l.558-661)
- `BAB 01 l.280-296` **[sort·neuf]** Banishment of Böl : NI 8, contact, 1, BFM minutes ; détourne un Démoniaque ou Mort-vivant (Calme opposé si FM ≥) — donnee-vo
- `BAB 01 l.297-305` **[sort·neuf]** Bonesnapper : NI 6, BFM yards, 1, BFM Rounds ; pierre lancée : Résistance Complexe (−10) sinon fracture (mineure) — donnee-vo
- `BAB 01 l.306-315` **[sort·neuf]** Congeal : NI 4, contact, 1, BFM minutes ; retire 1+DR Hémorragique, chacun convertible en Exténué ; Résistance +0 sinon Inconscient — donnee-vo
- `BAB 01 l.316-322` **[sort·neuf]** Fatethief : NI 9, BFM yards, 1, BFM jours ; Résistance Difficile (−20) : −1 Chance, échec : plus aucun gain — donnee-vo (≠ `spells.json#vol-du-destin`, sort de la Bête)
- `BAB 01 l.323-329, 338-343` **[sort·neuf]** Lodestone : NI 6, contact, spécial, BFM jours ; aiguille vers le porteur du sang (moins d'un jour) — donnee-vo
- `BAB 01 l.330-346` **[sort·neuf]** Curse of the Treacherous Tongue : NI 6, FM yards, 1, instantané ; Calme Difficile (−20) sinon le lanceur dicte une phrase — donnee-vo (≠ « Langue de vipère »)
- `BAB 01 l.347-357` **[sort·neuf]** Mirrored Abyss : NI 16, contact, 1, BFM Rounds ; miroir-prison, Résistance +0 par jour ou disparition ; Calme +0 pour apparaître — donnee-vo
- `BAB 01 l.358-367` **[sort·neuf]** Outcast's Curse : NI 6, BFM yards, 1, BFM jours ; FM +0 sinon −20 aux Tests de Sociabilité — donnee-vo
- `BAB 01 l.368-394` **[sort·neuf]** Pactbind : NI 5, soi, jusqu'à la mort ou l'accomplissement ; parjure : Hémorragique à chaque perte, Exténué doublé, +40 à la gravité des Critiques — donnee-vo
- `BAB 01 l.395-407` **[sort·neuf]** Painjar : NI 7, BFM yards, 1, BFM Rounds ; Calme Difficile (−20) sinon Critique illusoire — donnee-vo
- `BAB 01 l.408-420` **[sort·neuf]** Wayward Path : NI 13, soi, 1, BFM heures ; chemin impraticable pour autrui — donnee-vo
- `BAB 01 l.421-433` **[sort·neuf]** Nameless Summons : NI 10, BFM yards, spécial ; Calme +0, 1d10 + DR — donnee-vo
- `BAB 01 l.434-455` **[table·neuf]** Invocation sans nom : −5 et moins à +10 et plus, entité, attitude, offrande — donnee-vo (créatures citées à `LDB` p.256, 329-330)

#### Fair and Foul (l.456-557) : 7 accroches, récit
- `BAB 01 l.461-477` **[PNJ·neuf]** Old Mar (Bronze 3) : M4 CC31 CT28 F25 E52 I41 Ag31 Dex25 Int56 FM61 Soc42 B18 ; Dague +6 ; Magie naturelle et mineure — scenario (sonde `Old Mar|Faltenm` : rien)
- `BAB 01 l.497-512` **[PNJ·neuf]** Toll Jagerfund, répurgateur (Argent 3) : M4 CC56 CT41 F51 E38 I39 Ag43 Dex40 Int38 FM39 Soc25 B14 ; Épée +9, Arbalète de poing +7 (10) — scenario
- `BAB 01 l.520-538` **[PNJ·neuf]** Marius Childers, sorcier dissident (Argent 3) : M4 CC41 CT29 F36 E41 I28 Ag33 Dex35 Int47 FM39 Soc38 B14 ; Épée +7 ; Sorcellerie — scenario
- `BAB 01 l.551-557` **[objet·neuf]** Toison de la brebis noire : le porteur passe pour un Gor à tête de mouton, hommes-bêtes compris — scenario

---

### Comptes par classement
| Livre | present | variante | systeme-manquant | donnee-vo | scenario | total |
|---|---|---|---|---|---|---|
| HOW | 4 | 7 | 1 | 0 | 8 | 20 |
| POW1 | 1 | 2 | 0 | 4 | 7 | 14 |
| POW2 | 0 | 4 | 0 | 3 | 5 | 12 |
| TAV | 14 | 7 | 1 | 39 | 2 | 63 |
| SOS | 0 | 1 | 0 | 2 | 13 | 16 |
| BAB | 1 | 0 | 0 | 28 | 4 | 33 |
| **Total** | 20 | 21 | 2 | 76 | 39 | 158 |

### Incohérences imprimées par les livres
- HOW : Bribery et Charm de Valette sans valeur (p. 11) ; Réputation avec Henrietta « Easy (+10) » (p. 17).
- TAV : la table des particularités porte une entrée « 20–21 » puis une entrée « 21 » (p. 9).
- POW2 et RM : trait « Swap-strider » de la Momie (POW2 p. 18, RM p. 34).
- BAB : les cartes de sorts donnent Badwill « Range : AoE, Target : 1 » (p. 26) et Godspakt « Touch, 1 » (p. 28), contre « You » et la zone d'effet dans le corps (p. 6 et 10).

### Non vérifié
- Équivalences de noms FR/EN de traits, talents et compétences des profils : sondées seulement pour les cas cités ; « Infestation » et « Swamp-strider » sans libellé FR trouvé (SUPPOSÉ « Parasité » et talent Arpenteur).
- Sorts de BAB : absence VÉRIFIÉE par nom FR probable et EN ; l'équivalence d'effet avec chacun des sorts d'ADE3 n'a pas été comparée.
- Comparaison RM contre livres isolés : faite par phrases (script), pas relue ligne à ligne.
- Jeux de taverne : classés d'après l'id et les seuils principaux de `tavernGames.json`, pas règle par règle.
- Profils de personnel de TAV : aucune sonde par valeurs dans `creatures.json`, seulement par nom.

### Lignes lues
HOW 425 · POW1 438 · POW2 385 · TAV 1357 · SOS 341 · BAB 770 (tous les fichiers, jusqu'au bout ; les doublons de TAV inclus).

## Inventaire VO — outils du MJ (MyEdO/game#7469)

GMS, GMB, GMI, CVT, AAR, OSR, RM. VÉRIFIÉ = établi par une sonde ; SUPPOSÉ = le reste.

### Synthèse

| Livre | Apport neuf | Disposition proposée |
|---|---|---|
| GMS | listes de noms anglaises, table Trait/Motivation/Ambition/Manie (d100) ; le reste réimprime le LDB | registre (données), 2 écarts de valeurs relus au PDF |
| GMI | même contenu que GMS (diff de mots) | rien à prendre (doublon de GMS) |
| GMB | 30 Motivations, 100 Destinées, 3 tables de tirage (accroches, liens, taverne), règles optionnelles, 3 PNJ | registre |
| CVT | conversion 1re/2e → 4e | rien à prendre |
| AAR | 51 amorces d'aventure sans valeur de jeu ; jumelle VF « Aventures dans le Reikland » citée, absente du dépôt | scénario seul |
| OSR | 5 aventures, profils de PNJ | scénario seul |
| RM | rien en propre hors la page de titre et le sommaire ; porte la table de profil des Corbeaux perdue dans l'extraction d'OSR | rien à prendre |

Systèmes manquants :
- Statut d'un lieu (psychologie infligée selon le Statut du visiteur) — GMB 08 l.189-207 — les quartiers et tavernes réagissent au rang du héros.
- Statut transitoire — GMB 08 l.184-187 — le Statut monte par le train de vie tenu, au lieu de sauter au changement de Carrière.
- Mort héroïque (+20 aux Tests de Psychologie en souvenir) — GMB 07 l.15-18 — le sacrifice d'un héros laisse un effet aux survivants.
- Motivations ruineuses (+1 Détermination contre 1 point de Corruption) — GMB 08 l.153-156 — tentation choisie par le joueur.
- « Check-in » (Détermination 0/1/2 en fin de séance) et +1 au changement de Motivation — GMB 08 l.39-57 — autre voie de récupération.
- Variante d'Avantage de groupe en mêlée nombreuse (gain plafonné au Bonus d'Initiative, perte de 2) — GMB 05 l.28-35 — combat lisible ; AA porte un autre système.

### GMS et GMI (GM Screen, GM Screen Individual Pages)

`diff` des mots : GMI = GMS, plus un titre et quelques lignes mieux extraites. Les réfs valent pour les deux ; une ligne n'est pas répétée.

#### Contenu propre (absent du LDB VF)

- `GMS 01 l.5-20` / `GMI 01 l.6-9` **[table·neuf]** Prénoms nains, 43 — `variante:races.json#nain` (8 des 43 absents) — VÉRIFIÉ (script `noms2.py`)
- `GMI 01 l.9` **[table·neuf]** Prénoms reiklandais, 33 — `present:races.json#humain` (seul `Vespasian` absent) — VÉRIFIÉ
- `GMI 01 l.11-12` **[table·neuf]** Noms de clan nains, 18 — `donnee-vo` (`races.json#nain` : `lastNames` vide, suffixes seuls) — VÉRIFIÉ
- `GMI 01 l.13` **[table·neuf]** Noms de famille reiklandais, 21 — `variante:races.json#humain` (15 absents ; liste du catalogue francisée) — VÉRIFIÉ pour le compte
- `GMI 01 l.16-18` **[table·neuf]** Prénoms elfes, 33 — `donnee-vo` (31 absents de `races.json#haut-elfe`) — VÉRIFIÉ
- `GMI 01 l.19-21` **[table·neuf]** Prénoms halflings avec diminutifs, 19 — `donnee-vo` (18 absents de `races.json#halfling`) — VÉRIFIÉ
- `GMI 01 l.22-24` **[table·neuf]** Épithètes haut-elfes, 18 — `variante:races.json#haut-elfe` (`lastNames` en français, équivalence non établie) — SUPPOSÉ
- `GMI 01 l.25-27` **[table·neuf]** Noms de clan halflings, 19 — `variante:races.json#halfling` (idem) — SUPPOSÉ
- `GMI 01 l.27-29` **[table·neuf]** Épithètes des elfes sylvains, 17 — `variante:races.json#elfe-sylvain` (idem) — SUPPOSÉ
- `GMI 01 l.39-42` **[table·neuf]** Trait / Motivation / Ambition / Manie, d100 par tranches de 4 (25 rangs, 4 colonnes ; les 25 Manies sont relistées en clair au paragraphe suivant) — `donnee-vo` (`git grep` « Arrogant|quirk|bizarrerie » sur `src/data` : aucune table de ce type) — VÉRIFIÉ

#### Réimpression du LDB

- `GMI 01 l.30-38` **[table·republie]** Liste des Compétences (de base / avancées / groupées) — `present:skills.json` — SUPPOSÉ (non comparée ligne à ligne)
- `GMS 01 l.44-51` **[règle·republie]** Difficulté +60 à −30, Avantage +10 par point, Tests opposés, niveaux de réussite (±6), Destin, Résilience, Chance, Détermination, Talents, Localisations (01-09 … 90-00), Assistance +10, portées (+40/+20/−10/−30) — `present:LDB VF` (règles de base) — SUPPOSÉ
- `GMI 01 l.124-140` **[règle·republie]** Animosité, Peur, Frénésie, Haine, Préjugé, Terreur — `present:psychology.json#animosite|peur|frenesie|haine|prejuge|terreur` — SUPPOSÉ sur les valeurs
- `GMI 01 l.141-200` **[règle·republie]** Monnaie (1 CO = 20 pa = 240 s), revenus, vente à moitié prix, disponibilité (30/60/90, 15/30/45 %) — `present:LDB VF` — SUPPOSÉ
- `GMI 01 l.170-176` **[objet·republie]** Bière 3 s, repas 1 pa, ration 2 pa, chambre commune 10 s, privée 10 pa, potion 10 pa — `present:trappings.json#biere-pinte|repas-auberge|chambre-commune-nuit|chambre-privee-nuit|potion-de-guerison` — VÉRIFIÉ (ration : id non identifié)
- `GMS 01 l.67-75` **[table·republie]** PX : séance 75/100/150, aventure 100/150/200, campagne 125/200/250 — `variante:LDB 51 (VF) l.247-253` (la VF lit séance 75/100/125, campagne 150/200/250) — VÉRIFIÉ au `.md`, GMS confirmé au PDF (p. 2), VF lue au `.md`
- `GMI 01 l.200-215` **[table·republie]** Achever une Carrière (5/10/15/20), Ambitions (+50 / +500 PX), coûts d'augmentation (25/10 … 520/440), Talent 100 + 100, sortie 100/200 — `present:advancementCosts.json#adv-0-5` et suivants — VÉRIFIÉ pour la première tranche
- `GMS 01 l.76-112` **[table·republie]** Déplacement, coûts de trajet (diligence 2/1 pa par mile, barge 5/2, fiacre 3 par quartier, ferry 1 par 20 yards), liste des États — `present:LDB 51 (VF) l.178-194` (par km) ; États `present:etats.json` — VÉRIFIÉ
- `GMS 01 l.114-130` **[état·republie]** Hémorragique, Sonné, Brisé, Surpris, Exténué, Inconscient, À terre — `present:etats.json#hemorragique|sonne|brise|surpris|extenue|inconscient|a-terre` — SUPPOSÉ sur la prose
- `GMS 01 l.131-166` **[arme·republie]** 36 armes (prix, Enc, dispo, allonge/portée, dégâts, atouts) — `present:trappings.json#arme-simple|dague|bouclier-targe|rapiere|fleau|lance|pique|arc|arc-long|arbalete|tromblon|arquebuse|pistolet|bombe|fronde|javelot|…` — VÉRIFIÉ sur les valeurs, sauf :
  - Grande hache : « Hack, Impale, Tiring » — `variante:trappings.json#grande-hache` (catalogue : taille, percutante, épuisante)
  - Arc long : « Damaging, Precise » — `variante:trappings.json#arc-long` (catalogue : dévastatrice seule)
  - Pierre : prix « – », Dégâts BF — `variante:trappings.json#projectile-de-pierre` (2 s, dégâts nuls)
- `GMS 01 l.166-184` **[armure·republie]** 15 pièces — `present:trappings.json#veste-de-cuir|justaucorps-de-cuir|plastron-de-cuir|cotte-de-mailles|heaume|…` ; Brassards « Arms, Body » : `variante:trappings.json#brassards` (Bras seuls) ; « Arms, Body » est imprimé (p. 2) — VÉRIFIÉ
- `GMI 01 l.276-283` « Creature Size » **[règle·republie]** Dévastatrice puis Percutante, dégâts × crans, Peur/Terreur, +10 pour toucher un petit, −2 DR en parade — `present:LDB VF` (Taille) — SUPPOSÉ

### GMB (GM Screen Booklet)

#### 01-04 — Qu'est-ce que Warhammer ?
- `GMB 01-04` : buts, principes, 5 thèmes avec amorces (environ 20), Fin des temps — récit et conseil, aucune valeur de jeu.

#### 05-07 — Mener la partie
- `GMB 05 l.13-27` Suivi de l'Avantage (jetons, dés) — conseil de table, rien.
- `GMB 05 l.28-35` **[règle·neuf]** Avantage en grande mêlée : convertir en Nuée, ou réserve de groupe (gain par Round ≤ Bonus d'Initiative ; perte d'un membre = −2) — `variante:reglesOptionnelles.json#combat-aa-avantage-groupe` (AA 11 : réserves par camp, autre mécanique) — VÉRIFIÉ
- `GMB 06 l.5-20` Retirer l'Avantage (tir, dégâts passifs, retraite) — conseil ; « un tir réussi ne donne pas d'Avantage » contredit « blesser sans Test opposé : +1 » de GMI 01 (`Gain +1 Advantage for`) (les deux sont imprimés : GMB p. 8 ; GM Screen p. 2)
- `GMB 06 l.21-25` **[règle·neuf]** Créature sans Trait Arme : pas d'attaque normale — `variante:LDB VF / src/noyau/mains-nues-creature.hors-store.test.ts` (le jeu la fait frapper à Mains nues, +BF +0) — VÉRIFIÉ
- `GMB 06 l.26-35`, `07 l.5-14` Mort et survie à un prix (séquelles, Pactes) — conseil, renvois au LDB.
- `GMB 07 l.15-18` **[règle·neuf]** Mort héroïque : +20 aux Tests de Psychologie dans une situation semblable — `systeme-manquant` (`rg` « mort héroïque » sur `docs/raw`, `git grep` sur `src/data` : rien) — VÉRIFIÉ
- `GMB 07 l.20-30` Introduire un nouveau personnage, morts prophétiques ou sans issue — conseil.

#### 08 — Entre les aventures, Motivations, Statut
- `GMB 08 l.5-25` Destinée à 0 point de Destin, interpréter une Destinée — conseil ; `present:talents.json#destinee`
- `GMB 08 l.26-30` « Une journée dans la vie » — conseil.
- `GMB 08 l.39-43` **[règle·neuf]** Check-in de fin de séance : Motivation exprimée pas du tout / un peu / beaucoup → 0 / 1 / 2 Détermination — `systeme-manquant` (`docs/raw/4e/destin.md` l.235-249 : récupération au fil du jeu seulement) — VÉRIFIÉ
- `GMB 08 l.51-57` **[règle·neuf]** Changer de Motivation joué à la table : +1 Détermination — `systeme-manquant` (même sonde) — VÉRIFIÉ
- `GMB 08 l.58-152` **[table·neuf]** 30 Motivations avec leur déclencheur de Détermination : Authority, Change, Charity, Control, Debauchery, Envy, Faith (dieu), Fame, Freedom, Glory, Gluttony, Hope, Infamy, Justice, Knowledge, Love, Obligation, Order, Patriotism, Perfection, Pleasure, Power, Respect, Revenge, Ruin, Servitude, Survival, Unity, Violence, Wealth — `donnee-vo` (LDB 05 VF l.432-448 : exemples en prose, aucune liste à déclencheurs ; aucun jeu de données de motivations dans `src/data`) — VÉRIFIÉ
- `GMB 08 l.153-156` **[règle·neuf]** Motivations ruineuses : +1 Détermination contre 1 Corruption, au choix du joueur — `systeme-manquant` (`rg` « motivation.*corruption » sur `docs/raw` : rien) — VÉRIFIÉ
- `GMB 08 l.161-169` Train de vie (moitié du Statut par jour, une semaine pour perdre un rang) — `present:LDB VF` (Tenir son rang) — SUPPOSÉ
- `GMB 08 l.170-183` Changer de Statut, sonder les communautés — conseil.
- `GMB 08 l.184-187` **[règle·neuf]** Statut transitoire : le Statut de la Carrière est un plafond — `systeme-manquant` — SUPPOSÉ (aucune sonde positive trouvée ; `docs/raw` sans ce terme)
- `GMB 08 l.189-207` **[table·neuf]** Statut du lieu × Statut du visiteur : écart 1 = Préjugé, 2 = Animosité, 3 (Étiquette manquante) = Haine — `systeme-manquant` (`rg` « statut.*(préjugé|animosité) » sur `docs/raw/4e` et `src/engine` : rien) ; effets `present:psychology.json#prejuge|animosite|haine` — VÉRIFIÉ

#### 09-10 — PNJ
- `GMB 09 l.1-10` Construire un PNJ (nom, apparence, manières, carrière, qualités, envies, problèmes) — conseil ; `variante` de CRB 076 l.37-47.
- `GMB 09 l.12-30` **[PNJ·neuf]** Dieter Käsegeier — M4 CC42 CT32 F43 E48 I33 Ag37 Dex63 Int34 FM45 Soc49 B16 ; Sens aiguisé (goût), Métier (Fromager) 103, Arme +8 — `scenario` (nom cité sans profil dans Couronne de l'Empire VF 07 l.1218) — VÉRIFIÉ
- `GMB 10 l.7-19` **[PNJ·neuf]** Kastor Erichson — M4 48/28/33/62/30/39/25/32/41/36 B19 ; Sens aiguisé (odorat), Conscience du combat, Immunité psychologique, Esquive 64, CàC (base) 68, Arme (Croc) +7 — `scenario` — VÉRIFIÉ (`git grep` : absent)
- `GMB 10 l.20-37` **[PNJ·neuf]** Stellemar — M4 33/55/41/44/34/30/43/38/30/38 B19 ; Tir de précision 3, Tir rapide, Dur à cuire, Tir (arcs) 75, Arme (Arc long) +11 ; « Fang » — `scenario` — VÉRIFIÉ

#### 11 — Annexes
- `GMB 11 l.6-75` **[table·neuf]** « I Need a Job! » d100 × 3 colonnes (Qui / Quoi / Pourquoi) — `donnee-vo` (`git grep` « accroche » sur `src/data` : rien) — SUPPOSÉ sur l'absence
- `GMB 11 l.76-122` **[table·neuf]** « How Do I Know You Again? » d100 par 2, 50 liens — `donnee-vo` (CRB 076 l.49-61 : prose sans table) — VÉRIFIÉ
- `GMB 11 l.123-168` **[table·neuf]** Événements de taverne d100 par 2, 50 entrées (p. 26) — `donnee-vo` (`git grep` « taverne » : aucune table) — SUPPOSÉ sur l'absence
- `GMB 11 l.169-279` **[table·neuf]** 100 Destinées (d100) — `donnee-vo` ; voisines : `tables.json#tableau-des-destinees-5e` (CRB, autre table, 32 rangs) et 10 exemples LDB 10 VF l.317-330, sans tirage — VÉRIFIÉ

### CVT (Conversion Tables) — rien à prendre

- `CVT 01-02` Introduction et grandes différences V1/V2 → V4 (les deux fichiers ont le même texte) — récit.
- `CVT 03 l.1-102` **[table·neuf]** Conversion des Caractéristiques V1 et V2 — `donnee-vo` (outil de reprise de fiches d'anciennes éditions, hors jeu)
- `CVT 03 l.103-154`, `04`, `05 l.1-207` **[table·neuf]** Équivalences de Carrières V1/V2 → V4 — cibles `present:careers.json` (non comparées une à une) — hors jeu.
- `CVT 05 l.208-447` **[table·neuf]** Équivalences de Compétences V1 et V2 — cibles `present:skills.json#…` ; spécialisations citées hors des exemples VF (Contorsionniste, Chiromancie, Ventriloquie, Hypnose) — `donnee-vo` faible (`skills.json#hypnotisme` existe) — VÉRIFIÉ
- `CVT 05 l.448-574` **[table·neuf]** Équivalences de Talents V2 — cibles `present:talents.json` (non comparées) ; une seule mécanique : Talent « Armoured Casting » conservé, ignore Repousser les Vents (LDB p.237) — `donnee-vo` (`git grep` « incantation en armure » sur `src/data` : rien) ; héritage V2 optionnel, à ne pas prendre.

### AAR (Adventures Afoot in the Reikland!) — scénario seul

Jumelle VF : « Aventures dans le Reikland », PDF gratuit cité par Aventures à Ubersreik VF (09 l.13, 10 l.360) ; aucun dossier sous `Source/` (VÉRIFIÉ par `ls` et `grep -r`).

Aucune valeur de jeu (ni profil, ni Test, ni table) : `scenario`.
- `AAR 02 l.10-24` Montagnes et Vorbergland : 5 amorces.
- `AAR 03 l.5-24` Forêts : 6 amorces.
- `AAR 04 l.9-31`, `05 l.7-9` Rivières et canaux : 8 amorces.
- `AAR 05 l.10-24` Marais : 4 amorces.
- `AAR 05 l.25-27`, `06 l.26-55` Villes : 9 amorces.
- `AAR 07 l.7-32`, `08 l.9-14` Bastions et forteresses : 10 amorces.
- `AAR 08 l.15-23`, `09 l.7-9` Villages et lieux saints : 4 amorces.
- `AAR 09 l.10-29` Sites anciens et ruines : 5 amorces.
- Lieux nommés : `present:locations.json` pour ceux sondés (diesdorf, eilhart, holthusen, schadelheim, schilderheim, stimmigen, wheburg, helmgart, rottfurt, worlin, zahnstadt, stirgau, helspire, lorlay, pierres-chantantes, lengern, chateau-drachenfels) — VÉRIFIÉ

### OSR (One Shots of the Reikland) — scénario seul

Cartes partagées avec Bâtiments du Reikland VF (ferme des Limburg, fromagerie Harzert y sont, sans profil) ; les aventures n'ont pas de VF dans le dépôt (VÉRIFIÉ par `grep -rl` des noms).

#### Come Drown With Me (`OSR 03`)
- récit en 3 parties et 12 pièces (Tests Calme, Endurance, Perception à difficulté chiffrée ; noyade, Nausée, Galopante) — `scenario`, règles `present:LDB VF`.
- `l.126-139` **[PNJ·neuf]** Henrietta Garland — M3 25/45/28/31/34/25/35/45/35/45 B9 ; Taille (Petite), Tir (Fronde) +7 — `scenario`
- `l.141-150` + `RM 04 l.164-170` **[créature·neuf]** Unkindness of Ravens — M2 25/—/6/15/25/40/—/15/20/15 B10 ; Peur 2, Vol 150, Nerveux, Nuée, Arme +1 — `scenario` (`creatures.json` : seul `corbeau-familier`, autre entité) — VÉRIFIÉ
- `l.151-163` **[PNJ·neuf]** Kurgorn Three-Eyes — M4 75/—/40/50/30/30/30/45/55/25 B19 (RM : 20) ; Armure 3, Champion, Vision dans le noir, Peur 3, Indolore, Lanceur de sorts (Arcanes, Nécromancie), Mort-vivant, Arme +8 — `scenario` ; sorts `present:spells.json#reanimation|crane-hurlant|l-appel-de-vanhel`
- `l.164-166` **[objet·neuf]** Band of the Three-Eyed : Seconde vue, aveugle le porteur — `scenario`

#### The Lock In (`OSR 04`)
- récit (essaim d'abeilles : 1 Blessure par DR négatif ; bûcher : 1d10+5 brûlés, 3 En flammes, Démonettes) — `scenario` ; `present:creatures.json#demonette-de-slaanesh`
- `l.147-160` **[PNJ·neuf]** Malthus Brunner — M4 44/61/38/47/32/31/42/27/56/47 B16 ; Armure 1, Arme +7, Pistolet +9 ; Combat à deux armes, Menaçant, Orateur — `scenario`
- `l.162-180` **[PNJ·neuf]** Helga Schauer et Brun, Hilde, Old Hamish, Felda et Joli Gretsch — Compétences additionnelles seules — `scenario`
- `l.182-190` **[PNJ·neuf]** Cultistes — 35 partout, FM45, B13 ; Lanceur de sorts (Chaos), Dague +6 — `scenario`
- `l.192-199` **[créature·modifie]** Grumbles — M4 35/—/55/45/20/25/15/10/15 B56, Taille Énorme — `variante:creatures.json#ours` (B28, Grande) — VÉRIFIÉ
- `l.205-214` **[créature·modifie]** Disc of Tzeentch — M1 (Vol 50) 40/—/51/56/55/44/25/44/58 B20, Armure 1, Corruption (Modérée), Démoniaque 9+, Peur 2, Instable, Arme +9 — `variante:creatures.json#disques-de-tzeentch` (BNO : M0 35/—/50/55/30/45 B16, Vol 80, Arme +7, Corruption mineure) — VÉRIFIÉ

#### The Siege of Walen Temple (`OSR 07`)
- récit (soins : Test étendu Guérison, 6 DR ; torche d'une heure ; huiles bénites = incendiaires) — `scenario` ; `present:creatures.json#ungor|gor|minotaure`
- `l.157-178` **[PNJ·neuf]** Else Frink, famille Tanner, Old Hob, Père Stihlman, Klaus Bahlk — Compétences additionnelles seules — `scenario`
- `l.179-200` **[PNJ·neuf]** Krezok Soulflayer — M4 40/—/34/45/40/35/25/37/50/30 B16 ; Corruption (mineure), Furie, Cornes +6, Lanceur de sorts (Bêtes, Chaos), Arme +8 ; Diction instinctive 2 — `scenario` ; sorts `present:spells.json#trahison-de-tzeentch|la-lance-d-ambre|souffle`

#### Curd Your Enthusiasm (`OSR 10`)
- récit (tableau de 7 SL de ragots ; fromage à la malepierre : Corruption majeure) — `scenario`
- `l.141-160` **[PNJ·neuf]** Tomas Grunwel, ses supérieurs, Gustav Klosch, Harzert, Frau Duschen — Compétences additionnelles seules ; Harzert `present:` Bâtiments du Reikland VF 05 l.9-20 — `scenario`
- `l.161-170` **[PNJ·neuf]** Squitshank — M4 65/—/51/56/55/44/25/44/58/— B20 ; Armure 4 (RM : 4 (9)), Vision nocturne, Chef, Arme +9 — `scenario` ; `present:creatures.json#guerrier-des-clans|rat-ogre`
- `l.171-172` **[objet·neuf]** Amulet of Dead Echoes : change la voix, Corruption mineure — `scenario`

#### A Sheep in Wolf's Clothing (`OSR 11-17`)
- récit (3 parties, indices) — `scenario`
- `OSR 17 l.23-53` **[PNJ·neuf]** Famille Limburg (Compétences additionnelles ; Irma : Chance) — `scenario`
- `OSR 17 l.54-68` **[PNJ·neuf]** « Heinrich von Trapp » — M4 34/25/34/35/55/45/37/45/28/56 B11 ; Surin +6 — `scenario`
- `OSR 17 l.70-90` **[PNJ·neuf]** Karl et Hugo, chasseurs de primes — M4 42/37/49/35/30/45/34/33/34/43 B13 ; Armure 1, Arbalète +9, Masse +7 — `scenario`

### RM (Reikland Miscellanea) — rien en propre

Comparaison par script (suites de 5 mots ; nombres et profils). Part de chaque chapitre retrouvée dans son livret : Patrons I+II 98,0 %, Buildings 98,9 %, One Shots 92,7 %, Monuments 98,4 %, Shrines 94,6 %, Sullasara 98,7 %, Blood and Bramble 97,5 %. Les lignes sous 60 % ont été relues : mise en page, intertitres et accroches de sommaire. `RM 01` (937 mots) = crédits et sommaire.

Écarts de valeurs entre RM et les livrets (pour les lots qui portent ces livrets) :
- Bog Mummy : CT 25 (`RM 02 l.755`) / 35 (Patrons II l.352).
- Censer-Flail : 5 CO et « Dangerous » (`RM 02 l.730`) / 3 CO sans (Patrons II l.331).
- Kurgorn : B 20 (`RM 04 l.181`) / 19 (OSR 03 l.157).
- Squitshank : Armure 4 (9) (`RM 04 l.765`) / 4 (OSR 10).
- Karl et Hugo, Von Trapp : OSR 17 et RM diffèrent sur la monnaie des faux (Crowns / Coins).

### Défauts d'extraction

- `AAR 06 l.1-27` répète la fin de `AAR 05` ; titre « the Abberslythe S Midwife J » (`03 l.5`).
- `OSR` : fichiers 01/02, 05/06, 08/09, 11/12/13 identiques au titre près.
- `CVT` : `01` et `02` identiques ; titres de fichiers sans rapport avec le contenu (« The Good Doktor », « Together ») ; cellules coupées (« Navigator p's Master », « Thu », « Interrogato »).

### Non vérifié

- Comparaison au PDF limitée aux valeurs en doute, aux listes de noms et à la table Trait / Motivation.
- GMS/GMI contre le LDB VF : prose des États, de la Psychologie, des règles et liste des Compétences non comparées ligne à ligne ; le LDB VO n'a pas été confronté.
- CVT : existence de chaque Carrière, Compétence et Talent cible non sondée.
- Équivalences EN/FR des épithètes et noms de clan.
- RM : comparaison par script, pas de relecture intégrale des chapitres retrouvés dans leur livret (Patrons, Buildings, Monuments, Shrines, Sullasara, Blood and Bramble relèvent des livrets).
- GMB : que ce livret n'ait pas de VF publiée hors du dépôt.

### Lecture

GMS 187 lignes, GMI 289, GMB 1 033, CVT 857, AAR 268, OSR 1 155 (doublons établis par `diff`) : lues en entier. RM 3 515 : `01` lu (lignes non vides), le reste comparé par script et les écarts relus.

## Inventaire VO, lot `aventures-1` (MyEdO/game#7469)

| Livre | Lieu · durée annoncée · niveau | Apport neuf | Disposition proposée |
|---|---|---|---|
| FOB *Feast of Blood* | Spider Holt, Hagedorn (Ostermark-Stirland) · durée non annoncée (échéance en fiction : 1 semaine) · niveau non donné, 4 prétirés | Épouvantail animé, mutant humain-araignée, 2 potions | registre (petit) + scénario. VF partielle : `Les Vents de Magie` 15 porte l'accroche, 01 le journal de Lorenz |
| FOH *Forest of Hate* | Est de la Laurelorn (Nordland) · durée non annoncée · 4-6 PJ de rang 2 ou 3 | Fièvre des yeux suintants + symptôme, 3 herbes, profils d'esprits/Hommes-arbres, Fils d'Asuryan, variante Inflammable | registre (le plus riche) |
| NSA *No Strings Attached* | Ubersreik · durée non annoncée (1 semaine en fiction) · niveau non donné | 1 concours de foire ; profils de démons-marionnettes nommés | scénario seul |
| SHP *Skarok and a Hard Place* | Vergessendorf (toute forêt de l'Empire) · environ 3 séances · niveau non donné | résolution de combat d'une troupe alliée, 3 objets magiques | registre (système + objets) |
| SKC *Skeleton Crew* | Odner → Dietershafen (mer des Griffes) · une journée de mer en fiction · niveau non donné | navire fantôme, trait Demi-réel, arme du Traître, suivi d'attitude, requin | registre (petit) + scénario |

Systèmes manquants (absence sondée par `git grep` sur `docs/raw/` et `src/engine` ; SUPPOSÉ complet) :
- **Combat de troupe alliée en un Test** (`SHP 01 l.290-355`) : le joueur mène des mercenaires sans jouer chaque duel. `src/data/mass-battle.json` (ADE2) traite des armées, pas une escarmouche.
- **Suivi d'attitude des PNJ** (`SKC 02 l.5-13`) : Hostile −20, Inamical −10, Neutre +0, Amical +10, Meilleurs amis +20 ; 2 succès = un cran ; le joueur voit ses alliances peser au dénouement. `src/engine/factions.ts` pose des attitudes entre factions, sans ce barème.

Aucune des cinq aventures n'apporte de carrière, compétence, talent, miracle, rune ni espèce nouveaux (VÉRIFIÉ par lecture).

### Feast of Blood (`Feast of Blood/01`, 932 l.)

- `FOB 01 l.5-33` récit : mise en place (1 ligne).
- `FOB 01 l.34-50` **[PNJ·neuf]** Tobias, prêtre de Taal (M4 CC30 CT36 F30 E37 I35 Ag33 Dex30 Int35 FM35 Soc37 B12) — `scenario`
- `FOB 01 l.51-70` **[PNJ·neuf]** Esther, initiée (4/33/32/35/39/37/35/30/32/31/40/12) — `scenario`
- `FOB 01 l.72-83` **[PNJ·neuf]** Hugo, artisan (4/30/30/51/47/37/35/40/30/38/38/16) — `scenario`
- `FOB 01 l.90-99` **[règle]** Feu dans les toiles (ambiance, sans valeur) — `scenario`
- `FOB 01 l.100-112` **[table]** Petites araignées : Calme +0, −1 DR 1d10 h, venin → État au choix — `scenario`
- `FOB 01 l.115-123` **[règle]** Rencontres (épouvantail emmêlé, mare piégée Agilité +0 = 1 B, sacoche) — `scenario`
- `FOB 01 l.162-185` **[créature·neuf]** Épouvantail (M4 CC30 CT30 F35 E45 I30 Ag30 Dex35 Int20 FM10 Soc— B12, p. 9 ; Vision dans le noir, Peur 1, Magique, Insensible à la douleur, Foulée, Mort-vivant, Instable, arc +6 (50), épée +7 ; Mêlée (Base) 45, Projectiles (Arc) 40) — `donnee-vo` (sonde `épouvantail|scarecrow` : seul `props.json#epouvantail`, décor ; cadre « Fabriqué » au VDM 13)
- `FOB 01 l.167` **[règle]** Cœur cloué : une Blessure critique au torse rompt l'animation ; tir visé CC −20 — `donnee-vo` (partie du profil ci-dessus)
- `FOB 01 l.171-174` **[règle]** Capturer l'araignée (Charme/Commandement −20 puis −30) — `scenario`
- `FOB 01 l.204-209` **[PNJ·neuf]** L'Émissaire (M5 CC33 CT33 F35 E35 I40 Ag40 Dex37 Int50 FM33 Soc43 B12, p. 10) — `scenario`
- `FOB 01 l.223-228` **[PNJ·neuf]** Baron Araignée (6/55/35/56/56/60/60/65/45/50/25/20 ; Arboricole, PA 1, Morsure +7, Meneur, Vision nocturne, Terreur 1, Venin (moyen), épée +9) — `scenario`
- `FOB 01 l.233-238` **[créature·neuf]** Mutant humain-araignée (4/35/33/35/35/40/37/37/33/33/15/12 ; au moins 2 parmi Arboricole, PA 1-2, Morsure +6, Rapide, Peur 1, Vision nocturne, Venin (moyen), Arme +7, Toile 40) — `donnee-vo` (sonde : `mutations.json#tete-bestiale-araignee-geante` seule, pas de créature)
- `FOB 01 l.268-276` **[règle]** Chance que le Baron partage son plan (95 %, malus) — `scenario`
- `FOB 01 l.282-306` **[lieu]** Jardin : +20 Incantation/Focalisation (Domaine de la Vie), Dhar sous-jacent — `scenario`
- `FOB 01 l.322-339` **[PNJ·neuf]** Lorenz, vampire Nécrarque (4/60/43/46/40/66/64/40/73/62/40/23 ; talents et compétences complets) — `scenario` (sonde `necrarque|necrarch` : RIEN ; `creatures.json#vampire` générique)
- `FOB 01 l.333-337` **[sort]** Sorts de Lorenz (Magie mineure, Arcanes, Vie, Nécromancie du LDB) — `present:spells.json` (SUPPOSÉ, ids non vérifiés un à un)
- `FOB 01 l.339` **[objet·neuf]** Potion de beauté (masque Perturbant et Peur) et Potion de réalité (l'annule) — `donnee-vo` (sonde `potion` dans `trappings.json` : aucune des deux)
- `FOB 01 l.339` **[arme]** Fourche et déplantoir de jardin +6 ; sac de graines — `scenario`
- `FOB 01 l.352-388` **[lieu]** Tour et grande salle (Tests de Perception/Savoir) — `scenario`
- `FOB 01 l.404-429` **[PNJ]** 7 invités (valeurs 55-75 % ; la Sorcière = profil Vampire + carrière) — `scenario`
- `FOB 01 l.430-478` récit : final et 3 épilogues (1 ligne).
- `FOB 01 l.479-485` **[créature·republie]** Nuée d'araignées écarlates (5/33/33/35/35/40/40/37/50/33/43/12 ; Insensible à la douleur, Nuée, Venin, Morsure +3, Toile 30) — `variante:creatures.json#nuee-d-araignees-infantiles` (toutes les caractéristiques diffèrent ; l'entrée existante vient de `guide-frenchy`)
- `FOB 01 l.487-927` **[PNJ]** 4 prétirés (Gladiateur, Sorcière de Jade, Hors-la-loi, Colporteur halfling) — `scenario`

### Forest of Hate (`Forest of Hate/00-05`, 1221 l.)

`01` et `02` : sommaire et crédits (rien).

#### 03, aventure

- `FOH 03 l.5-127` récit : introduction, histoire, factions (1 ligne).
- `FOH 03 l.128-159` récit : accroches ; nettoyer l'argent des herbes (1 ligne).
- `FOH 03 l.155` **[règle]** Vendre de faux remèdes : Calme +0 ou 1 Corruption — `scenario`
- `FOH 03 l.160-165` **[objet·republie]** Fleur de lune (mousse) — `present:trappings.json#fleur-de-lune` (effet sur la nouvelle fièvre : voir 04)
- `FOH 03 l.163` **[objet·republie]** Belladone — `present:trappings.json#belladone`
- `FOH 03 l.166-168` **[objet·neuf]** Nez de moine (Fungi Mucosa) — `donnee-vo` (sonde `fungi|monk` : RIEN)
- `FOH 03 l.169-176` **[table]** Prix des remèdes par ville (3 villes) — `scenario`
- `FOH 03 l.180-227` **[lieu·table]** Villes pestiférées, route (masques, gants, 1d10+5 Lutins) — `scenario`
- `FOH 03 l.228-232` **[PNJ]** Olof, sans profil — `scenario`
- `FOH 03 l.233-244` **[règle]** Traversée de la Demst : Natation opposée contre Force 45, Ramer +0 — `present:creatures.json#naiade`
- `FOH 03 l.252-300` **[règle]** Cueillette (Survie +0 / 2 h ; Herboriste +20), perte en forêt, patrouilles (Discrétion 80), Engidu — `scenario`
- `FOH 03 l.301-376` récit et **[PNJ]** sans profil (Redfern, herboriste, Katja, propagandistes, cultistes) — `scenario`
- `FOH 03 l.377-394` **[table]** Rumeurs 1d10 (2 tables) ; −10 entre Elfes et Humains/Nains — `scenario`
- `FOH 03 l.395-466` **[lieu]** 5 lieux chiffrés (taux d'infection, pont : 3 Tests d'Initiative +20, chute 1d10+12) — `scenario`
- `FOH 03 l.467-503` **[lieu·règle]** Schlaghügel (Calme +0 contre Soc 40) ; Jacinthe sauvage : Survie +40, DR doses / 2 h, 10 pa la dose — plante `donnee-vo`, lieu `scenario` (sonde `jacinthe|bluebell` : RIEN)
- `FOH 03 l.493-515` **[lieu]** Auld Troldved, Gobelins (1d10×20), Snotlings : 1-2 Bonnets de fou par 2d10 — `present:trappings.json#bonnet-de-fou`, `present:creatures.json#gobelin`
- `FOH 03 l.516-541` **[objet·neuf]** Ortie de feu (Folia Ignatus) : 1 Enc. / 3 doses — `donnee-vo` (sonde `ortie|nettle|peuplier` : aucune plante)
- `FOH 03 l.542-559` **[créature]** Couple de mutants apiculteurs (Mutant : M−2, F+15, E+15 ; Dex+10) ; miel infecté — `present:creatures.json#mutant`, ajustements `scenario`
- `FOH 03 l.560-605` **[lieu·règle]** Ammenvale, Bouclier d'Asuryan (+1 DR sorts de Nurgle à 20 m), pots de spores (rouge 8, jaune 5, vert 2), gemme de Shyish (E4 B6) — `scenario`
- `FOH 03 l.606-610` **[objet·republie]** Pierre de pouvoir : +3 DR à l'Incantation — `present:spells.json#creer-une-pierre-de-pouvoir` (+3 DR au VDM 12 l.744) ; usages 1 ou 1d5 `scenario`
- `FOH 03 l.611-653` récit : dénouement et conséquences (surcharge +5 DR, 1 ligne).
- `FOH 03 l.654-686` **[table·règle]** XP, Corruption, Points de Destin/Résilience — `scenario`

#### 04, maladie

- `FOH 04 l.5-33` **[maladie·neuf]** Fièvre des yeux suintants : contraction Résistance +20 (Nains +0, Elfes +40, contact −20) ; incubation 4d10 h ; durée 1d10+4 j ; symptômes par espèce (Humains/Halflings : Écoulement oculaire modéré, Fièvre, Persistant (moyen) ; Nains : lourd, Fièvre, Persistant (+0), Flétrissure (modérée) ; Elfes : léger, Persistant (facile)) ; séquelle −5 E après 2 cycles — `donnee-vo` (sonde `eyeslime|oculaire|yeux` sur `maladies.json` : RIEN). Symptômes par espèce : vérifier que le format les exprime.
- `FOH 04 l.35-36` **[état/symptôme·neuf]** Écoulement oculaire : 1/2/3 Aveuglé, essuyage = 1 action, retour après 3 rounds — `donnee-vo` (sonde `symptoms.json` : RIEN)
- `FOH 04 l.38` **[maladie·neuf]** Peste bilieuse : idem + Préjugé, puis Animosité, puis Haine par cycle — `donnee-vo` (sonde `bilious|peste bilieuse` : RIEN)
- `FOH 04 l.12, l.27-33` **[règle]** Effets des 4 herbes sur la fièvre — `donnee-vo` (attachés aux objets ci-dessus)

#### 05, créatures et PNJ

- `FOH 05 l.6-27` **[PNJ]** Alrik Okrisson (3/60/41/33/54/28/30/42/32/58/16/18) — `scenario`
- `FOH 05 l.33-50` **[PNJ]** Darlorhan, 2 profils (5/20…B7 ; 6/65/0/55/65/10/10/10/5/25/0/38) — `scenario`
- `FOH 05 l.51-68` **[PNJ]** Redfern (5/55/46/35/30/48/54/57/42/41/37/12) — `scenario`
- `FOH 05 l.69-73` **[objet·neuf]** Luth de Redfern : lance un Sort de la Vie de NI ≤ 6 à 0 DR — `donnee-vo` (objet unique, reprise facultative)
- `FOH 05 l.82-98` **[PNJ]** Athanoc (5/64/43/33/30/62/50/34/58/60/34/15) et son bâton (+BF+5, Magique, Incassable) — `scenario`
- `FOH 05 l.99-123` **[créature·neuf]** Fils d'Asuryan, Frère (5/50/40/35/40/50/40/40/40/50/30/15) et Chef de patrouille (5/55/40/40/45/55/40/40/40/55/30/16) — `donnee-vo` (sonde `asuryan` sur les libellés de `creatures.json` : RIEN)
- `FOH 05 l.129-143` **[PNJ]** Kochler (4/41/31/38/37/42/39/35/35/39/52/15) ; Poignée de main dorée — `scenario`
- `FOH 05 l.149-159` **[créature·neuf]** Forestier (4/35/35/35/45/30/35/30/35/30/30/14) — `donnee-vo` (profil générique ; sonde `forestier` sur `creatures.json` : RIEN)
- `FOH 05 l.160-172` **[créature]** Joyeux Bûcheron (4/45/30/45/40/30/40/30/30/30/35/15) — `scenario`
- `FOH 05 l.173-181` **[PNJ]** Mulch-Rot (4/65/50/50/55/45/45/50/55/80/30/23) — `scenario`
- `FOH 05 l.182-189` **[créature·republie]** Porte-peste (4/45/30/40/45/25/25/30/30/70/15/19) — `variante:creatures.json#porte-peste-de-nurgle` (CC 45/50, CT 30/40, E 45/50, Ag 25/30, Soc 15/20, B 19/21) ; liste de traits commune avec Mulch-Rot, « Swamp-strider » à Mulch-Rot seul (p. 40)
- `FOH 05 l.190-192` **[trait·republie]** Inflammable (Flammable) : En flammes sans Test, pertes doublées — `variante:traits.json#inflammable` (l'existant, BNO : dégâts maximum, extinction à l'eau seulement)
- `FOH 05 l.196-206` **[créature·republie]** Homme-arbre mineur (5/50/20/50/55/35/40/20/40/60/20/42 ; PA 3, Arboricole, Sans peur, Inflammable, Magique, Taille (Grande), +9) — `variante:creatures.json#treekin` (M 0, CC 55, E 60, B 52 dans le catalogue, source BNO) ; `garde-robe.json#homme-arbre` s’inspire déjà de l’illustration p.41
- `FOH 05 l.207-220` **[créature·neuf]** Homme-arbre rendu fou (5/50/20/50/55/25/40/20/20/20/20/34 ; PA 2, Corrompu, Infecté (Fièvre)) — `variante:creatures.json#treekin`
- `FOH 05 l.224-234` **[créature·republie]** Lutin des bois (Spite ; VF « farfadet », `Archives de l'Empire` 1 ch.06) (4/40/48/19/10/30/62/50/25/63/41/1 ; Arboricole, Rapide, Magique, Taille (Minuscule), Grimpant, Venin (2), +3) — `variante:creatures.json#farfadets` (M 2, CC 45, CT 55, F 15, E 20, I 75, Ag 65, Soc 40, B 2, Vol, source BNO)
- `FOH 05 l.238-248` **[créature·neuf]** Farfadet rendu fou (E 15, Ag 52, Int 20, FM 43 ; Infecté, Corrompu) — `variante:creatures.json#farfadets`
- `FOH 05 l.249-302` **[activité·table]** Vente de remèdes : demande %, prix par ville, Marchandage (+25 % max), 2d10 doses (4d10 en cité) — `scenario`

### No Strings Attached (`No Strings Attached/01`, 501 l.)

- `NSA 01 l.10-51` récit : passé de Brögue (1 ligne).
- `NSA 01 l.52-68` **[PNJ]** Brögue (4/33/32/50/56/37/45/57/43/45/46/19) — `scenario`
- `NSA 01 l.69-86` **[PNJ]** Schnäker (4/35/15/25/20/20/30/30/33/33/33/2 ; Souffle (feu), Corruption (mineure), Démoniaque 9+, Immunité psychologique, Insensible à la douleur, Taille (Petite), +5) — `scenario`
- `NSA 01 l.87-106` **[PNJ]** Pumpf (mêmes caractéristiques, Vol 30, +4) — `scenario`
- `NSA 01 l.107-124` **[PNJ]** Dappz (mêmes caractéristiques, +4, Magie des Arcanes (Tzeentch)) — `scenario`
- `NSA 01 l.122` **[sort·republie]** Trahison de Tzeentch, Menace rampante, Manifestation de Démon mineur — `present:spells.json#trahison-de-tzeentch`, `present:spells.json#menace-rampante`, `present:spells.json#manifestation-de-demon-mineur`
- `NSA 01 l.125-178` récit : meurtres, calendrier, foire (1 ligne).
- `NSA 01 l.179-185` **[règle·neuf]** Concours des boulets : Résistance +0, tenir DR rounds (Klogg 71, Tenace double) ; 3 pa, mise doublée — `donnee-vo` (jeu de foire ; sonde `tavernGames.json` `boulet|concours` : RIEN)
- `NSA 01 l.186-233` **[PNJ·lieu]** Attractions de foire (prix 3-5 pa) — `scenario`
- `NSA 01 l.239-256` **[PNJ]** Zahndahl (5/35/40/35/35/35/40/30/35/35/40/12) — `scenario`
- `NSA 01 l.257-291` **[PNJ]** Blücher (4/28/33/49/57/35/33/57/48/40/49/18) — `scenario`
- `NSA 01 l.292-497` récit : enquête, indices, nuit, XP (1 ligne).

### Skarok and a Hard Place (`Skarok and a Hard Place/01`, 699 l.)

- `SHP 01 l.13-65` récit : départ, taverne, rumeurs ; Charme/Ragot −20, Intimidation +40, Corruption +60 — `scenario`
- `SHP 01 l.66-99` **[créature]** Villageois de Vergessendorf (25 partout, B12) — `scenario`
- `SHP 01 l.103-124` **[PNJ]** Maire Schmaling (4/42/35/43/41/39/36/33/52/43/54/16) — `scenario`
- `SHP 01 l.125` **[arme·neuf]** Épée « Malum » : Précise, Perforante, Raffinée, Durable — `donnee-vo` (sonde `malum` : RIEN ; qualités présentes)
- `SHP 01 l.126` **[objet·neuf]** Amulette de sainte Demetra : +20 Guérison ; +20 I contre les Démons — `donnee-vo` (sonde `demetra` : RIEN)
- `SHP 01 l.127` **[objet·neuf]** Anneau d'obsidienne : Traversée d'ombre 1×/jour, Imparfaite mineure — `donnee-vo` (sort : `present:spells.json#portail-d-ombre`, SUPPOSÉ équivalent de Shadowstep)
- `SHP 01 l.131-160` **[PNJ]** Emil Hartmann (4/30/35/35/35/30/30/35/35/30/30/12) — `scenario`
- `SHP 01 l.161-174` **[patron/mercenaire]** Compagnie des Défenses sauvages : 50 CO, moitié d'avance, ordres par Commandement/Intimidation — `scenario`
- `SHP 01 l.175-231` **[créature]** Lancier (4/40/30/30/35/35/30/30/35/35/30/15), Épéiste (4/40/30/35/35/35/30/30/35/35/30/15), Arbalétrier (4/30/40/30/35/35/30/30/35/35/30/12) — `scenario` (compagnie nommée ; générique voisin `creatures.json#mercenaire-experimente`)
- `SHP 01 l.232-292, l.316-355` **[PNJ]** Kurz (4/55/40/35/45/55/30/30/35/50/45/16), Artemius (4/50/40/35/40/40/30/30/35/40/30/15), Oder (4/50/40/30/40/40/30/30/35/40/30/15, p. 11), Fuchs (4/40/45/30/40/40/30/30/35/40/50/15) — `scenario`
- `SHP 01 l.290-355` **[règle·neuf]** Combat de troupe : un Test par groupe ; −20 à 2 contre 1, −40 à 3 contre 1 ; table d'issues par DR ; chef en assistance — `systeme-manquant`
- `SHP 01 l.357-397` récit : forêt, embuscade ; filets Immobilisants — `scenario`
- `SHP 01 l.404-413` **[créature·republie]** Orque Bonecracker (4/35/30/35/45/20/25/20/25/35/20/14) — `present:creatures.json#orc` (caractéristiques identiques ; gourdin Assommante)
- `SHP 01 l.414-433` **[PNJ]** Skarok (4/55/30/45/55/20/20/20/25/65/30/20) — `scenario`
- `SHP 01 l.434-458` **[PNJ]** Von Maggot (5/25/35/30/30/40/45/30/60/20/30/11) — `scenario`
- `SHP 01 l.459-519` récit : marché, réaction des mercenaires (1 ligne).
- `SHP 01 l.503-519` **[table]** Rencontres de patrouilles selon le DR — `scenario`
- `SHP 01 l.536-562` **[lieu]** Ravin (Escalade +20/+40, rochers 1d10+4) — `scenario`
- `SHP 01 l.563-600` **[lieu]** Grottes (lac gelé, puits) — `scenario` ; squig amphibie `present:creatures.json#squig-des-cavernes` (Amphibie en option)
- `SHP 01 l.601-627` **[lieu·règle]** Piège à vouivre : CC 60, +11 ; fosse +7 — `scenario` ; `present:creatures.json#vouivre`
- `SHP 01 l.628-638` **[lieu]** Fosses de boue, geyser (+7, +10, +8 ignorant les PA) — `scenario`
- `SHP 01 l.655-674` **[PNJ]** La Gueule (’Ard Face) (3/55/30/55/75/20/10/20/25/75/30/33 ; PA 4, +11) — `scenario` (base `creatures.json#orc-noir`)
- `SHP 01 l.675-699` récit : dénouement (1 ligne).

### Skeleton Crew (`Skeleton Crew/01-02`, 548 l.)

- `SKC 01 l.5-46` récit : résumé, intrigues, quarts (1 ligne).
- `SKC 01 l.47-63` **[PNJ]** Capitaine Sigiswald (4/48/40/35/41/38/37/32/42/38/50/14) — `scenario`
- `SKC 01 l.64-81` **[PNJ]** Frère Ammenhai (4/31/25/28/42/30/43/31/42/28/28/12) — `scenario` ; `present:gods.json#stromfels`
- `SKC 01 l.82-107` **[PNJ]** équipage sans profil (9 membres et le chat) — `scenario`
- `SKC 02 l.5-13` **[règle·neuf]** Suivi d'attitude (barème en tête) — `systeme-manquant`
- `SKC 02 l.15-77` récit : chargement (Force −10, 4 DR), rumeurs — `scenario`
- `SKC 02 l.78-98` **[véhicule·republie]** Cogue *Liebenswerte Adda* (équipage 15, voile 5 (8), Man. −1, taille 20, E40 B40, port 300 ; 4 canons moyens) (p. 10) — `variante:vehicles.json#cogue` (E45 B50 ; VO `Sea of Claws` 21 : taille 25, E45 B50)
- `SKC 02 l.115-131` **[maladie·republie]** Mal de mer — `present:maladies.json#mal-de-mer` et `present:maladies.json#mal-de-mer-temporaire`
- `SKC 02 l.132-201` récit : repas, cale, sauvetage (Ramer −10) (1 ligne).
- `SKC 02 l.202-210` récit : apparition du *Shadewraith* (1 ligne).
- `SKC 02 l.211-228` **[PNJ]** Capitaine Fenris (4/36/32/42/32/43/48/48/32/43/36/ B 14 normal, 0 imprimé) — `scenario`
- `SKC 02 l.229-295` récit : meurtre, contrebande, gouvernail (Natation +40, Force −20) (1 ligne).
- `SKC 02 l.296-305` **[créature·neuf]** Requin à barbes grises (10/55/–/60/55/30/25/35/10/30/–/38 ; PA 1, Belliqueux, Bestial, Frénésie, Affamé, Créature marine, Taille (Grande), Furtif, +10) — `variante:creatures.json#requins` (M 7, CC 45, F 55, E 35, B 26, source BNO)
- `SKC 02 l.307-388` récit : poursuite (poudre gâtée ≤ 55), pourparlers, XP (1 ligne).
- `SKC 02 l.406-412` **[navire·neuf]** *Shadewraith* (équipage 60, voile 9 (15), Man. +1, taille 55, E47 B70, port 500 ; Blindé, Bélier, Robuste, 10 grands canons) — `donnee-vo` (sonde `shadewraith|vangheist` : RIEN ; `sea-events.json#vaisseau-fantome-litteralement` sans profil)
- `SKC 02 l.411` **[trait naval·neuf]** Demi-réel : attaque non magique, 1d10 1-6 sans effet ; équipage Éthéré — `donnee-vo` (sonde `naval-traits.json` : RIEN)
- `SKC 02 l.389-405, l.414-428` **[PNJ]** Vangheist (4/50/54/32/38/34/51/58/42/64/33/15) — `scenario`
- `SKC 02 l.429-441` **[arme·neuf]** Coup du Traître : portée 15, +7, Magique, Pistolet, Recharge 3 ; Marque du mutin : Calme +0 ou Pensées envieuses — `donnee-vo` (objet unique ; `present:mutations.json#pensees-envieuses`, SUPPOSÉ équivalent)
- `SKC 02 l.431` **[objet]** *Liber Malefic Nautica*, sans mécanique — `scenario`

### Incohérences imprimées par les livres

- FOB : la nuée d'araignées (p. 18) porte la ligne de caractéristiques de l'Émissaire (p. 10) ; prétirés : Leadership 33 au total 36 (p. 20), Stealth 34 au total 31 (p. 22).
- FOH : Modrek et Valaya, bandeaux à 2/- (p. 11) / Mordrek et Grungni, masques à 5/- (p. 43) ; Monk Nose à Zelebhorn « 2 GC » (p. 10) et « 2 G » (p. 42).

### Non vérifié

- Absence en VF des cinq aventures : sondée par noms propres sur `Source/` ; seule trace, FOB dans `Les Vents de Magie`.
- Sorts de Lorenz et d'Athanoc : ids non sondés un à un.
- Fils d’Asuryan et Forestier : aucun libellé dans `creatures.json` (`git grep -i`), absence non sondée par valeur.
- Traits et talents cités par les profils : non réconciliés un à un (« Belliqueux », « Champion », « Elite », la Gueule porte « Horns Rating (Horned Helmet) », imprimé sans valeur, p. 22).
- Équivalences `portail-d-ombre` = Shadowstep et « Pensées envieuses » = Jealous Thoughts.

## Inventaire VO — lot aventures-2 (MyEdO/game#7469)

### Ce que chaque livre apporte
| Livre | Neuf | Disposition proposée |
|---|---|---|
| Something Knocking | rien ; écarts VO/VF sur 2 PNJ et quelques règles locales | rien à prendre (CQF fait foi) ; l'État Paniqué de la VF n'est pas saisi |
| Spirit of Mondstille | trait Incorporeal | scénario seul |
| Cluster-Eye Tribe | rien que TT ne reprenne (valeurs révisées) | rien à prendre (passer par TT) ; flèches à venin encore à saisir |
| Corsairs of Flariel | Elfe noir, 8 gabarits de pillards, cape, navire, 4 sorts | registre, après arbitrage avec Temple of Spite (valeurs divergentes) |
| Emperor's Wrath | tank à vapeur complet, Bog Liche, Bog Mummy, canon à vapeur | registre |
| Night Parade | 7 gabarits morts-vivants, Corpse Cart | registre |
| Warband of Bayl | 7 gabarits du Chaos, Destrier du Chaos | registre |

### Systèmes manquants
1. **Tank à vapeur** (`EW 02 l.10-324`) : le joueur pilote un blindé (conduite, chaudière, tirs, pannes, modifications).
2. **Domaine de la Magie noire** (`CCF 05`, repris et élargi par `Temple of Spite/28`) : sorcellerie elfe noire avec son attribut de domaine.

### Réserves
- Valeurs : profils et valeurs en doute relus aux pages des livres, sauf WBM (aucun PDF).
- `VÉRIFIÉ` = établi par sonde ou lecture croisée ; le reste est SUPPOSÉ.

### Lecture
Lignes des fichiers : SK 564 ; CQF `07`-`09` 491 ; SOM 584 ; CET 519 (+ TT `04` 237) ; CCF 724 ; EW 930 ; TNP 609 ; WBM 637.

### Détail par livre

#### SK — Something Knocking (VF intégrée `ce-qui-frappe`, CQF) : écarts VO ↔ VF seulement
Aventure : tronçon isolé du Reik (île de 600 × 400) ; durée non annoncée (plusieurs nuits, au gré du MJ) ; niveau non donné.
Références : `SK 03` = `Something Knocking/03 - INTRODUCTION.md` ; `CQF 07/08/09` = fichiers de la VF.

- `SK 03 l.76` / `CQF 07 l.62` **[PNJ]** Yevgeni Dostal — Blessures VO 12, VF 13 — `scenario` (VÉRIFIÉ aux deux textes)
- `SK 03 l.78` / `CQF 07 l.68` **[PNJ]** Yevgeni Dostal — Arme (Arc) VO +6, VF +7 — `scenario` (VÉRIFIÉ)
- `SK 03 l.379` / `CQF 09 l.81` **[PNJ]** Meinard Links — Résistance à l'alcool VO 40, VF 45 — `scenario` (VÉRIFIÉ)
- `SK 03 l.377` / `CQF 09 l.85` **[PNJ]** Meinard Links — couteaux de lancer : VF ajoute la portée « (6) » — `scenario`
- `SK 03 l.311` / `CQF 09 l.15` **[règle locale]** pas de guet ni de patrouille en VO ; VF : « ronde de patrouille » irrégulière — `scenario`
- `SK 03 l.338` / `CQF 09 l.42` **[règle locale]** captifs non rassurés : VO « un pirate 3 Rounds plus tard » ; VF « trois pirates » — `scenario`
- `SK 03 l.321` / `CQF 09 l.22` **[règle locale]** bruit des chèvres : VO « un pirate ou trois », VF « un ou deux » — `scenario`
- `SK 03 l.120` / `CQF 08 l.34` **[règle locale]** reprise du dialogue : VO minuit suivant, VF crépuscule — `scenario`
- `SK 03 l.302` / `CQF 09 l.5` **[lieu chiffré]** VO yards, VF mètres, mêmes nombres (600 × 400 ; falaises 2 ; chapelle 10 × 6) — `scenario`
- Identiques (VÉRIFIÉ par lecture croisée) : caractéristiques de Klara, Ombre, nuée de fantômes, zombies, squelettes, pirates ; difficultés des Tests relevés ; État Paniqué (VO *Rattled*) ; PX.
- **Manque côté VF, hors VO** : l'État **Paniqué** (`CQF 09 l.175-181`, +10 Perception, -10 aux autres Tests) n'est pas dans `src/data/etats.json` ni trouvé par `git grep -i "paniqu|rattled"` (VÉRIFIÉ) ; c'est une donnée VF à saisir, pas une donnée VO.

#### SOM — Spirit of Mondstille
Aventure : auberge de Kupfertal, Montagnes Grises au-dessus de Hugeldal (Reikland), à un jour de Hugeldal ; en jeu : veille et jour de Mondstille (~2 jours, plus la montée) ; niveau non donné.
Références : `SOM 04` = `04 - The Spirit of Mondstille.md`.

- `SOM 04 l.109-116` **[trait·neuf]** Incorporeal — invisible, muet, sans action sur le monde hors intrigue ; Test de FM (MJ) pour frapper avec Paralysing Chill — `donnee-vo` (VÉRIFIÉ absent : `git grep -i "incorpor|immatér" src/data`, seul `traits.json#ethere` voisin, non comparé)
- `SOM 04 l.111` **[trait·republie]** Paralysing Chill — 0 Dégât, 1 État Sonné par DR — `present:traits.json#frisson-paralysant` (Middenheim p.117, VÉRIFIÉ)
- `SOM 04 l.104-109` **[PNJ]** Josef Flook — M4 CC40 CT– F– E40 I40 Ag35 Dex30 Int28 FM18 Soc– B10 ; Vision nocturne, Éthéré, Peur 2, Incorporeal, Mort-vivant, Instable — `scenario`
- `SOM 04 l.311-318` **[PNJ]** Puceheart — M4 CC25 CT35 F30 E30 I20 Ag35 Dex30 Int30 FM20 Soc20 B11 ; Animosité, Armure 1, Effrayé (Elfes), Infecté, Vision nocturne, Arme +7 ; Exténué — `variante:creatures.json#gobelin` (seule différence lue : CT 35 au lieu de 30) ; l'individu : `scenario`
- `SOM 04 l.318` **[règle locale]** gobelins affamés = 1 État Exténué — `scenario`
- `SOM 04 l.153-164` **[PNJ]** Rutger Lurchen — M4 CC42 CT33 F42 E55 I33 Ag45 Dex32 Int33 FM37 Soc32 B10 ; Arme (Épée) +8, À distance (Arquebuse) +9 — `scenario`
- `SOM 04 l.166-173` **[PNJ]** Matilda Lurchen — compétences, talents, Arme (Dague) +5 ; M4 CC31 CT35 F38 E38 I35 Ag32 Dex37 Int38 FM38 Soc41 B10 (p. 8) — `scenario`
- `SOM 04 l.182-189` **[PNJ]** Gerke et Gele Lurchen — M4 CC22 CT22 F27 E25 I31 Ag35 Dex36 Int25 FM26 Soc23 B10 ; Fuite ! — `scenario`
- `SOM 04 l.435-445` **[PNJ]** Anthea Lurchen — M4 CC25 CT35 F29 E30 I34 Ag28 Dex36 Int32 FM31 Soc32 B10 ; Mutation peau translucide, Arme +2 — `scenario` ; la mutation : `present:mutations.json#peau-transparente`
- `SOM 04 l.19-20, 9-33` **[règle·coutume]** Mondstille (bûche de Taal, bénédictions, cadeaux, festin), sans valeur chiffrée — fête `present:calendarIntercalary.json#mondstille` ; coutumes : récit
- `SOM 04 l.56-62` **[table locale]** recherche de Köder : Orientation +0 et Survie -10, DR cumulés (0+ / -1 à -2 / -3 à -4 / -5 ou moins) — `scenario`
- `SOM 04 l.71-83, 191-222` **[lieu]** Kupfertal, village minier de cuivre et pension : sans valeur chiffrée hors « un jour » depuis Hugeldal — `scenario` (absent de `src/data`, VÉRIFIÉ)
- `SOM 04 l.257-274` **[table locale]** charades (titre, type, durée 30 s à 3 min, gagnant) — `scenario`
- `SOM 04 l.360-363, 05 l.1-12` **[document]** testament de Josef Flook, carte — `scenario`
- `SOM 04 l.397` **[objet]** vin blanc Eilhart 2497 — `scenario`
- Récit : partie 1 (arrivée), partie 2 (neuf hantises), partie 3 (cave), options, PX (10 à 50).

#### CET — The Cluster-Eye Tribe (20 p., 2021)
Cadre (supplément d'adversaires, pas une aventure) : sud de la Drakwald, de Carroburg au Schadensumpf ; durée non annoncée ; niveau : trois rencontres « Easy / Medium / Hard ».
**Reprise** : `Tribes and Tribulations/04` (TT, intégré, `books.json#tribes-and-tribulations`) réimprime ce supplément avec des valeurs révisées ; les gabarits TT (`TT 03 l.365-483`) sont déjà saisis. Références : `CET` = `The Cluster-Eye Tribe/01 - The Cluster-Eye Tribe.md`.

- `CET l.106-115` **[gabarit·republie]** Soldier — CC+5 F+5 E+5 I+10 FM+5 Soc+5 — `variante:creatureTemplates.json#soldat-tt` (CET ajoute Soc +5 , p. 8)
- `CET l.120-130` **[gabarit·republie]** Skirmisher — CT+5 I+10 Ag+10 FM+5 — `variante:creatureTemplates.json#tirailleur-tt` (CET : talent Marksman au lieu de Accurate Shot, pas d'arme de jet)
- `CET l.135-145` **[gabarit·republie]** Elite — `variante:creatureTemplates.json#elite-tt` (CET ajoute le talent Feint)
- `CET l.147-156` **[gabarit·republie]** Chief — `variante:creatureTemplates.json#chef` (CET : Corps à corps +20 au lieu de +15, Feint au lieu de Furious Assault, option Arc)
- `CET l.161-170` **[gabarit·republie]** Warlord — `variante:creatureTemplates.json#seigneur-de-guerre` (CET : Feint au lieu de Furious Assault, option Arc long)
- `CET l.183-195` **[gabarit·republie]** Shaman — `variante:creatureTemplates.json#chaman` (CET : 3 mineurs + 3 Arcanes ; TT : « domaine approprié »)
- `CET l.212-223` **[gabarit·republie]** Shaman Lord — `variante:creatureTemplates.json#seigneur-chaman` (idem : 6 + 9 Arcanes)
- `CET l.172-178` **[règle]** listes de sorts par espèce ; chaman sans Armure — `present:creatureTemplates.json#chaman` (`retireTraits`, VÉRIFIÉ) ; listes par espèce : SUPPOSÉ couvertes par TT
- `CET l.200-210` **[créature·republie]** Basic Forest Goblin — M4 CC25 CT35 F30 E30 I20 Ag35 Dex30 Int30 FM20 Soc20 B11 — `present:creatures.json#gobelin-des-forets` (valeurs non comparées : SUPPOSÉ)
- `CET l.228-229` **[créature·republie]** Drakwald Mancatcher — M7 CC35 F35 E29 I20 Ag35 Dex30 Int14 FM35 B20 — `present:creatures.json#araignee-geante-tt` (VÉRIFIÉ) ; homonyme différent `#mangeuse-d-hommes-de-la-drakwald-araignee-geante` (Zoo impérial, M5)
- `CET l.243-245` **[arme/munition]** Flèches à venin d'araignée — Résistance +0 sinon 1 Empoisonné ; à 0 Blessure : Inconscient, sans mort par poison — `donnee-vo` (republie TT p.29, non saisie : sonde `venin.*flèche|flèche.*araignée`)
- `CET l.277-288` **[PNJ]** Vish Venombarb — M4 CC50 CT45 F45 E45 I45 Ag55 Dex30 Int45 FM45 Soc30 B16 — `scenario` (TT : Int 35, Chevaucher 70 au lieu de 75)
- `CET l.295-310` **[PNJ]** Bograt — M4 25/35/30/35/35/35/40/45/35/20 B11 ; 6 sorts — `scenario` (TT : Int 40, Chevaucher 50, ajoute Gift of the Spider God et Itchy)
- `CET l.319-331` **[PNJ]** Nurd — M4 35/35/40/40/40/45/30/30/35/20 B15 — `scenario` (TT : Int 25, pas de trait Bouclier 2, Melee Basic au lieu de Parry)
- `CET l.338-349` **[PNJ]** Bugshot — M4 25/40/30/30/30/45/30/30/25/20 B11 — `scenario` (TT : Int 25, Arc +7 au lieu de +6, Accurate Shot au lieu de Marksman, Chevaucher 60)
- `CET l.355-364` **[objet]** pièges à Esprits en fer noir (Spites) — `scenario`
- `CET l.374-434` **[table]** composition de la bande (complète, déserteurs, éprouvée : 6 B par gobelin + Exténué, retour triomphal) — `scenario`
- `CET l.438-511` rappels de traits et talents — `present` (règles LDB, non resaisies)
- Récit : Incunable (l.62-97), accroches (Black Pit, Spites, course d'araignées).

#### CCF — The Corsairs of Captain Flariel (pages PDF 3-21)
Cadre : équipage elfe noir du _Raptor's Talon_, côtes de la mer des Griffes (de la Lyonesse au Kislev, Norsca, Albion) ; durée non annoncée ; niveau : trois rencontres « Easy / Medium / Hard ».
**Reprise** : `Source/Temple of Spite` (ToS, non inscrit à `books.json`) reprend Magie noire, cape, ravenship, capitaine et corsaire, avec des écarts : comparer avant toute saisie. Références : `CCF NN` = fichier `NN - *.md` du livre.

##### Incunabule, gabarits (CCF 03-04)
- `CCF 03 l.8-22`, `04 l.5-50` récit (Druchii, Sundering).
- `CCF 04 l.55-64` **[créature·neuf]** Dark Elf — M5 CC40 CT40 F30 E30 I50 Ag40 Dex40 Int40 FM40 Soc30 B13 ; Haine (Hauts Elfes), Vision nocturne, Arme +7 ; opt. Armure 3, Frénésie, À distance +9 (60), Lanceur de sorts, Furtif — `donnee-vo` (VÉRIFIÉ absent : aucun libellé « Elfe noir » dans `creatures.json`)
- `CCF 04 l.69-79` **[gabarit·neuf]** Reaver Captain — CC+20 CT+20 F+10 E+10 I+20 Ag+20 Dex+10 Int+10 FM+20 Soc+20 ; compétences, 12 talents — `donnee-vo` (ToS 17 : E, Dex, Int absents, FM +15, talents différents)
- `CCF 04 l.87-97` **[gabarit·neuf]** Chief Mate — +15/+10/+10/+10/+15/+15/+10/+5/+10/+15 (CC→Soc) — `donnee-vo`
- `CCF 04 l.102-112` **[gabarit·neuf]** Corsair — CC+10 CT+5 F+5 E+5 I+10 Ag+5 Dex+5 FM+5 Soc+5 ; Maniement de deux armes, In-fighter, Sea Legs — `donnee-vo` (ToS 17 : CC+10 CT+5 F+5 I+10 Ag+10 FM+10)
- `CCF 04 l.117-126` **[gabarit·neuf]** Ship's Crew — compétences +5/+10, Old Salt, Pilot, Sea Legs, Strong Swimmer — `donnee-vo` (le livre imprime la ligne de l'Elfe noir et range les Compétences en Traits, p. 7)
- `CCF 04 l.131-141` **[gabarit·neuf]** Oarsman — F+10 E+5 Soc+5 ; Résistance +15, Ramer +20 — `donnee-vo`
- `CCF 04 l.143-176` **[gabarit·neuf]** Lookout — Perception +15, Fuite !, Old Salt, Sea Legs ; I+10 Ag+5 Dex+5 — `donnee-vo` (p. 7)
- `CCF 04 l.147-156` **[gabarit·neuf]** Beastmaster — CC+5 CT+10 I+5 Ag+5 Int+5 FM+5 ; Affinité avec les animaux, Claquer le fouet — `donnee-vo` (p. 7)
- `CCF 04 l.158-168` **[gabarit·neuf]** Druchii Sorceress — compétences, talents, 5 sorts mineurs + 7 ; CC+5 I+10 Ag+5 Dex+5 Int+20 FM+20 Soc+10 — `donnee-vo` (p. 7 ; ToS 17 : I+10 Int+15 FM+15 Soc+10)
- Aucun de ces gabarits n'est dans `creatureTemplates.json` (VÉRIFIÉ par libellés).
- `CCF 04 l.81-82` **[objet·neuf]** Sea Dragon Cloak — +2 PA Corps, défaut Partiel ; se désagrège en 1 semaine sans enduit — `donnee-vo` (VÉRIFIÉ absent de `trappings.json` ; repris ToS 20)

##### Magie noire (CCF 05)
- `CCF 05 l.10` **[règle·neuf]** Attribut du Domaine de la Magie noire — DR ≥ NI+3 : 2 × DR touches au Corps, Dégâts = NI, ignore l'armure — `systeme-manquant` (VÉRIFIÉ : aucun domaine dans `domains.json` hormis `dhar` ; `magie-noire` n'y est qu'une spécialisation de compétence et de talent)
- `CCF 05 l.14-23` **[sort·neuf]** Arnzipal's Black Horror — NI 13, FM m, zone BFM m, BFM rounds ; Force -10 sinon 3 Blessures ; maladresse = Destin ou mort ; vortex 1d10+5 m — `donnee-vo` (repris ToS 28) (p. 8)
- `CCF 05 l.19-30` **[sort·neuf]** Shroud of Despair — NI 8, zone BFM ; 1 Exténué par DR ; Calme +0 sinon Brisé — `donnee-vo` (homonyme évoqué sans profil dans `Winds of Magic/13 l.34`)
- `CCF 05 l.25-28` **[sort·neuf]** Doombolt — NI 7, FM m, projectile Dégâts +8, +4 sur Langue (Magick) -20 optionnel, échec = Incantation imparfaite majeure — `donnee-vo` (ToS 28 : Savoir (Magie) +0)
- `CCF 05 l.32-37` **[sort·neuf]** Word of Pain — NI 7, zone BFM ; Calme -10 moins DR d'incantation, sinon malus aux Tests de mêlée et de tir — `donnee-vo` (ToS 28 : Résistance ou Calme, tous les Tests)

##### Navire, équipage, PNJ (CCF 06-11)
- `CCF 07 l.8-13` **[navire·neuf]** Ravenship — équipage 65, voile M10 (18), rames 4 (30), Man +1 DR, Taille 50, E75 B180, port 350, Armoured, Flying Jib — `donnee-vo` (VÉRIFIÉ absent de `vehicles.json` ; mêmes valeurs en ToS)
- `CCF 07 l.10` **[arme]** Reaper (baliste de navire) — profil Sea of Claws p.100 + Salve (6) — `donnee-vo` (sonde `faucheur|reaper` : aucune arme) ; profil hors de ce livre
- `CCF 07 l.16-31` uniforme, tactique ; `06 l.8-27` équipage de 41 Elfes et 30 esclaves ; `07 l.33-34` accroche — récit / `scenario`
- `CCF 08 l.17-27` **[PNJ]** Aheth Flariel — M5 65/60/40/40/75/65/50/50/60/50 B18 — `scenario`
- `CCF 09 l.17-35` **[PNJ]** Rakaria Dran — M5 45/40/30/30/60/45/45/60/65/40 B15 ; sorts mineurs, Arcanes, Ombres, Magie noire — `scenario` ; « Magic Sense », « Schemer » : talents `present` (SUPPOSÉ) ; « Reikspiel @@ » imprimé par le livre (p. 12)
- `CCF 10 l.15-25` **[PNJ]** Corvian Sabeth — M5 45/50/30/30/55/45/40/45/45/30 B13 ; À distance (Fouet) +5 (6) — `scenario`
- `CCF 10 l.27-28` **[créature]** chiens de guerre elfes : Chien LDB + Taille (Moyenne), Pisteur, Dressé — `present` (profil Chien ; SUPPOSÉ)
- `CCF 11 l.10-21` **[PNJ]** Cynwra — M4 30/30/40/35/30/30/30/30/30/35 B13 ; Préjugé (Elfes), Arme +6 — `scenario`
- `CCF 08 l.29-30`, `09 l.37-38` accroches (assassin, colporteur) — `scenario`

##### Rencontres (CCF 12-15)
- `CCF 12-14` récit : chasseurs de reliques (25 pièces d'or, +5 CO), jeux sur le pont (3 épreuves, mandragore LDB), raid (village de 75 habitants au plus) — `scenario`
- `CCF 15 l.5-105` rappels de traits et talents — `present` (LDB, non resaisis)

#### EW — The Emperor's Wrath (31 p., 2022)
Aventure : Altdorf → Kutenholz (63 milles) → marais du Furdienst (frontière Reikland-Middenland, au nord du Reik) → Schattenlas ; en jeu : environ deux semaines (1 à 3 jours de route, 2 de forêt, jusqu'à 5 de marais, 14 h vers Schattenlas, déduit) ; niveau : ouvert, aventuriers aguerris préférés (surtout après _L'Ennemi Intérieur_), sans XP chiffré.
Références : `EW 01` = `01 - The Emperor's Wrath.md`, `EW 02` = `02 - APPENDIX- STEAM TANK RULES.md`.

##### Aventure (EW 01)
- `EW 01 l.73-92` récit ; `l.93-148` **[table]** les 8 tanks restants sur 12 (nom, configuration, commandant, état) — `donnee-vo` de décor (p. 5)
- `EW 01 l.150-203` accroche, Kutenholz (`Wolf's Head`, 2 CO par PJ) — `scenario`
- `EW 01 l.205-228` **[règle locale]** piste : Test étendu 8 DR, 1 par jour, 5 jours ; 4 dangers (Résistance +40, Esquive ou Perception +0, Orientation +20, Survie +0) — `scenario`
- `EW 01 l.249-301` **[règle locale]** désembourbement : 7 manœuvres, bonus +2 à +20 au Test de Conduite — `scenario`
- `EW 01 l.349-360` **[PNJ]** Lena von Zeppel — M4 CC34 CT48 F32 E41 I41 Ag35 Dex35 Int52 FM37 Soc36 B12 — `scenario`
- `EW 01 l.362-373` **[PNJ/profil]** mécaniciens de tank (Alp, Ingrid, Alrick), Argent 2 — M4 30/40/30/30/35/30/35/45/30/30 B12 ; compétences, 4 talents — `donnee-vo` (équipage de tank, réutilisable ; les personnes : `scenario`)
- `EW 01 l.375-392` **[PNJ]** Alberta Tavella — M4 50/40/34/40/33/33/34/31/40/34 B15 — `scenario`
- `EW 01 l.395-425` **[règle locale]** assaut par vagues (Zombies LDB + Infecté, Parasité, Foulée, Territorial) ; Conduite -30 pour dégager — `scenario`
- `EW 01 l.427-442` **[créature·neuf]** Bog Liche — M4 35/35/25/55/25/20/25/30/45/20 B16 ; Souffle 1 (Poison), Corruption (Mineure), Peur 3, Lanceur de sorts (Nécromancie), Arme +6 ; sorts Marsh Lights, Sounds, Bolt, Entangle — `donnee-vo` (VÉRIFIÉ absent : sonde `liche` dans `creatures.json`)
- `EW 01 l.444-457` **[créature·neuf]** Bog Mummy — M4 CC35 CT– F25 E50 I5 Ag10 Dex15 B14 ; Armure 2, Souffle 1 (Poison), Fabriqué, Peur 3, Arme +6 — `donnee-vo` (homonyme distinct `creatures.json#momies`, bestiaire non officiel, E55 B27)
- `EW 01 l.466` **[règle]** tutorat : 1 Augmentation gratuite de Métier (Ingénierie) ou Projectiles (Ingénierie) — `scenario`
- `EW 01 l.470-473` fièvre des marais, sans profil — `scenario`
- `EW 01 l.492-557` **[lieu]** Schattenlas : 54 habitants, jetée à 80 m, canon + 32 mercenaires (16 présents) ; approches (Conduite +20 ×6, étendu 10 DR) — `scenario` (absent de `src/data`)
- `EW 01 l.563-574` **[profil]** Mercenaries, Argent 3 — M4 50/40/35/40/30/30/30/30/40/30 B15 ; Exercice, Né guerrier — `donnee-vo` (soldats génériques d'une compagnie ; voisin `creatures.json#soldat-mercenaire-aguerri`, non comparé)
- `EW 01 l.588-600` **[PNJ]** Matthias Haile — M4 60/52/42/45/53/35/35/48/40/45 B16 — `scenario`

##### Règles du tank à vapeur (EW 02)
Sous-système entier : `systeme-manquant` (VÉRIFIÉ : `git grep -i "tank à vapeur|char à vapeur|steam tank"` sur `src docs projets` sans résultat ; `vehicles.json` sans entrée ; Aux Armes et les VF n'en parlent que dans le récit). Voisin à étendre : `steam-breakdown.json` (Panne de vapeur des navires, MDG p.99).
- `EW 02 l.13-31` **[véhicule·neuf]** Capacité 5 dedans + 5 dessus (4 + 6 sans tourelle), 2 Enc dedans, 50 dessus ; trois postes, 1 usage par round, changer de poste = Mouvement — `systeme-manquant`
- `EW 02 l.33-40` **[règle]** voyage : M4, 12 h puis Ingénierie +0 ; ×5 au plus, +0 à -30 selon M — `systeme-manquant`
- `EW 02 l.42-73` **[table]** Mishaps d100 : 01-24 Out of Control, 25-49 Leaking Steam, 50-74 Overheating, 75-94 Weapon Disabled, 95-99 Immobilised, 00 Meltdown (+d10, Meltdown +2d10) — `systeme-manquant`
- `EW 02 l.78-102` **[règle]** Points de vapeur, pression maximale 10 ; chaudière : +0 pour monter, +20 pour baisser — `systeme-manquant`
- `EW 02 l.104-115` **[règle]** 1 point = 3 m avant (2 m arrière), pivot 45° ; écrasement Conduite/Esquive, Dégâts +10, taille Monstrueuse — `systeme-manquant`
- `EW 02 l.119-127, 136` **[règle]** arme principale 4 points, tourelle 2 ; écoutille, couvert lourd -30 — `systeme-manquant`
- `EW 02 l.224-254` **[règle/véhicule]** Terreur 1, E80 (BE 8), B80, pas de localisation, Mishap à 20 B ou Critique ; visée -20 (roues, arme, chaudière, accès) ; réparation 1d10+DR par heure ; Enc 450 remorqué — `systeme-manquant`
- `EW 02 l.256-324` **[modifications]** éperon (E+10, Dégâts +12), canons pivotants, Bazalgette gun-ring (arquebuse + Explosion 2, Percutante, Répétition 2, Recharge 12), sans tourelle, plateforme de combat (+20, -30), toit ouvert (E et B -20), évent d'urgence (d10, 3 m), chaudière additionnelle (Pression +5, M -50 %), autodestruction — `systeme-manquant`

##### Armes et munitions (EW 02)
- `l.140-141` **[arme]** Steam-Powered Cannon (medium) — 100 CO, Enc 45, Exotique, 120, +12, Poudre, Dangereuse, Recharge 6, Équipe 2 — `variante:siege-engines.json#canon-moyen` (Enc 50, portée 75, +14, équipe 3)
- `l.142-143` **[arme]** Mortar — 50 CO, Enc 45, 160, Poudre, Recharge 4, Équipe 2 — `variante:siege-engines.json#mortier` (Enc 50, portée 100, équipe 3)
- `l.144-145` **[arme]** Swivel Gun — 20 CO, Enc 5, Rare, 60, +14, Poudre, Dangereuse, Recharge 4 — `variante:siege-engines.json#pierrier` (portée 30, Recharge 4) (p. 24)
- `l.146, 182` **[arme·neuf]** Steam Gun — 50 CO, Enc 10, Exotique, 20, +6, Dangereuse, Explosion 5 ; zone 5 m et ligne, ignore l'armure — `donnee-vo` (p. 24)
- `l.147-148, 173` **[arme]** Helblaster Tri-Gun — 500 CO, Enc 75, 130, +9, Poudre, Dangereuse, Recharge 4, Salve 3 — `variante:siege-engines.json#canon-a-repetition-feu-d-enfer` (Enc 85, portée 100, +10, Salve 9, équipe 3)
- `l.154-170` **[munition]** boulet 8/– (Explosion +2, Dévastatrice), mitraille 6/6 (-5, Dispersion +5), bombe 3 CO (+12, Explosion +5, Dangereuse, Percutante, p. 25), incendiaire 1 CO, balles de pierrier 2/2 (+1, Empaleuse, Perforante, Dispersion +3), grenaille 2/2, boulet de tri-gun 8/– — `present:trappings.json#boulet-et-poudre`, `#mitraille-et-poudre`, `#bombe-de-mortier`, `#bombe-incendiaire-mortier` (MDG p.106 ; valeurs SUPPOSÉES identiques, seule la mitraille -5 vérifiée)
- `l.184-203` **[qualité·republie]** Crewed et table d'équipage réduit — `present` (`arme-d-equipe`, Aux Armes ; table non comparée : SUPPOSÉ)
- `l.205-222` **[qualité·republie]** Salvo — `present:qualities.json#salve` ; table de raté d'artillerie à salve (d10) : non comparée

#### TNP — The Night Parade (pages PDF 3-21)
Cadre (supplément d'adversaires) : bande de morts-vivants errante du Vorbergland (Montagnes Grises ↔ Reikwald) ; durée non annoncée ; niveau : rencontres « Easy / Medium / Hard ».
Référence : `TNP` = `The Night Parade/02 - The Night Parade.md`.
Aucun gabarit, PNJ ou objet de ce livre n'est saisi (VÉRIFIÉ : sondes `liche|revenant|charnier|monture|putréf|mort` sur `creatureTemplates.json`, `creatures.json`, `vehicles.json`).

##### Gabarits (tous `donnee-vo`, gabarits sur Squelette/Zombie/monture)
- `TNP l.1-109` récit (Incunabule).
- `l.111-127` **[gabarit·neuf]** Mass Grave Dead — CT 0, F+20, E+20, Ag -5, Dex -5 ; Corrompu (1), Insensible à la douleur, Stupide, Nuée ; opt. Bestial, Régénération, Taille (Grande), Territorial — `donnee-vo`
- `l.117-144` **[gabarit·neuf]** Liche Lord — CC+20 CT+20 E+20 I+30 Dex+10 Int+65 FM+70 Soc+20 ; sorts 4 mineurs, 8 Arcanes/Mort, 3 Nécromancie ; sans Fabriqué — `donnee-vo`
- `l.129-159` **[gabarit·neuf]** Liche Corpsemaster — CC+10 CT+20 E+10 I+15 Int+40 FM+45 Soc+10 ; sorts 3 + 2 + 1 — `donnee-vo`
- `l.161-170` **[gabarit·neuf]** Wight — CC+15 CT+10 F+10 E+15 I+10 Int+10 FM+10 Soc+10 — `donnee-vo` (voisin `creatures.json#chevalier-mort-vivant-revenant`, profil fixe Zoo impérial)
- `l.182-186` talents Vigilance, Exercice, Menaçant, Robuste ; mailles, arme et bouclier — gabarit Wight (p. 9)
- `l.188-209` **[gabarit·neuf]** Wight Champion — CC+30 CT+20 F+20 E+25 I+20 Int+30 FM+40 Soc+30 — `donnee-vo`
- `l.177-198` Basic Skeleton, Basic Zombie — `present:creatures.json#squelette`, `#zombie` (VÉRIFIÉ : mêmes caractéristiques)
- `l.211-229` **[gabarit·neuf]** Skeletal Steed — CC/CT -10, I/Ag -10 (p. 10), Int/FM/Soc 0 ; Armure 2, Fabriqué, Peur 2, Instable… — `donnee-vo` (voisin `creatures.json#destrier-squelettique`, profil fixe non officiel)
- `l.231-244` **[gabarit·neuf]** Rotting Mount — M-1, CC moitié, I -25, Ag -20 (p. 10), Int/FM/Soc 0 — `donnee-vo` (voisin `#monture-decharne`)
- `l.212` compétences Chevaucher (monture pourrie, squelettique, charrette) — `scenario`

##### Créatures, objets, règles
- `l.498-510` **[créature·neuf]** Corpse Cart — M4 CC20 CT– F40 E50 I5 Ag10 Dex10 B36 ; `l.529` Armure 3, Fabriqué, Constricteur, Corrompu (2), Coriace, Peur 3, Se cabrer, Taille (Grande), 5 × membres +7 ; opt. Brasero, Malade, Parasité, Dressé (Monture) — `donnee-vo` (VÉRIFIÉ absent)
- `l.512-517` **[règle·neuf]** Vigor Mortis — morts-vivants à « 8 » (unité non imprimée) non soumis à Instable ; Nécromancie +20 — `donnee-vo` (p. 19)
- `l.519-522` **[objet·neuf]** Balefire Brazier — Savoir (Magie) -20 à « 8 », remplace le bonus de Nécromancie — `donnee-vo`
- `l.348` **[arme]** Barrow Blade — épée bâtarde, magique — `scenario`

##### PNJ et bande (`scenario`)
- `l.299-321` Old Jasper — M4 25/25/30/40/20/10/15/40/45/10 B15 ; Dart, Drain, Marsh Lights, Aethyric Armour, Terrifying, Reanimate
- `l.338-348` Mheava (Wight Champion) — M4 55/45/50/55/40/20/25/30/40/30 B19 ; Arme +10
- `l.374-385` The Herald (Wight) — M4 40/35/40/45/30/20/25/10/10/10 B13 ; Arme +8
- `l.387-392` Charnel Chorus — M4 CC25 F40 E45 I20 Ag15 Dex25 B15 ; Corrompu (1), Régénération, Nuée, Arme +7 — `scenario` (seul exemple chiffré de Mass Grave Dead squelette)
- `l.246-297`, `l.423-495` **[table]** composition de la parade (trois rencontres) — `scenario` ; renvoie à Loup funeste (`present:creatures.json#loup-funeste`) et Demigriffon zombie (dérivé de `#demigriffon`)
- `l.394-421`, `l.531-547` accroches — récit

#### WBM — The Warband of Bayl of Many Eyes (pages PDF 2-20)
Cadre (supplément d'adversaires) : bande de Sarls de Nurgle en route du Pays des Trolls vers les Terres du Sud, par le Kislev et l'est de l'Empire ; durée non annoncée ; niveau : rencontres « Easy / Medium / Hard ».
Références : `WBM NN` = fichier `NN - *.md` du livre.

##### Incunabule, gabarits (WBM 03-06)
- `WBM 03`, `04 l.6-90` récit (Goresqualor, Lothar Bubonicus).
- `WBM 05 l.6-16` **[créature·republie]** Basic Chaos Warrior of Nurgle — M4 55/30/45/55/45/55/30/35/55/25 B19 ; Armure 5, Champion, Corruption (Mineure), Vérole urticante, Perturbant, Arme +8 — `present:creatures.json#guerrier-du-chaos` + `traits.json#marque-de-nurgle` (VÉRIFIÉ : mêmes valeurs, Endurance +10)
- `05 l.18-31` **[gabarit·neuf]** Chosen — CC+10 F+5 E+5 I+10 ; Réflexes de combat, Résolu ; harnois — `donnee-vo` (VÉRIFIÉ : aucun gabarit du Chaos dans `creatureTemplates.json`)
- `05 l.33-46` **[gabarit·neuf]** Chaos Knight — CC+10 F+5 I+5 Ag+10 — `donnee-vo`
- `05 l.48-75` **[gabarit·neuf]** Forsaken — CC-15 CT-30 I-10 Ag-10 Int-20 FM+15 Soc-20 ; Sans peur, Frénésie, Implacable ; « Beweaponed Extremities » = Coup-de-poing — `donnee-vo`
- `05 l.79-91` **[gabarit·neuf]** Exalted Hero — +25/+10/+15/+15/+25/+20/+10/+25/+10 (colonnes à relire au PDF) ; 6 talents — `donnee-vo` (mêmes bonus que `creatureTemplates.json#chef`, gabarit peaux-vertes)
- `05 l.93-107` **[gabarit·neuf]** Chaos Lord — CC+35 CT+10 F+25 E+30 I+30 Ag+25 Int+15 FM+35 Soc+15 — `donnee-vo`
- `05 l.109-113` **[règle]** domaines des sorciers du Chaos ; l'Armure du Chaos ne gêne pas l'incantation — `donnee-vo` (sonde de la règle d'armure non faite : SUPPOSÉ)
- `05 l.115-129` **[gabarit·neuf]** Chaos Sorcerer — bonus +10 +15 +10 +20 +20 +10 (colonnes perdues) ; 3 mineurs, 6 Arcanes — `donnee-vo` (voisin `creatures.json#sorcier-du-chaos`, profil fixe non officiel)
- `05 l.131-147` **[gabarit·neuf]** Chaos Sorcerer Lord — CC+10 F+5 E+15 I+20 Ag+15 Dex+20 Int+35 FM+30 Soc+10 ; 6 + 12 sorts — `donnee-vo`
- `05 l.51-60` **[créature·neuf]** Chaos Steed — M8 CC35 CT– F55 E35 I31 Ag30 Dex– Int15 FM15 Soc10 B24 ; Taille (Grande), Foulée, Dressé (Guerre), Arme +8 — `donnee-vo` (VÉRIFIÉ absent de `creatures.json`)
- `06 l.16-19` **[trait·republie]** Mark of Nurgle — E+10, Savoir-vivre, Animosité (Tzeentch), 10 talents achetables — `present:traits.json#marque-de-nurgle` (CRB p.359 ; liste des talents non comparée en entier)

##### Bande, rencontres (WBM 07-10)
- `07 l.6-30` **[table]** effectifs (16 Chevaliers, 60 Guerriers, 20 Élus) ; tactique — `scenario`
- `07 l.40-52` **[PNJ]** Bayl — M4 80/40/65/75/70/75/30/50/80/40 B28 ; mutation « Eye-Flies » (Sens aiguisé, Sixième sens, Perception +20) — `scenario`
- `07 l.62-76` **[PNJ]** Dónalegur — M3, mêmes caractéristiques que Bayl, B28 ; Tentacules, jambe amputée (M-1, pas d'Esquive) — `scenario`
- `07 l.84-94` **[PNJ]** Ryðklumpur — M4 65/30/50/60/55/55/30/35/60/25 B23 — `scenario`
- `07 l.104-114` **[PNJ]** Tannpína — M3 65/30/55/65/55/55/30/35/60/25 B23 ; Cornes +5 — `scenario`
- `08 l.6-25`, `06 l.5-14` intrigue (Clan Moulder, Skrolk, Vérole urticante) — récit
- `09 l.14-59` **[table]** trois rencontres ; Test Langue (Bataille) -30 pour les cornes — `scenario`
- `10 l.8-47` rappels de traits et talents — `present` (LDB, non resaisis)

### Défauts d'extraction
- `SK 03 l.254-273` légende de carte mêlée (chiffres isolés) ; `l.232-241` encadré Rattled intercalé entre le tableau des Squelettes et leurs Traits (`l.241`) ; `l.189` « Holgaur » ; `l.486-488` lignes de PX et de récit interverties. `Something Knocking/01` : titre de couverture mêlé (« Slaughter of Spittlefeld »).
- `CQF 07 l.118` « HOLGAUR » (VF).
- SOM imprime « page @@ » (p. 5) et coiffe « Tired and Hungry » les talents d'Anthea (p. 18).
- CET imprime « page @@ » (p. 18) ; `TT 04` non relu pour défauts.
- CCF imprime les caractéristiques de l'Elfe noir dans le gabarit Ship's Crew (p. 7) et « Reikspiel @@ » (p. 12).
- EW : l'exemple de la qualité Crewed (p. 26) prête au canon à vapeur Crewed 4 et Recharge 8, la table (p. 24) porte Crewed 2 et Reload 6.
- TNP imprime « within 8 » sans unité (p. 19).
- `WBM 05 l.83`, `l.119` bonus en ligne de texte sans colonnes ; `l.62-75` Forsaken après Chaos Steed ; `07 l.19` phrase de tactique sous Battlecry ; `09 l.12` « 0 4 ».

### Non vérifié
- WBM : aucun PDF, ses valeurs « à relire au PDF » restent telles quelles.
- CQF : `00`-`06` parcourus en tête seulement ; `07`-`09` comparés (le récit de `07`/`08` filtré aux lignes chiffrées pour la partie 1).
- `Temple of Spite` : seuls les passages recoupant CCF (sorts, cape, ravenship, gabarits capitaine/corsaire/sorcière) ; pas d'inventaire.
- `Tribes and Tribulations/04` lu en entier ; le reste de TT non relu, hors gabarits de `03` cités.
- Valeurs `present` non comparées une à une : munitions MDG p.106, table d'équipage, `gobelin-des-forets`, liste de talents de la Marque de Nurgle.
- Doublons possibles chez d'autres lots (Temple of Spite, Winds of Magic, Sea of Claws) non recherchés au-delà des sondes citées.

## Inventaire VO — Ubersreik Adventures III (AU3), lot `ubersreik-3` (MyEdO/game#7469)

### En tête

- **Disposition proposée : scénario seul.** 4 aventures et 1 chapitre d'histoire de la ville ; aucune carrière, compétence, talent, trait, sort, miracle ni créature d'un type neuf, hormis le Pestigor.
- **Apport en données (petit)** : maladie Vérole des goules (Ghoulpox), poison soporifique Schlaff, profil Pestigor.
- **Systèmes manquants : aucun.**
- **Pourriture de Nurgle (#3040)** : AU3 la décrit (`AU3 07 l.1065-1097`). Elle est **aussi en VF** : `Source/Warhammer v4 - 4.0 Le Rat Cornu Compagnon/65 - L'avenement des Pesticrates Putrides.md` l.55-84 (LRCC, livre du registre). Le constat du ticket (« la VF la nomme sans la définir ») est faux. Seul écart lu : AU3 ajoute « Festering Frolic » à la ligne Difficile (-10) de la table d'exposition. Le manque est au schéma des maladies (`raw.manifest.json` `4e/maladies#maladie-type`), pas à la source.
- **Lecture** : fichiers 01 à 08 (3 483 lignes, plus l’index de 10 lignes), lus jusqu’au bout.

#### Aventures : lieu, durée de jeu annoncée, niveau conseillé

| Aventure (fichier) | Lieu | Durée de jeu annoncée | Niveau conseillé |
|---|---|---|---|
| An Eye for an Eye (05) | Grunewald Lodge, manoir en forêt au nord d'Ubersreik | aucune (l'enquête commence au « jour deux » ; XP « à chaque session ») | aucun |
| Mutiny and the Beast (06) | Geissbach, village du Reikwald, route Bögenhafen-Ubersreik | aucune | aucun |
| Horror of Hugeldal (07) | Hugeldal, ville minière à 12 milles d'Ubersreik | aucune (« short investigative adventure », l.7) | aucun |
| Mirror of Desire (08) | ville d'Ubersreik | aucune (« open-ended », l.7) | aucun |

Le chapitre 04, *A Tragic Tale of Upheaval*, n'est pas une aventure : chronologie d'Ubersreik 2509-2516, rumeurs et amorces.

### Entités par chapitre

#### 01-03 - Titre, crédits, sommaire
Aucune entité.

#### 04 - A Tragic Tale of Upheaval (p.4-16)
- `AU3 04 l.1-350` **[récit·neuf]** Chronologie, maisons nobles (Bruner, Karstadt, Holzenauer, Saponatheim, Aschaffenberg), 4 séries de rumeurs, amorces (Four and Twenty Code Words, Dov'è il Graf, Get the Message…), aucune valeur chiffrée — `scenario`

#### 05 - An Eye for an Eye (p.17-37)
Récit : histoire du manoir et de la secte, une ligne.
- `AU3 05 l.161-175` **[PNJ·neuf]** Lord Rickard Aschaffenberg, Noble (Or 3), M4 CC57 CT32 F60 E61 I44 Ag24 Dex43 Int46 FM61 Soc51 B30 — `scenario`
- `AU3 05 l.177-193` **[PNJ·neuf]** Gregor Piersson, intendant et magus, sorts Acquiescence / Arrow Shield / Drop / Entangle — `scenario`
- `AU3 05 l.193` **[sort·republie]** Acquiescence — `present:spells.json#consentement`
- `AU3 05 l.193` **[sort·republie]** Arrow Shield — `present:spells.json#bouclier-anti-fleches`
- `AU3 05 l.193` **[sort·republie]** Drop — `present:spells.json#chute`
- `AU3 05 l.193` **[sort·republie]** Entangle — `present:spells.json#enchevetrement`
- `AU3 05 l.217-232` **[règle/poison·neuf]** Schlaff : Test Difficile (-20) de Résistance sinon 1 Exténué par dose ; soin = quelques jours d'alitement ; diagnostic Savoir (Médecine) Difficile (-20) ; plante gortsiete (l.411) — `donnee-vo` (sonde `schlaff|schlaf` sur `src/data` : seul `schlafenkraut`, herbe distincte). Même plante que le *kurts* VF (`Source/Warhammer v4 - Nuit de Sang/06 …` l.100-105, valeurs différentes : 1 dose Exténué, 2 Inconscient), lui non saisi.
- `AU3 05 l.277-299` **[PNJ·neuf]** Olver Kreel, chasseur (Bronze 4) — `scenario`
- `AU3 05 l.300-309` **[créature·republie]** Hounds (molosses tiléens), M4 CC25 F20 E20 I35 Ag30 Int15 FM10 Soc25 B7, Nerveux, Dressé (Dompté, Rapporteur/Drive), Foulée, Arme +5 — `variante:creatures.json#chien` (Soc 25 contre 15, B 7 contre 5)
- `AU3 05 l.313-328` **[PNJ·neuf]** Gardes de Grunewald (Argent 2), 35/30/30/30/30/30/30/30/35/35 B12, Armure 1, Hallebarde +7 — `variante:creatures.json#jeune-recrue-de-la-garde-du-village` (profil différent)
- `AU3 05 l.353-371` **[PNJ·neuf]** Otto Brandt, érudit — `scenario`
- `AU3 05 l.334-350` **[objet·neuf]** *Libram Libris Bestiis Chaotis* et *De Natura Daemonium* (sans effet chiffré) — `scenario`
- `AU3 05 l.377-387` **[objet·neuf]** Tableau à l'œil : Test Complexe (-10) de Résistance à chaque regard ; toile indestructible — `scenario`
- `AU3 05 l.425-443` **[PNJ·neuf]** Catherine Haus, cuisinière — `scenario`
- `AU3 05 l.478-515` **[rituel·neuf]** Invocation en 6 tours, +1 tour par cultiste engagé ; sortie : Test Résistance -10, -20 sous Schlaff — `scenario`
- `AU3 05 l.516-536` **[créature·neuf]** Daemonette (affaiblie), M4 CC40 CT25 F20 E15 I35 Ag40 Dex15 Int30 FM60 Soc20 B12 — `variante:creatures.json#demonette-de-slaanesh` (toutes les Caractéristiques et B abaissés)

#### 06 - Mutiny and the Beast (p.38-68)
Récit : histoire de la tribu du Reikwald et de Drachenfels, une ligne.
- `AU3 06 l.112-124` **[PNJ·neuf]** Chakk Garglegutz, chef gobelin des forêts, B16, armure de carapace d'araignée 3, flèches → Empoisonné sur échec Intermédiaire (+0) — `scenario`
- `AU3 06 l.125-131` **[créature·republie]** Forest Goblin, 4/25/35/30/30/20/35/30/30/20/20 B11, Armure 1, Arme +7, arc +7 (portée 25) — `variante:creatures.json#gobelin-des-forets` (Caractéristiques identiques ; AU3 : Infecté, Arme +7, arc +7 ; catalogue : sans Infecté, Arme +6, À distance +5 portée 20, Venin)
- `AU3 06 l.132-171` **[table·neuf]** Forces de Snarlash selon le score de mutinerie — `scenario`
- `AU3 06 l.198-224` **[lieu·neuf]** The Halfway House : chambre double 6/-, simple 4/-, salle commune 1/- ; carte l.356-367 (bière 4d, potée 1/-, mouton 1/3, tourte 2/-, vin 10d, vins fins 1/6 et 1/10, brandy 2/-, chambre privée 12/-, en contradiction avec 4/-) — `scenario`
- `AU3 06 l.235-250` **[PNJ·neuf]** Villageois de Geissbach (Bronze 3), 30/30/35/35/30/35/30/30/30/35 B12 — `variante:creatures.json#jeune-villageois` (Soc 35 contre 30)
- `AU3 06 l.251-275` **[PNJ·neuf]** Hans Swartz, ancien du village — `scenario`
- `AU3 06 l.276-296` **[PNJ·neuf]** Jurgen Horst, aubergiste (Argent 1), 4/30/30/40/40/30/35/40/35/30/30 B12 (p. 49) — `scenario`
- `AU3 06 l.297-309` **[PNJ·neuf]** Ralf Strauss et personnel de l'auberge, sans profil — `scenario`
- `AU3 06 l.310-327, 624-638` **[règle·neuf]** Suivi de la lutte de pouvoir Hans/Jurgen (points) — `scenario`
- `AU3 06 l.380-410` **[PNJ·neuf]** Jost Uberlaufer — `scenario`
- `AU3 06 l.411-433` **[PNJ·neuf]** Brandt Heiselstein et Rudd Helburg, patrouilleurs, 35/35/30/35/35/30/30/30/35/35 B12 — `variante:creatures.json#patrouilleur-rural` (profil différent)
- `AU3 06 l.441-459` **[PNJ·neuf]** Heidi Gant, charlatane — `scenario`
- `AU3 06 l.460-476` **[PNJ·neuf]** Borgun Foambeard, brasseur nain — `scenario`
- `AU3 06 l.558-592` **[objet·neuf]** Faux basilic empaillé (Perception Complexe -10) — `scenario`
- `AU3 06 l.679-731, 782-788` **[véhicule·neuf]** Engin de siège de Snarlash : béliers = Hallebarde, +1 DR, Lente ; escalade des pieux Difficile (-20) sinon Dégâts 3 ; M4 puis 6 — `scenario`
- `AU3 06 l.732-741` **[créature·republie]** Snotling — `present:creatures.json#snotling`
- `AU3 06 l.789-803` **[PNJ·neuf]** Snarlash, vieil orque, masque de fer (Peur 2) — `scenario`
- `AU3 06 l.804-822` **[PNJ·neuf]** Gitrip, garde du corps orque, M4 CC55 CT30 F55 E55 I35 Ag35 Dex20 Int25 FM35 Soc20 B18 — `scenario`

#### 07 - Horror of Hugeldal (p.69-102)
Récit : contexte, dialogues, histoire de Hugeldal, une ligne.
- `AU3 07 l.127-137` **[PNJ·neuf]** Bandits (Bronze 2), 35/38/35/35/30/30/30/27/30/30 B12 — `variante:creatures.json#jeune-brigand` (profil différent)
- `AU3 07 l.138-155` **[PNJ·neuf]** Tarwin et Albrecht Fleischer — `scenario`
- `AU3 07 l.176-182` **[miracle·republie]** Blessing of Tenacity — `present:spells.json#benediction-de-tenacite`
- `AU3 07 l.176-182` **[miracle·republie]** Shallya's Tears — `present:spells.json#larmes-de-shallya`
- `AU3 07 l.235-241` **[objet/piège·republie]** Chausse-trappes et fil : Perception Complexe (-10) ou -20 ; Athlétisme Intermédiaire sinon 1d10 Blessures modifiées par PA et E — `present:trappings.json#chausse-trappes` (règle de dégâts non comparée)
- `AU3 07 l.245-277` **[lieu·neuf]** Hugeldal : 500 habitants puis moins de 180 ; Ghoulpox ≈ 100 morts — `scenario`
- `AU3 07 l.269-277` **[maladie·republie]** Itching Pox (asile à 3d, Résistance Facile +40) — `present:maladies.json#verole-urticante`
- `AU3 07 l.316-363` **[PNJ·neuf]** Herman Vorst et Osk Hessel, gardes, 1 Exténué — `scenario`
- `AU3 07 l.365-388` **[PNJ·neuf]** Gardes du manoir Jungfreud (Argent 2), 45/35/35/42/45/40/30/35/35/30 B14, Armure 2 — `donnee-vo` (garde de maison noble ; sonde des seuls profils `gardes` cités plus haut : valeurs distinctes, non exhaustive)
- `AU3 07 l.389-427` **[PNJ·neuf]** Lady Agnetha von Jungfreud — `scenario`
- `AU3 07 l.428-436` **[objet·neuf]** Fiole de teinture grise (magie noire, accoutumance) — `scenario`
- `AU3 07 l.437-487` **[PNJ·neuf]** Bernd Ensslin, aubergiste ; repas 2 à 10/-, chambre 6/- — `scenario`
- `AU3 07 l.488-514` **[lieu·neuf]** Puits, Jardin de Morr, Jorgen Lauengram — `scenario`
- `AU3 07 l.515-548` **[table·neuf]** Rumeurs du camp strigany (Ragot par DR) — `scenario`
- `AU3 07 l.549-579` **[PNJ·neuf]** Klaus Manchdor, chasseur de primes (oreilles à 5d) — `scenario`
- `AU3 07 l.580-607` **[PNJ·neuf]** Hans Bauer, Heidi Cranmer — `scenario`
- `AU3 07 l.608-639` **[PNJ·neuf]** Kurt Henning, prêtre de Verena — `scenario`
- `AU3 07 l.640-671` **[PNJ·neuf]** Thorsten Wulfgardt, ingénieur, pistolet à répétition (12 coups) — `scenario` (arme : `present:trappings.json#pistolet-a-repetition`)
- `AU3 07 l.672-690` **[PNJ·neuf]** Hugeldal Watchman (Argent 2), profil des gardes de Grunewald — `variante:creatures.json#jeune-recrue-de-la-garde-du-village`
- `AU3 07 l.718-740` **[PNJ·neuf]** Doktor Wilhelm Vorsatz — `scenario`
- `AU3 07 l.774-778` **[objet·neuf]** Miasme enchanté : Aveuglé, Résistance Accessible (+20) sinon Convulsions d10 tours ; 3 tours — `scenario`
- `AU3 07 l.793-804` **[rituel·neuf]** Festering Frolic : 7 tours de danse, 7e coup de cloche, contagion de Pourriture de Nurgle — `scenario`
- `AU3 07 l.805-836` **[PNJ·neuf]** Acrobates de la troupe (Bronze 5) — `scenario`
- `AU3 07 l.823-836` **[PNJ·neuf]** Niklaus, mutant — `scenario`
- `AU3 07 l.842-854` **[PNJ·neuf]** Jonas et Lena Kenaron (Kurgans) — `scenario`
- `AU3 07 l.858-870` **[créature·republie]** Nurglings, F16 Int18 — `variante:creatures.json#nurglings` (F 16 contre 15, Int 18 contre 20 , p. 96)
- `AU3 07 l.871-881` **[PNJ·neuf]** Pneumoshudder, porte-peste, CC35 E40 B19, Plaguesword (Test -10 sinon Empoisonné) — `scenario` (base `creatures.json#porte-peste-de-nurgle`, valeurs différentes)
- `AU3 07 l.882-901` **[PNJ·neuf]** Gul Proll, sorcier de Nurgle, B20 ; sorts Bolt, Drop, Entangle, Fearsome, Ward, Stream of Corruption — `scenario` (sorts au catalogue, dont `spells.json#flot-de-corruption`, `#carreau`, `#effrayant`)
- `AU3 07 l.918-930` **[table·neuf]** Renseignements de Vorsatz par DR — `scenario`
- `AU3 07 l.931-983` **[table·neuf]** Chronologie de la cavalcade — `scenario`
- `AU3 07 l.987-994` **[maladie·republie]** Black Plague (puits empoisonné) — `present:maladies.json#peste-noire`
- `AU3 07 l.1000-1011` **[créature·neuf]** Pestigors (Hommes-bêtes de Nurgle), M4 CC45 CT30 F35 E48 I30 Ag30 Dex25 Int25 FM30 Soc20 B14, Corruption (Mineure), Cornes +6, Infecté, Infestation, Arme +7 — `donnee-vo` (sonde `pestigor` : absent de `src/data`, `projets` et des `Source/Warhammer*` ; base proche `creatures.json#gor`)
- `AU3 07 l.1037-1055` **[récit]** XP — `scenario`
- `AU3 07 l.1057-1064` **[maladie·neuf]** Ghoulpox : Contraction Résistance Accessible (+20) au contact ou à la toux (≈ 1 Test/heure) ; Incubation immédiate ; Durée 1d10+3 jours ; Toxine (Blight), Toux et éternuements, Persistant (Difficulté non donnée), Malaise, Pox — `donnee-vo` (sonde `ghoulpox|vérole des goules` : absent de `src/data` et des `Source/` VF ; `maladies.json` sans entrée)
- `AU3 07 l.1065-1097` **[maladie·republie]** Nurgle's Rot : Résistance, Difficulté par source (+40 mortel à 2 symptômes / +20 Nurgling ou bile / +0 Porte-peste ou Blightking / -10 Grand Impur ou Festering Frolic) ; incubation 1d10-5 j (min. 1) ; jusqu'à la mort ; Test Intermédiaire hebdomadaire, 6 paliers puis mort ; Destin — source VF `LRCC 65 l.55-84` ; non saisie dans `maladies.json` (#3040). Classement : `variante:LRCC 65 l.55-84` (pas d'id de catalogue ; ligne « Festering Frolic » en plus)

#### 08 - Mirror of Desire (p.103-128)
Récit : intrigue des trois prétendants, une ligne.
- `AU3 08 l.79-97` **[PNJ·neuf]** Esmerelda Fenstermacher — `scenario`
- `AU3 08 l.122-134` **[PNJ·neuf]** Leopold von Bruner — `scenario`
- `AU3 08 l.160-174` **[PNJ·neuf]** Maximillian Aschaffenberg — `scenario`
- `AU3 08 l.182-213` **[PNJ·neuf]** Tomas von Karstadt ; dette > 100 CO envers Krebs Malrich (sans profil) — `scenario`
- `AU3 08 l.241-266` **[table·neuf]** Rumeurs du médaillon par DR (faux à 4 CO) — `scenario`
- `AU3 08 l.267-275` **[lieu·neuf]** Prison pour dettes d'Ubersreik (pension en or par jour, travail forcé ; aucun montant) — `scenario`
- `AU3 08 l.276-298` **[PNJ·neuf]** Rudi Klumpenklug — `scenario`
- `AU3 08 l.230-240, 336-344` **[objet·neuf]** Médaillon Fenstermacher, anneau à l'œil, poème, miroir-prison (Divertissement Intermédiaire pour sortir) — `scenario`
- `AU3 08 l.350-357` **[table·neuf]** Proclamations par quartier et DR (1d10 pistoles au mieux chez les artisans) — `scenario`
- `AU3 08 l.393-403` **[PNJ·neuf]** Kelsydra, démone de Slaanesh, **sans profil** — `scenario`

### Incohérences imprimées par le livre

Hugeldal « southeast » (p. 69) puis « southwest » (p. 76) ; Ralf Strauss (p. 50) / Ralf Schultz (p. 56) ; chambre à 4/- (p. 46) puis 12/- (p. 52) ; forces de Snarlash à bornes chevauchantes « 4 or less / 4-6 / 7 or more » (p. 43) ; « Brandt » essuie son nez là où le texte parle des gardes Herman et Osk (p. 79).

### Non vérifié

- Les talents, traits et compétences portés par les profils de PNJ n'ont pas été sondés un par un (seuls ceux des profils génériques classés, et les sorts, l'ont été en partie) : SUPPOSÉ sans nouveauté. `Ward` (Gul Proll) non rattaché à un id.
- Possessions banales (armes, armures, vêtements) non recensées ligne à ligne.
- « Aucune reprise VF des aventures » : SUPPOSÉ (`books.json#aventures-a-ubersreik-3` est marqué VO, sans dossier VF) ; un recueil VF hors dépôt n'est pas exclu.
- `Source/Homebrew & Fan Material/Eye for an Eye/` contient un texte proche de l'aventure 05 (Schlaf, gortsiete) : non comparé.
- Classement « variante » des gardes, patrouilleurs, bandits : profil le plus proche choisi à la main, pas une identité d'entité établie.

## Inventaire — SYL « Sylvania - The Cursed County » (MyEdO/game#7469)

### En tête
- Supplément de **cadre** de la 5e (mention « 5th Edition » au crédit, p.2) : gazetteer, voyage, lieux, PNJ, accroches.
- Lu en entier : 54 fichiers, 3200 lignes, texte sous `/home/cgauche/worktrees/ubersreik-prototype/livres/Sylvania - The Cursed County/`.
- Déjà couvert en VF : Sylvanie en quelques paragraphes (ADE1 « Les grandes provinces », Stirland), comte Alberich (ADE1, EDO Compagnon), bestiaire mort-vivant LDB, Zoo impérial, HCVM.
- **Systèmes manquants : aucun.** Le livre ne pose ni règle de vampire jouable, ni magie, ni carrière, ni sous-système neuf. Ses d10 de voyage et son d100 de labyrinthe sont des tables, pas un système.
- **Disposition proposée : registre (donnée ciblée) + scénario.**
  - Registre : 6 profils génériques (Drakenhund, Crypt Ghast, Crypt Horror, Skeletal Witch, Patchwork Man, Vampire Grandee comme variante), 2 armes, les denrées de Drakenhof, 2 bateaux et 1 variante, le gazetteer, 3 tables de voyage et la table de route/rivière, le culte de Bylorak.
  - Scénario seul : une vingtaine de PNJ nommés, les accroches, Vanhaldenschlosse, Drakenhof, Waldenhof.
- Trous du catalogue 5e révélés par les profils (le CRB les définit) : trait **Grim** (CRB 115 l.120) et talent **Supportive** (CRB 021 l.670).

### Conventions
- `SYL p.N` = ancre `data-folio` ; `fNN` = numéro du fichier. Profils : M/CC/CT/F/E/I/Ag/Dex/Int/FM/Soc/B.
- Une ligne porte un seul classement ; « republie » = le livre reprend une entité déjà publiée.

### 01-07 — Introduction, Stirland, gazetteer, patrons (p.1-18)
Récit : crédits et sommaire (f01), ouverture (f02-03), guerres vampiriques (f04), politique du Stirland et factions (f05).

- `SYL p.9` f05 **[PNJ·republie]** Comte Alberich V Haupt-Anderssen, Noble Magnat Or 5 — 4/43/30/27/29/45/36/39/33/35/39/9 — `scenario` (nommé ; ADE1, EDO Compagnon ; aucun profil dans `creatures.json`)
- `SYL p.9` f05 **[arme·republie]** Orc Hewer, Croc runique du Stirland — +6, Magique, Incassable, Raffinée, Maîtresse rune d'Alaric : ignore BE et PA — `scenario` (sonde `runefang|croc runique` : rien dans `src/data`)
- `SYL p.10-11` f06 **[règle·neuf]** Se souvenir d'un lieu : Savoir Sylvanie +40 / Stirland +20 / Empire -10 — `scenario`
- `SYL p.11` f06 **[table/lieu·neuf]** Gazetteer : 18 bourgades (Taille 2-3, Richesse, ressource, Garnison/Milice notées a/b/c) — Drakenhof 3, Leicheburg 3, Naubonum 2, Swartzhafen 2, Nachthafen 3, Pfaffbach 2, Siegfriedhof 3, Eschen 3, Egling 2, Hundham 2, Mikalsdorf 2, Regakhof 2, Thyrnau 2, Bylorhof 3, Templehof 2, Sumpdorf 2, Vanhaldenhof 2 — `donnee-vo` (sonde par nom : absentes de `locations.json` ; format Taille/W/a-b-c déjà au LDB « Colonies »)
- `SYL p.11` f06 **[lieu·republie]** Waldenhof — Taille 3, Richesse 2, 50b/30c — `variante:locations.json#waldenhof` (catalogue : taille 2, « village » d'après la carte 5e, parent `altdorf-et-les-villes-libres`, à vérifier)
- `SYL p.12` f07 **[PNJ·neuf]** Fargal Kraggzin, capitaine ranger nain — 3/62/45/31/58/46/32/44/45/49/20/17 — `scenario`
- `SYL p.13` f07 **[PNJ·neuf]** Werther von Hornau, maître des deniers — 4/31/27/29/28/49/46/28/48/24/48/8 — `scenario` (nom cité dans ADE3 VO « Aspects of the Goddess », homonymie non comparée)
- `SYL p.14` f07 **[PNJ·neuf]** Giancarlo Cacciatore, chasseur de vampires — 4/50/50/30/50/30/50/30/50/50/30/12 — `scenario`
- `SYL p.15` f07 **[PNJ·neuf]** Elsbeth Blattner, magistère d'Améthyste — 4/35/30/30/30/40/30/30/40/40/30/12 ; sorts LDB (Drain, Feux follets, Serrure ouverte, Putréfaction, Dernières paroles, Sanctifier) — `scenario`
- `SYL p.16-18` f07 **[règle·republie]** Chronologie -2500 à 2506 CI — récit, sans valeur

### 08-11 — Voyager en Sylvanie (p.18-28)
Récit : routes, diligences, forêts, marais (quelques pages).

- `SYL p.20` f09 **[table·neuf]** Tarifs des relais sylvaniens (×1,5 du LDB/CRB) — Bière pinte 5 d, tonnelet 5/–, repas 1/6, vivres 3/1, chambre commune 15 d, spiritueux bouteille 2/–, verre 6 d, écurie 1/3, vin bouteille 1/–, verre 6 d — `variante:trappings.json#biere-pinte` (et `biere-tonnelet`, `repas-auberge`, `ration`, `chambre-commune-nuit`, `ecurie-nuit`, `vin-bouteille`, `vin-spiritueux-verre` : prix) ; chambre privée « 1/10 » contre 10/- au catalogue, **à relire au PDF**
- `SYL p.20` f09 **[table·neuf]** Événements de route d10 (un jet par jour à pied, deux en attelage) ; valeurs : Résistance Intermédiaire ou 1 Corruption, -1 Péché à un autel, 2D10 pistoles — `donnee-vo` (catalogue : `tables.json#rencontres-de-route`, CRB, contenu différent)
- `SYL p.20` f09 **[créature·republie]** Spectre de cairn du relais « The Crooked House » — `present:creatures.json#spectre-de-cairn`
- `SYL p.21` f09 **[lieu·neuf]** Fleuves : Stir, Hel, Helsee, Eschenstir, Aver Reach, Draken, Black Run — récit
- `SYL p.21` f09 **[véhicule·neuf]** Punt — 4 GC, équipage 2, M rame 3(1), Taille 12, T30 W10, charge 40 — `donnee-vo` (sonde `punt|radeau|esquif` : `vehicles.json#esquif` a d'autres valeurs)
- `SYL p.21` f09 **[véhicule·republie]** Flat Bottomed Barge — 335 GC, équipage 4, voile 3(3), rame 3(4), Taille 25, T45 W75, charge 400 — `variante:vehicles.json#barge-fluviale` (225 GC, B60, capacité 300 ; `grande-barge` : 445 GC, B90, 500)
- `SYL p.21` f09 **[véhicule·neuf]** Strigani Narrowboat — 825 GC, équipage 4, voile 4(3), rame 4(4), Man +2 DR, Taille 30, T45 W90, charge 500, Smoothing — `donnee-vo` (sonde `strigan|narrow` : rien)
- `SYL p.23` f09 **[table·neuf]** Événements de rivière d10 — collision (Manœuvre -10, 12+DR dégâts), échouage (12 dégâts), cargaison 1D10 Enc à 1 CO/Enc, 4d10 CO, 1d10 zombies, traction F 45 — `donnee-vo` (`tables.json#rencontres-de-riviere` différent)
- `SYL p.22-23` f09 **[créature·republie]** Pieuvre des tourbières, brochet du Stir, troll des rivières (renvoi Zoo impérial), vers des marais — `present:creatures.json#pieuvre-des-tourbieres` (`#brochet-du-stir`, `#troll-des-rivieres`, `#ver-des-marais`)
- `SYL p.25` f10 **[table·neuf]** Événements forêts et vallées d10 (deux jets/jour) — morsure : Résistance +0 ou Blessure purulente — `donnee-vo` (catalogue : `regles.json#evenements-sauvages-foret-profonde` et `-bois-collines-plaines`, DSLF)
- `SYL p.27` f11 **[table·neuf]** Événements marais d10 (deux jets/jour) — Escamotage 50 opposé, Esquive +0 ou 1 Corruption, Calme +0 ou Corruption mineure, Orientation +0, armure à l'atout Partielle — `donnee-vo` (catalogue : `regles.json#evenements-sauvages-marais`, DSLF)
- `SYL p.26` f11 **[objet·neuf]** Sylvanian Red Moss (antidouleur) — sans valeur chiffrée — `scenario`
- Accroches (p.19-28) : Lost in the Fog, The Hungry Guest, Sunk Cost, Acquired Tastes, Just Deserters, Voice of the Stones, Tending the Marshes — `scenario`

### 12-27 — Les bourgades (p.28-58)
Récit : introduction et description de chaque bourgade, auberges de Waldenhof et de Drakenhof (lieux sans valeur chiffrée), accroches.

- `SYL p.29` f14 **[règle·neuf]** Culte de Bylorak, dieu des marais (anguille aveugle) ; Bénédictions Souffle, Robustesse, Protection, Récupération, Ténacité, Sagesse (p.88), aucun Miracle — `donnee-vo` (sonde `Bylorak|Byorlak` : absent de `gods.json` et de `Source/`)
- `SYL p.32` f16 **[table·neuf]** Drakenhof Sundries (certains articles vendus dans toute la province) — détail ci-dessous
  - `SYL p.32` **[objet·republie]** Fen Moss Poultice — 10/-, Enc 0, Rare — `variante:trappings.json#cataplasme-de-guerison` (12/-, commune)
  - `SYL p.32` **[objet·neuf]** Garlic Ropes — 2/-, commun — `donnee-vo` (sonde `ail|gousse` : rien)
  - `SYL p.32` **[objet·republie]** Graveroot — 4/-, soigne l'Infection de mort-vivant, 1 au d10 = Empoisonné — `variante:trappings.json#racine-des-tombes` (5 CO ; +20 aux Tests, pas de guérison directe)
  - `SYL p.32` **[arme·republie]** Épée Raffinée et Pratique à pommeau d'aigle — 1 CO, unique — `present:trappings.json#epee`
  - `SYL p.32` **[objet·neuf]** Morr Oil (huile de lampe ordinaire) — 1 CO — `scenario`
  - `SYL p.32` **[objet·neuf]** Nightwatch Candle — 1/- — `donnee-vo` (sonde : absent)
  - `SYL p.32` **[objet·neuf]** Carte du château de Drakenhof — 2 CO — `scenario`
  - `SYL p.32` **[objet·neuf]** Sylvanian Panpipes — 1 CO — `donnee-vo` (sonde `flûte de pan|panpipes` : absent)
  - `SYL p.32` **[objet·neuf]** Stand Draught — 1 CO, +20 Calme, +10 FM, 1d10 min puis 1d10 Blessures — `donnee-vo` (sonde : absent)
  - `SYL p.32` **[objet·neuf]** Waldenloaf — 2/-, 1 jour ; >3 jours : 20 % Courante galopante — `donnee-vo` (sonde : absent)
- `SYL p.31` f16 **[objet·republie]** Warding Herbs (stock de l'Hospice, p.14 aussi) — sans valeur — `donnee-vo` (sonde `Warding Herbs|herbes protectrices` : absent de `Source/` et `src/data`, aucune valeur à saisir ici)
- `SYL p.33` f17 **[objet·republie]** Black Library : grimoires (W'Soran, Abdul ben Raschid, Livres de Nagash 3 et 8) — sorts de Nécromancie au choix du MJ — `scenario`
- `SYL p.35` f17 **[créature·republie]** Basilic de l'arène — `present:creatures.json#basilic`
- `SYL p.35` f17 **[règle·neuf]** Passage secret : Perception -20, Crochetage -10 ; Histoire/Évaluation +0 — `scenario`
- `SYL p.38` f19 **[créature·neuf]** Sylvanian Drakenhund — 5/40/-/30/35/35/15/-/15/10/10/10 ; Bestial, Vision nocturne, Nerveux, Taille (moyenne), Foulée, Pisteur, Arme +6 ; options Dressé (Dompté, Au pied, Chasse, Magie, Arrêt, Pistage, Guerre), Sixième sens — `donnee-vo` (sonde `Drakenhund` : absent ; `creatures#chien`, `#chien-de-chasse` diffèrent)
- `SYL p.39` f19 **[PNJ·republie]** Hundham Irregulars — profil Humain + gabarit Skirmisher du CRB — `present:creatures.json` (profil et gabarit de base, SUPPOSÉ)
- `SYL p.40` f19 **[arme·neuf]** Catechist Heavy Crossbow — 10 CO, Enc 3, Exotique, portée 60, +9, Recharge 2, Pénétrante — `donnee-vo` (`trappings#arbalete-lourde` : 7 CO, 100, +9, Dévastatrice)
- `SYL p.40` f19 **[arme·neuf]** Catechist Stake — 2/-, commun, portée ¼ de l'arme, Empalement, Dévastatrice ; dégâts « - », imprimés ainsi — `donnee-vo` (sonde `pieu|stake` : seul `spells#pieu-funeste`)
- `SYL p.45` f24 **[créature·neuf]** Foe-Hel-Met, Strigoi de la crypte — sans profil — `scenario`
- `SYL p.43-44` f24 **[patron·neuf]** Fellowship of the Shroud, ordre martial de Morr (chasseurs de vampires) — sans valeur — `scenario` (sonde `Fellowship of the Shroud|Confrérie du Suaire` : absent)
- `SYL p.47` f26 **[règle·neuf]** Fell Winds : +1 DR Focalisation/Langue (Magick), sauf Jade, doublé en Nécromancie ; -3 DR à dissiper/percevoir (-1 par niveau d'Acuité) ; +1 DR Focalisation (Dhar) — `scenario`
- `SYL p.48` f26 **[table·neuf]** Labyrinthe d100 (11 salles) ; Orientation -20, Savoir (Magie/Nécromancie) -30 — `scenario`
- `SYL p.49` f26 **[objet·neuf]** Greenmoon Orrery : +20 / +40 (Morrslieb) Astronomie — `scenario`
- `SYL p.50` f26 **[PNJ·neuf]** Frederick van Hal (fantôme) — 4/45/20/45/40/30/20/20/50/50/30/30 ; Armure 2, À sang-froid, Champion, Corruption 2, Increvable, Vol 100, Grim, Hurlement fantomatique, Vision nocturne, Arme +10, Préjugé (vivants), Mort-vivant, Terreur 1, Lanceur de sorts (Nécromancie) — `scenario` (sonde `van Hal` : absent)
- `SYL p.51` f26 **[créature·neuf]** Skeletal Witch — 6/45/20/45/40/30/20/20/50/50/30/30 ; Armure 3, Vision nocturne, Taille (moyenne), Lanceur de sorts (Démonologie), Mort-vivant, Insensible à la douleur, Arme +8 ; options Champion, Haine (vivants), Nécromancie, Peur 1 — `donnee-vo` (sonde : absent ; `creatures#squelette` diffère)
- `SYL p.51` f26 **[créature·neuf]** Graug, dragon zombie — 6/70/-/65/80/60/30/10/-/-/-/88 ; Armure 4, Fabriqué, Vol 100, Haine (Nains), Vision nocturne, Taille (énorme), Attaque caudale +9, Territorial, Dressé (Monture), Mort-vivant, Arme +10 — `scenario` (nommé ; profil réutilisable de dragon zombie, `creatures#dragon` diffère)
- `SYL p.51` f26 **[créature·republie]** Élémentaire incarné de la Mort corrompu (VDM p.175) — `present:creatures.json#elementaire-incarne-de-la-mort`
- `SYL p.50` f26 **[créature·neuf]** Démon du miroir, vizir mort, sorcier-druide Taksony Bela — sans profil — `scenario`
- `SYL p.55` f27 **[règle·neuf]** Lois des tavernes de Waldenhof (ouvertes la nuit) — `scenario`
- `SYL p.52-58` f27 **[lieu·neuf]** 10 auberges et tavernes, quartiers, Comptoir nain, Loge des Silver Vigilants — sans valeur — `scenario`
- Accroches f14-f27 (Stake Pilgrimage, Stolpe Influence, Deal Gone Bad, The Raven, Grist for the Mill, Bad Copy, Eight-Legged Thieves, A Sure Thing, Rare Delights, Messenger, Chipped Protection, Very Good Boy, Get What They Deserve, Midnight Dawn, Still Burns, Pay Your Dues, No Morr, Much-Needed Backup, Hunting Orders, Tending the Garden, Stone Cold Terror, Bad Blood, Death in the Gutter, The Long Night, Bela's Disappearance, Goods Overboard) — `scenario`

### 28-37 — Les terres sauvages (p.58-78)
Récit : Drakenhöhenzug (géographie, faune, flore, peuples), Fort Oberstyre, Collines hantées, Hel Fenn, Hunger Wood.

- `SYL p.59-60` f29 **[créature·republie]** Ours, loups, araignées géantes, varghulfs — `present:creatures.json#ours` (`#loup`, `#araignee-geante`, `#chauve-souris-vampire-varghulf`)
- `SYL p.60` f29 **[créature·neuf]** Draken lynx — sans profil — `scenario`
- `SYL p.61-62` f32-33 **[lieu·neuf]** Manoir von Hark, Grung Kalgar/Strombrok/Zhadreng, grotte de Helgrid, Wolf Crag, Wartenhof, Senkhof (Voloch II), Seppel (dieu de vengeance), Masters' Hollow — sans valeur — `scenario`
- `SYL p.62-65` f34 **[lieu·neuf]** Fort Oberstyre — 3000 soldats, 4 grands canons sur rails ; Savoir (Histoire) -20 — `scenario`
- `SYL p.68` f35 **[créature·neuf]** Crypt Ghast — 4/40/-/55/40/50/45/25/20/35/5/16 ; Morsure +7, Sans peur, Frénésie, Affamé, Infecté, Vision nocturne, Venin (difficile), Arme +8 ; options Champion, Insensible à la douleur — `donnee-vo` (sonde `Ghast` : absent ; `creatures#goule-de-crypte`, `#necrophage` diffèrent)
- `SYL p.68` f35 **[créature·neuf]** Crypt Horror — 6/40/-/45/40/20/30/25/20/20/5/28 ; Armure 1, Morsure +7, Peur 1, Frénésie, Infecté, Vision nocturne, Insensible à la douleur, Régénération, Taille (grande), Arme +8 ; options Corruption mineure, Venin — `donnee-vo` (sonde `Horror|Horreur des cryptes` : absent)
- `SYL p.68` f35 **[règle·neuf]** Cannibalisme : Influence corruptrice modérée ; Corruption ratée → mutation mentale Awful Cravings d'office — `donnee-vo` (la mutation existe : `mutationTables.json#mentale` → `atroces-desirs` ; l'exposition « cannibalisme » reste à vérifier contre l'Atlas Corruption)
- `SYL p.66-69` f35 **[créature·republie]** Goules, mournguls (cités, sans profil) — `present:creatures.json#goule-de-crypte`
- `SYL p.69-70` f36 **[règle·neuf]** Pistes hantées : Survie en extérieur +0 (carcasses traînées) — `scenario`
- `SYL p.70` f36 **[PNJ·neuf]** Rosie (esprit bienveillant), roi Hrutl — sans profil — `scenario`
- `SYL p.73` f37 **[règle·neuf]** Lac des Ombres sous Morrslieb : zombies relevés — `scenario`
- `SYL p.74` f37 **[créature·neuf]** Patchwork Man (Mikola Petik) — 6/40/40/40/40/40/40/40/40/40/20/20 ; Armure 2, Infravision, Increvable, Coriace (Hardy, à confirmer), Rage, Mort-vivant, Insensible à la douleur, Foulée ; options Champion, Rusé, Frénésie, Parasite, Corruption mentale, Préjugé, Nécromancie, Furtif — `donnee-vo` (sonde `rapiéc|patchwork` : absent de `creatures.json`)
- `SYL p.75` f37 **[créature·republie]** Loups squelettes, chauves-souris, cavaliers squelettes soudés à leur monture — `present:creatures.json#squelette` (`#loup-funeste`) ; le cavalier soudé est narratif
- `SYL p.77` f37 **[créature·republie]** Emmanuelle von Templehof : profil Fantôme du CRB — `present:creatures.json#fantome`
- `SYL p.77-78` f37 **[objet·neuf]** Final Lantern, six runes de Thungni, miroir d'Emmanuelle — sans valeur — `scenario`
- Accroches f29-f37 (Morrfen Madness, Swirl of Echoes, We Ride at Dusk, Rise Against the Risen Dead, Lost Property, Forbidden Cell, Sword in the Altar, Nuln's Guns, Baptism of Fire, Queen of Sorrow, Swallowed by Darkness, Barrow King, Paltry Poultry, Hell Unsealed, Hazard Pay, Von Carstein Blade, Pen and Perspective, Ill-Gotten, One Last Joust, In Service to the Empire, Kin and Kindling) — `scenario`

### 38-53 — PNJ (p.79-96)
Récit : encadrés d'interprétation. Le livre propose de reprendre ces profils comme archétypes de PNJ génériques (p.80). Tous nommés donc `scenario` ; compétences, talents et possessions au livre.

- `SYL p.79` f39 **[PNJ·neuf]** Arlo Dunne, tourbier (Bronze 2) — 4/34/39/28/35/31/33/33/30/31/27/11 — `scenario`
- `SYL p.80` f40 **[PNJ·neuf]** Jimmi Greenleaf-Rumster, halfling cuisinier (Bronze 5) — 3/21/37/30/27/59/35/46/35/42/40/11 — `scenario`
- `SYL p.81` f41 **[PNJ·neuf]** Niels Vorberren, patrouilleur (Bronze 5) — 4/37/42/29/36/34/25/26/25/36/35/11 — `scenario`
- `SYL p.82` f42 **[PNJ·neuf]** Sihastrul, mystique (Bronze 3) — 4/36/34/32/28/44/29/32/40/33/40/10 — `scenario`
- `SYL p.83` f43 **[PNJ·neuf]** Gretchen Beirne, sorcière (Bronze 4), Domaine de la Sorcellerie (sorts LDB) — 4/28/23/23/28/35/32/31/42/38/33/9 — `scenario`
- `SYL p.84` f44 **[PNJ·neuf]** Trevna Fane, majordome (Bronze 4) — 4/28/26/41/32/30/34/34/26/26/40/12 — `scenario`
- `SYL p.85` f44 **[PNJ·neuf]** Comte Petr von Stolpe (Or 2) — 4/37/23/34/24/31/33/34/35/25/25/9 — `scenario`
- `SYL p.86` f44 **[PNJ·neuf]** Comtesse Gabriella von Bundebad, vampire (Or 5) — 6/55/40/50/40/40/65/40/45/45/45/16 ; Morsure +8, Fleuret +9 ; Vol 40, Vision nocturne, Régénération, Vampirique — `scenario` (déclinaison de `creatures#vampire`, valeurs différentes)
- `SYL p.87` f45 **[PNJ·neuf]** Matthias Primvik, percepteur (Argent 1) — 4/42/36/33/25/37/37/36/35/35/33/12 — `scenario`
- `SYL p.89` f46 **[PNJ·neuf]** Père Tantlus Radu, prêtre de Bylorak (Bronze 5), Aveuglé permanent — 4/25/5/27/28/28/39/34/36/42/41/10 — `scenario`
- `SYL p.89` f47 **[PNJ·neuf]** Ranolf Quickfingers, mutant voleur (Bronze 3), Doigts distendus (`present` au catalogue) — 4/28/33/37/28/35/32/53/30/29/33/9 — `scenario`
- `SYL p.91` f48 **[PNJ·neuf]** Otto et Hendrik Vogel, marchand (Bronze 5) — 4/30/38/33/33/31/32/32/35/30/36/12 — `scenario`
- `SYL p.91` f49 **[PNJ·neuf]** Erich Frohlich, maître-chien (Bronze 3) — 4/31/24/38/37/32/37/26/38/31/32/12 — `scenario`
- `SYL p.92` f50 **[PNJ·neuf]** Seiren Walburg, prêtresse de Morr (Argent 2) — 4/28/30/30/28/31/28/24/42/38/40/12 ; Miracles `aneantir-les-morts-vivants`, `condamne`, `rites-funeraires` — `scenario`
- `SYL p.93` f51 **[PNJ·neuf]** Emil Hartwig, maître des quais (Argent 3) — 4/46/22/46/47/36/36/32/27/26/40/16 — `scenario`
- `SYL p.94` f52 **[PNJ·neuf]** Andrei van Hal, sentinelle (Bronze 5) — 4/35/36/33/25/40/31/29/32/23/32/11 — `scenario`
- `SYL p.95` f53 **[PNJ·neuf]** Grimes, chef de bande (Argent 3) — 4/44/25/45/37/44/35/28/36/37/36/13 — `scenario`
- Accroches associées (Common Folk, Some of 'Em Charms, Broken Bow, Stare into the Fire, Old Ink, Templehof Pilgrimage, Holy Disagreements, Light Fingered, Rabid Dogs, Hooked, Protect and Serve, Above His Station) — `scenario`

### Transversal (profils)
- `SYL p.9-96` **[trait·republie]** Grim — Élan à la fin de son tour (définition au CRB, pas dans SYL) — `donnee-vo` (CRB 115 l.120 ; absent de `traits.json`) ; employé p.50
- `SYL p.85-89` **[talent·republie]** Supportive — `donnee-vo` (CRB 021 l.670 ; absent de `talents.json` à la sonde des notes CRB et du texte)
- `SYL p.89` **[talent·republie]** Stone Soup — `present:talents.json#brouet`
- `SYL p.15-84` **[compétence·neuf]** Spécialisations Savoir (Sylvanie, Bylorak, Drakenhof, Marais) et Langue (Sylvanien, Hattennaff) — `donnee-vo` (sonde `skills.json` : aucune Sylvanie)
- Autres talents, traits, sorts et possessions des profils : noms LDB/CRB (SUPPOSÉ, seuls ceux cités ci-dessus sont sondés).

### Comptes
91 lignes d'entité : `present` 11 · `variante` 5 · `systeme-manquant` 0 · `donnee-vo` 25 · `scenario` 50. Une ligne « Accroches » compte pour une ; les lignes de récit n'en comptent pas.

### Imprimé tel quel par le livre
- p. 9 : le profil d'Alberich a une rubrique « Armour » sans armure, avec un Bonus d'Endurance de 2.
- p. 11 : pas de Richesse pour Swartzhafen.
- p. 20 et 32 : « Scare » pour *Scarce* ; chambre privée à « 1/10 ».
- p. 32 : renvoi « page 49 » pour Ranolf, qui est p. 89.
- p. 40 : aucun dégât pour le Catechist Stake.
- p. 80 à 90 : Bonus d'Endurance 3 pour une Endurance de 24 à 28 (von Stolpe, Jimmi, Sihastrul, Ranolf).
- p. 91 : « Toughness Bonus » sans valeur (Frohlich).

### Non vérifié
- Sondes faites sur les `id`/libellés de `src/data`, `git grep` sur `src/data` et `projets`, et `rg`-équivalent sur les dossiers VF de `Source/` ; une entité saisie sous un tout autre nom français peut m'échapper.
- `docs/raw/` : sondé pour la Sylvanie et le cannibalisme, pas relu topic par topic ; `src/engine` non sondé (aucun système candidat).
- Profils HCVM et PDB non comparés valeur par valeur aux profils SYL (noms seulement).
- Feast of Blood (VO, aventure vampirique) non comparé.
