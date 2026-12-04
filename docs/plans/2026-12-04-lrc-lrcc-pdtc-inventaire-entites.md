# Inventaire de complétude — Le Rat Cornu (LRC), son Compagnon (LRCC), le Compagnon du Pouvoir derrière le Trône (PDTC)

Ticket: #5364, #5934

> Artefact DATÉ 2026-12-04 — sortie de l'inventaire par TYPE d'entité de `docs/ajouter-un-livre-source.md` § 5 (patron `docs/plans/2026-07-22-vdm-inventaire-entites.md`), un agent par livre, réconcilié contre `src/data/` et `projets/` à la tête `35952b6499`. Sert de base aux variantes de #5934 ; se supprime quand #5934 est soldé.

## Réconciliation (décisions)

| Livre | Contenu | Couche | Disposition |
|---|---|---|---|
| PDTC | Domaine de Slaanesh (ch.27) : 28 sorts absents | système | ajoutés (`spells.json`, prose adressée) ; Consentement, Cacophonie scabreuse, Langue acérée déjà présents |
| PDTC | Miracles d'Ulric (ch.35) : 6 absents ; sort Mouchard (ch.76) | système | ajoutés ; Cœur du loup déjà présent (`courage-du-loup`) |
| PDTC | talents Corruption contrôlée, Sort supplémentaire (ch.25) | système | ajoutés, par leur texte (manque de vocabulaire : #5927) |
| LRCC | clans skavens (ch.14-19) | système | 14 groupes ajoutés sur le patron de `clan-eshin` (et 2 clans de LRC) ; meutes et régiments écartés (aucun groupe de ce niveau au catalogue) |
| LRCC | arsenal skaven (ch.21) | système | 33 objets ajoutés (armes, munitions, objets), Atout Retardement ; `reserveeA` corrigé (Pestilens, Skryre) ; armes ZI aux valeurs différentes → #5934 |
| LRCC | talent Combat caudal (ch.21), carrière Brise-fer (ch.70) | système | ajoutés |
| LRCC | Gromril (ch.71) | système | #5934 (aucune forme de matériau d'armure au catalogue) |
| LRCC | Décomposœil sanglante, symptôme Défaillance d'un organe (ch.17) | système | ajoutés |
| LRCC | Pourriture de Nurgle (ch.65) | système | non créée : le schéma des maladies ne l'exprime pas (#5927, `raw.manifest.json` `4e/maladies#maladie-type`) |
| LRCC | sorts skavens (ch.23) | système | #5924 |
| LRC, LRCC, PDTC | créatures et armes déjà au catalogue avec d'autres valeurs | système | #5934 |
| LRC, LRCC, PDTC | entités republiées telles quelles | système | emplacement ajouté (`alsoIn`) : pré-tirés `erina-eberhauer`, `golthog`, `serpent`, `clan-eshin`, `malepierre`, `malelame-a-deux-mains`, `clan-skryre` |
| LRC, LRCC, PDTC | PNJ et créatures de scénario, lieux, objets d'intrigue, règles et tables locales | scénario | #5004, à l'adaptation de chaque aventure de L'Ennemi Intérieur |


## Le Rat Cornu (LRC)

Livre : `Source/Warhammer v4 - 4.0 Le Rat Cornu/` (books.json : id `rat-cornu`, abbr `LRC`). Aucune entrée de `src/data/` ni de `projets/` ne cite `rat-cornu` en `source` ni en `alsoIn` (sonde : `git grep -n -E '"book": ?"rat-cornu"' -- src/data projets` = 0 ; scan Python de `creatures.json` source+alsoIn = 0). Tout `present:` ci-dessous = « emplacement LRC à ajouter ».
Sondes de nom propre (tous PNJ nommés ci-dessous marqués `absent`) : `git grep -l -i -- "<nom>" -- src/data projets` ; seuls Bhar, Alfric/Brisenclume ont un enregistrement `creatures.json`.
Convention de lecture des profils : `M CC CT F E I Ag Dex Int FM Soc B`.

Consultés avant toute conclusion d'absence moteur : `docs/primitives.md` et `docs/vocabulaire-mecanique.md`/`docs/index-moteur.md` NON ouverts (inventaire de complétude des données, aucune conclusion d'absence d'op/Condition/Flow n'est rendue) ; les « absent » portent sur le catalogue `src/data` + `projets/`.

Groupes « réservé à » (consigne du lot) : `src/data/groups.json` ne contient que `skaven` (race) et `clan-eshin` (source LRCC 14 l.3) pour les skavens ; **aucun** groupe Skryre / Pestilens / Moulder / Scruten / Galeux (`git grep -n -i -E "skryre|moulder|pestilens" -- src/data/groups.json` = 0). Les armes skavens existantes utilisent `reserveeA: {id:"skaven"}` (ou `clan-eshin`) dans `trappings.json` ; la section source `armurerie-du-clan-skryre` y est citée en descRef. LRC n'a qu'un seul objet portant une restriction de clan : Foreuse à malepierre « Skryre uniquement » (LRC 073 l.43).

### 007 - Les skavens (3)
- `LRC 007 l.5-25` **[espèce/groupe·republie]** Skavens (espèce, société, clans Mors/Rictus/Galeux, Clans Majeurs Moulder/Eshin/Pestilens/Skryre, Conseil des Treize) — texte de contexte, pas de valeur mécanique — `present:groups#skaven` (race) + `groups#clan-eshin` ; clans Moulder/Skryre/Pestilens : `absent` (sonde groups.json)
- `LRC 007 l.27-31` **[règle·republie]** Malepierre (matière ; renvoi WFJDR p.233/237) — `present:trappings#malepierre-brute`, `malepierre-raffinee` (LDB)

### 008 - Troupes skavens (20)
- `LRC 008 l.5` **[talent·republie]** Rat d'égout + Combattant en espace clos octroyés à TOUS les skavens du livre — `present:talents#rat-d-egout`, `talents#combattant-en-espace-clos` (LDB) ; note : les entrées `creatures` skavens existantes n'ont pas de talents
- `LRC 008 l.11-21` **[créature·neuf]** Esclave skaven — `5 20 20 30 30 30 35 30 30 10 10 10`, Corps à corps (Base) 25 ; Arme (Épée) +7, Infecté, Vision nocturne — `absent` comme tel ; voisin de valeurs différentes : `creatures#esclave` (guide-frenchy : `5 30 30 30 30 35 40 30 15 10 10 10`) et `esclave-faible` (`5 30 30 25 25 30 35 30 15 10 10 7`)
- `LRC 008 l.23-33` **[créature·republie]** Guerrier des clans — `5 30 30 30 30 40 35 30 30 20 20 11` ; Athlétisme 45, CàC (Arme d'hast 35, Base 35), Discrétion (Urbaine) 45, Esquive 40 ; Arme (Épée ou Lance) +7, Armure 2, Infecté, Vision nocturne — `variante:creatures#guerrier-des-clans` (LDB p.337 : caractéristiques identiques, traits arme+7/armure 2/infecté/vision nocturne identiques ; l'entrée porte en plus `maladie(fièvre du rongeur)` + optionnels, `skills:[]`, `talents:[]` ; LRC ajoute compétences et talents Rat d'égout/Combattant en espace clos). Voisin : `creatures#skaven` (GF `5 40 30 30 30 40 45 30 40 20 30 11`)
- `LRC 008 l.35-49` **[créature·republie]** Vermine de choc — `5 45 35 35 35 55 50 30 30 25 20 11` ; Athlétisme 60, CàC (Arme d'hast) 55, Intimidation 50 ; Arme (Hallebarde) +7, Armure 4, Infecté, Vision nocturne ; hallebarde, plastron, cotte de mailles — `variante:creatures#vermine-de-choc` (LDB : mêmes caractéristiques ; Arme +8 au catalogue contre +7 (Hallebarde) ici ; catalogue a `maladie(fièvre du rongeur)`, `skills:[]`). Voisin : `creatures#vermine-de-choc-hcvm` (GF `5 60 35 45 45 55 60 30 30 25 20 13`)
- `LRC 008 l.51-53` **[règle·neuf]** Chefs skavens / technomages : équipement optionnel au choix (pistolet à malepierre, mousquet à malepierre ou 3 globes de vent toxique) — `absent` (pas de mécanisme d'équipement optionnel au profil LRC)
- `LRC 008 l.55-63` **[créature·neuf]** Grandes-griffes des guerriers des clans — `5 30 30 30 30 40 35 30 30 30 20 12` ; Commandement 30, CàC (Base) 45, Athlétisme 45, Discrétion (Urbaine) 45, Esquive 40 ; Arme (Épée) +7, Armure 2, Infecté, Vision nocturne ; épée, casque, armure de cuir — `absent` (sonde : `git grep -n -i -E "grandes?-griffes" -- src/data projets` = 0) ; voisin guerrier-des-clans (FM 30 et B 12 au lieu de 20 et 11)
- `LRC 008 l.65-75` **[créature·neuf]** Grands-crocs des vermines de choc — `5 45 35 35 35 55 50 30 30 35 20 12` ; Commandement 45, CàC (Base) 65, Projectiles (Poudre noire) 45 ; À distance (Pistolet à malepierre) +8 (30), Arme (Épée) +7, Armure 4, Infecté — `absent` (sonde `grands?-crocs` = 0) ; voisin vermine-de-choc (FM 35, B 12)
- `LRC 008 l.77-87` **[créature·republie]** Chef de clan — `5 50 45 45 45 60 55 30 30 40 25 16` ; Athlétisme 65, Commandement 55, CàC (Base) 75, Intimidation 60, Projectiles (Poudre noire) 60, Savoir (Guerre) 45 ; À distance (Pistolet à malepierre) +8 (30), Arme (Épée) +8, Armure 4, Infecté — `variante:creatures#chef-de-clan` (GF : `5 60 30 30 60 70 65 30 60 20 50 17`, profil différent)
- `LRC 008 l.89-99` **[créature·republie]** Technomage — `5 30 45 30 30 45 35 45 40 30 20 12` ; Athlétisme 45, CàC (Base) 35, Discrétion (Souterrain) 45, Esquive 40, Métier (Ingénieur) 60 ; Arme (Épée) +7, Armure 3, Infecté — `variante:creatures#technomage` (GF `5 30 50 30 30 50 45 40 55 20 20 11`) ; voisins : `technomage-du-clan-skryre` (ZI `5 45 50 40 40 50 50 30 60 45 30 16`), `apprenti-technomage` (GF `5 30 45 30 30 45 45 35 50 20 20 11`)
- `LRC 008 l.101-117` **[créature·neuf]** Groupe armé (armement du clan Skryre) — `5 30 30 30 30 40 35 35 30 20 20 11` ; Athlétisme 45, CàC (Base 35, Foreuse à malepierre 35), Discrétion (Souterrain) 45, Esquive 40, Métier (Ingénieur) 40 ; Arme (Épée) +7, Armure 3, Infecté — `absent` ; voisin guerrier-des-clans (Dex 35, Armure 3). Dotation : 3 globes de vent toxique OU duo jezaïl à malepierre + grand bouclier (l.103)
- `LRC 008 l.119-121` **[qualité·republie]** Malepierre (Atout d'arme : magique ; coup blessant = Exposition mineure à la Corruption) — `present:qualities#malepierre` (source LRCC 21 l.19 ; emplacement LRC à ajouter)
- `LRC 008 l.123-133` **[objet·neuf]** Globe de vent toxique — Enc 0, portée BF×3, dégâts spéciaux ; nuage 3 m ø × 3 m h, durée 1d10-1 Rounds ; Résistance Intermédiaire (+0) (Résistance (Poison) applicable) sinon 4 Blessures sans armure ni BE ; test à chaque fin de tour dans le nuage — `absent` en `trappings` (sonde `git grep -n -i -E "globes?.{0,8}vent toxique|vent-toxique" -- src/data projets` ; seul `traits#globes-de-vent-empoisonne` (HCVM : « 6 mètres de diamètre ») existe comme TRAIT de créature, valeurs différentes)
- `LRC 008 l.127-131` **[table·neuf]** Globe de vent toxique raté (1d10 : 1 tombe aux pieds sans se briser ; 2-9 tombe à 1d10 m de la cible ; 10 tombe aux pieds et se brise) — `absent`
- `LRC 008 l.139` **[objet·republie]** Pistolet à malepierre — Enc 1, portée 30, +8, Dangereuse, Dévastatrice, Malepierre, Perforante, Pistolet, Recharge 1 — `variante:trappings#pistolet-a-malepierre` (ZI : enc 0, portée 20, qualités pistolet/à poudre noire/dévastatrice/empaleuse/perforante/dangereuse/recharge 1 ; `reserveeA skaven`)
- `LRC 008 l.140` **[objet·republie]** Mousquet à malepierre — Enc 2, portée 40, +7, Dangereuse, Dévastatrice, Malepierre, Perforante, Recharge 2 — `variante:trappings#mousquet-a-malepierre` (source LRCC 21 l.264 : enc 1, dégâts +8, qualités dangereuse + recharge 2 seulement)
- `LRC 008 l.141` **[objet·republie]** Jezaïl à malepierre — Enc 4, portée 120, +11, Dangereuse, Empaleuse, Malepierre, Perforante, Pointue, Précise, Recharge 4 — `variante:trappings#jezail-a-malepierre` (ZI : enc 3, portée 100, +9, 2 mains, devastatrice/pointue/précise/recharge 4/dangereuse) ; bouclier associé : `trappings#bouclier-de-jezail` (l.103 « grand bouclier »)
- `LRC 008 l.142` **[objet·neuf]** Globe de vent toxique (ligne du tableau d'armes à distance) — voir ci-dessus

### 009 - Autres adversaires (3)
- `LRC 009 l.7-17` **[créature·neuf]** Coupe-jarrets — `4 35 30 40 35 30 35 35 25 35 30 13` ; Athlétisme 42, CàC (Bagarre 45, Base 40), Discrétion (Urbaine) 36, Esquive 37, Intimidation 49, Projectiles (Arbalète) 33 ; À distance (Arbalète) +9 (60), Arme (Dague, Coup-de-poing) +6, Armure 1 — `absent` en `creatures` (sonde `git grep -n -i "coupe-jarret" -- src/data projets` : seulement `careerLevels#ranconneur-1`/`ranconneur-5e-1` = `homonyme` de niveau de carrière, et campagnes `arene`)
- `LRC 009 l.21-29` **[créature·neuf]** Cultiste de la Main Pourpre — `4 40 45 35 35 35 35 30 40 40 30 13` ; Athlétisme 45, CàC (Base) 54, Esquive 45, Projectiles (Arbalète) 54 ; À distance (Arbalète) +9 (60), Arme +5, Armure 1 — `absent` ; voisin `creatures#cultiste` (LDB `4 30×10 12`, Arme +6)
- `LRC 009 l.33-45` **[créature·neuf]** Cultiste du Croc Jaune — `4 30 30 30 30 30 30 30 30 30 30 12` ; CàC (Base) 45, Esquive 40, Savoir (Skavens) 40 ; Arme (Dague) +5, Armure 1 ; veste de cuir, dague, fiole de musc skaven — `variante:creatures#cultiste` (caractéristiques identiques ; Arme +6 sans Armure au catalogue)

### 010 - Le déni des skavens (1)
- `LRC 010 l.17-27` **[règle-mécanique·neuf]** Score de preuves (compteur MJ caché) + Tableau du score (≥3 Indéniable ; −2 à 2 Déni plausible ; ≤−3 Déni total) ; modificateurs accordés en fin de sections — `absent` (sonde `git grep -n -i -E "score de preuves|score-de-preuves" -- src/data projets` = 0). Tables de déclinaison par lieu : LRC 079 l.41-50, 082 l.69-76, 090 l.18-24.

### 011 - Les Middenheimers et leur avis sur les skavens (2) — table portée par 012
- `LRC 011 l.7-13` **[règle-mécanique·neuf]** Changer le niveau d'acceptation d'un PNJ (Test de Charme Intermédiaire (+0) avec récit cohérent, ou preuve physique ; échec de 3 DR ou plus = renforce le déni ; ±1 au Score de preuves pour les PNJ « * » proches du Graf) — `absent`
- `LRC 012 l.9-16` **[table·neuf]** Les Middenheimers importants et leur avis sur les skavens (6 niveaux : Pleine acceptation / Acceptation modérée / partielle / Déni partiel / détaché / catégorique, avec liste nominative de PNJ par niveau) — `absent`

### 014 - Déroulement de l'aventure (3)
- `LRC 014 l.19-21` **[règle·neuf]** Vérole croûteuse (exposition 80 % dans marchés/tavernes/chapelles de Shallya de l'Altquartier, Ostwald, Sudtor, Venelle ; Rat Noyé : vérole jaune galopante) — maladie `present:maladies#verole-urticante` (LDB p.187, renvoi WFJDR) ; règle locale d'exposition : `absent` ; « vérole jaune galopante » : `absent` (sonde `git grep -n -i "galopante" -- src/data` : seule la `Courante galopante` LDB 20 existe)
- `LRC 014 l.35-48` **[table·neuf]** Chronologie des épisodes (jours 0 à 8) — table de scénario, `absent` (non mécanique)
- `LRC 014 l.56-81` **[table·neuf]** Rumeurs à Middenheim (9 entrées) et rumeurs dans l'Empire (10 entrées) — listes non numérotées/non aléatoires ; `absent`

### 015 - Factions ennemies (7)
- `LRC 015 l.9` **[groupe·republie]** Main Pourpre (Ordo Impedimentae, Ordo Terribilis, Ordo Novitiae) — `present:factions#main-pourpre` (EDOC) ; ordos : non vérifiés par entité
- `LRC 015 l.31-44` **[groupe·neuf]** Clan Skryre (Maliss Martyrizom) — `absent` de `groups.json`
- `LRC 015 l.46-50` **[groupe·neuf]** Clan Galeux (mercenaires de Maliss) — `absent` (`git grep -n -i "galeux" -- src/data` : seulement `spells.json`)
- `LRC 015 l.52-56` **[groupe·neuf]** Clan Scruten (Sous-Middenheim, Châtelain-chef de guerre Skrray) — `absent` en `groups` (mention `Scruten` dans `careers.json`/`creatures.json` desc : le Châtelain-Chef de guerre de Sous-Middenheim figure dans `creatures.json` l.13556)
- `LRC 015 l.58-62` **[groupe·neuf]** Pilleurs de Snikkit — `absent`
- `LRC 015 l.64-84` **[groupe·neuf]** Le Croc Jaune à Middenheim (culte ~25 membres ; incisive arrachée portée en collier ; réunions le 13 du mois) — `absent` (`git grep -n -i "croc jaune" -- src/data projets` : seulement `books.json` desc)
- `LRC 015 l.35-42` **[règle·neuf]** Codes secrets : Test d'Intelligence Accessible (+20), 1 indice par DR, 1 indice par quart d'heure — `absent`

### 016 - Rencontres souterraines (4) — lieux sans chiffres
- `LRC 016 l.7-27` **[lieu·neuf]** Égouts / tunnels supérieurs / tunnels inférieurs / Empire Souterrain (4 couches de la ville souterraine de Middenheim) — narratif, couches reprises comme colonnes de la table LRC 019 ; `absent` (`git grep -n -i "ville souterraine" -- src/data` = `species.json` seulement)

### 017 - Égoutiers (3)
- `LRC 017 l.13-23` **[créature·neuf]** Égoutier de Middenheim (Argent 2) — `4 40 30 40 35 35 35 30 30 35 30 13` ; Athlétisme 40, CàC (Base) 50, Discrétion (Souterrains) 40, Escalade 50, Esquive 40, Pari 40, Perception 40, Résistance 40, Rés. alcool 40 ; Arme (Épée) +8, Armure 2 ; épée, cotte de mailles, lanterne — `absent` en `creatures` (homonyme de niveau : `careerLevels#ratier-3`/`ratier-5e-3` « Égoutier », LDB p.60 / CRB). Réutilisé comme profil des gardes (LRC 023 l.43)
- `LRC 017 l.29-39` **[créature·neuf]** Raina Müs, sergent égoutier (Argent 3) — `4 47 33 55 47 52 33 33 45 60 53 23` ; Calme 70, Charme 63, Commandement 63, Focalisation (Dhar) 70, Langue (Magick) 60, Perception 72… ; Talents Ambidextre, Bon marcheur (Égouts), Destinée, Dur à Cuire, Fuite !, Guerrier né, Insignifiant, Magie des Arcanes (Sorcellerie), Magie mineure, Persévérant, Perspicace, Rat d'égout ; Arme (Épée et Lance +9, Dague +7), Armure 3 ; sorts mineurs Bruits, Secousse, Tendre l'oreille ; Arcanes Dégradation, Mauvais œil, Menace rampante, Perturbant — `absent` (sonde « Müs/Raina » : seulement mots dans `traits.json`/`locations.json`) ; sorts : non reconciliés un à un
- `LRC 017 l.9` **[groupe·neuf]** Égoutiers de Middenheim (guilde ; sergent par secteur) — `absent` en `groups`

### 018 - Exploration de la ville souterraine (6)
- `LRC 018 l.5-7` **[règle-mécanique·neuf]** Exploration : Test d'Orientation (lieu) ou de Pistage (piste) ; un seul testeur à l'avant, aide des autres ; nombre de Dangers dépend du résultat — `absent` (`regles.json` : pas d'entrée ; sonde `git grep -n -i -E "orientation.*(égout|souterrain)" -- src/data` = 0)
- `LRC 018 l.11-19` **[table·neuf]** Exemples d'objectifs et difficultés (Très Facile +60 … Très Difficile −30) — `absent`
- `LRC 018 l.23-32` **[table·neuf]** Dangers rencontrés selon les DR (+6 : 1 Danger dans la couche la plus profonde … −6 : 7 Dangers dans chaque couche) — `absent`
- `LRC 018 l.38-50` **[règle-mécanique·neuf]** Ordre des rencontres (50-75 % à l'aller), interruption, ordre de marche (2 de front) — `absent`
- `LRC 018 l.52-54` **[règle-mécanique·neuf]** Patrouille de Raina (remplace un Danger égouts/tunnels supérieurs) — `absent`
- `LRC 018 l.56-64` **[état·neuf]** Souillé — gagné avec À terre en milieu dégoûtant ; Statut Bronze 1 ; Tests de Sociabilité −2 DR ; blessé : Résistance Accessible (+20) sinon Blessure purulente (WFJDR p.186) ; levé seulement par lavage à l'eau claire ; non cumulable — `absent` (`etats.json` ids : assourdi, a-terre, aveugle, brise, empetre, empoisonne, en-flammes, extenue, hemorragique, inconscient, sonne, surpris, … ; aucun `souille`)
- `LRC 018 l.66` **[règle·neuf]** Coup de grisou ; Lampe Davrich n'enflamme pas les gaz — `present:trappings` (lampe de sûreté Davrich, `trappings.json` l.10899, WFJDR p.309) pour la lampe ; règle « n'enflamme pas » : `absent`

### 019 - Liste des Dangers (31)
Table portante : `LRC 019 l.15-41` **[table·neuf]** Tableau des Dangers rencontrés dans la ville souterraine (d100 × 4 colonnes Égouts / Tunnels supérieurs / Tunnels inférieurs / Empire Souterrain, avec renvois de colonne) — `absent` (sonde `git grep -n -i "croisement déroutant" -- src/data projets` = 0). Chacun des Dangers ci-dessous : **[règle-mécanique·neuf]**, `absent` sauf mention.
- `LRC 019 l.5-7` Agent du Croc Jaune (Discrétion opposée Perception ; peut être Raina Müs, Dr Lindwurm ou Karl Zeigenalter)
- `LRC 019 l.9-11` Araignée cachée (Perception Intermédiaire à 10 m ; sinon Surpris ; profil araignée géante WFJDR p.314) — créature `present:creatures#araignee-geante` (LDB p.314)
- `LRC 019 l.43-53` Artefact dangereux + **[table·neuf]** Tableau des artefacts (d10 : 1-4 cloche alarmante, 5-6 shuriken 1d10 Blessures + 1-3/10 lotus noir, 7-8 piège à hommes, 9-10 globe de vent toxique = nuage grisou puant 7 m + Exposition mineure Corruption) ; lotus noir : `present:trappings#lotus-noir` (LDB)
- `LRC 019 l.55-57` Bas de plafond (mouvement ÷2, Tests physiques −2 rangs sans Combattant en espace clos, arcs inutilisables, armes à feu 1 tir sans recharge)
- `LRC 019 l.59-77` Bête errante + **[table·neuf]** Tableau de bête errante (d10 : squig des cavernes, 1d10 snotlings, ours, 4 goules, araignée géante Grande, 1d10 mutants, pieuvre des tourbières, chacun avec Tempérament) — créatures `present:creatures#squig-des-cavernes`, `snotling`, `ours`, `goule-de-crypte`/`goule`, `araignee-geante`, `mutant`, `pieuvre-des-tourbieres` (LDB/GF) ; Tempérament : `absent`
- `LRC 019 l.79-81` Colonie de rats (CC 25, Arme +4 ; bottes 1 PA ; Athlétisme Intermédiaire sinon À terre) — `present:creatures#nuee-de-rats` (GF, `4 20 – 20 20 20 30 – 10 10 – 10`) comme voisin ; règle `absent`
- `LRC 019 l.83-85` Conduite d'évacuation (Perception Difficile (−20) ; Athlétisme Intermédiaire sinon Souillé)
- `LRC 019 l.87-89` Croisement déroutant (Orientation Complexe (−10) sinon 2 Dangers supplémentaires)
- `LRC 019 l.91-95` Éboulement (Perception Difficile (−20) ; Athlétisme Complexe (−10) ; 5 Dégâts)
- `LRC 019 l.97-99` Éclaireur skaven (clan Scruten ; guerrier des clans avec Perception 65 + Fuite !) — variante du `creatures#guerrier-des-clans`
- `LRC 019 l.101-105` Égoutiers de Raina
- `LRC 019 l.107-109` Escorte de vermines de choc (5 vermines de choc + 1 grands-crocs + 1 technomage)
- `LRC 019 l.111-113` Fantôme (vaincu ou apaisé en rendant les ossements, rayon 30 m, aux prêtres de Morr) — `present:creatures#fantome`
- `LRC 019 l.115-117` Fissure étroite / (2) (file indienne jusqu'au prochain Danger / aux 2 suivants)
- `LRC 019 l.119-121` Gang d'esclaves skavens (5 esclaves + 1 grandes-griffes)
- `LRC 019 l.123-125` Grande caverne
- `LRC 019 l.127-129` Le grisou blanc (inodore ; s'enflamme comme enflammé, étouffe comme noir)
- `LRC 019 l.131-133` Le grisou enflammé (Perception Complexe (−10) ; poche 2d10 m ; 5 %/m cumulés avec flamme nue ; 1d10 Blessures, Résistance Intermédiaire sinon À terre, 1 Assourdi + 1 Sonné + 1 En flammes) — états `present:etats#assourdi`, `sonne`, `a-terre`, `en-flammes`
- `LRC 019 l.135-137` Le grisou noir (Résistance Accessible (+20) par Round, assimilé à Résistance à l'alcool WFJDR p.129 ; mort en BE Rounds ; Détermination pour s'échapper)
- `LRC 019 l.139-141` Le grisou puant (poche 1d10 m ; Résistance Facile (+40) par Round sinon 1 Empoisonné) — état `present:etats#empoisonne`
- `LRC 019 l.143-147` Moisissure bleue (Savoir (Plantes) Complexe −10 / Savoir (Herbes) Très Difficile −30 ; spores 5 m, 1d10 Rounds ; Résistance Accessible sinon 1 Empoisonné + 1 par DR négatif)
- `LRC 019 l.149-151` Moisissure jaune (Savoir (Plantes) Facile +40 / (Herbes) Intermédiaire ; Aveuglé + 1 Blessure/Round hors armure et BE) — état `present:etats#aveugle`
- `LRC 019 l.153-155` Nid de rats géants (4 rats géants WFJDR p.316 ; ne poursuivent pas au-delà de 10 m) — `present:creatures#rat-geant`
- `LRC 019 l.157-159` Obstacle invisible (Perception Intermédiaire ; 1d10 Blessures ; Athlétisme sinon À terre)
- `LRC 019 l.161-163` Patrouille d'égoutiers (6 égoutiers ; corruptibles quelques pistoles)
- `LRC 019 l.165-167` Patrouille de guerriers des clans (5 guerriers + 1 grandes-griffes)
- `LRC 019 l.169-171` Patrouille de vermines de choc (5 vermines + 1 grands-crocs)
- `LRC 019 l.173-175` Source de Ghur (Résistance Complexe (−10) sinon Exténué pour qui perçoit les Vents ; Calme Difficile (−20) après Incantation, Incantation Imparfaite Mineure par DR négatif) — état `present:etats#extenue`
- `LRC 019 l.177-179` Surface glissante (Perception Difficile (−20) ; Athlétisme Complexe (−10) ; chute 0 m, Souillé dans les égouts)
- `LRC 019 l.181-195` Renforts : Chercher de l'aide / Cri d'alerte (limites : tunnels inférieurs 1+1 par Danger ; Empire Souterrain 5+10) + **[table·neuf]** Tableau des renforts skavens (d10 × 4 colonnes, délais en Rounds entre parenthèses) l.197-207 — `absent`
- `LRC 019 l.215-223` À la poursuite des skavens (dépense de Points de Destin = nombre de membres pour échapper à la mort) / Entrer dans l'Empire Souterrain — `absent`
- Agent / Escorte / Patrouille : créatures de support renvoyant aux profils LRC 008/017 (pas d'entité nouvelle).

### 020 - A-chat-rnement (1)
- `LRC 020 l.9` **[objet·neuf]** Rat-Koustikk (dispositif d'espionnage : rat réanimé mécanisé enregistrant le son, alimenté par un fragment de malepierre) — voir créature chapitre 022 ; `absent` (`git grep -n -i "koustikk" -- src/data projets` = 0)

### 021 - L'exter-minet-tion (1)
- `LRC 021 l.19-27` **[objet·neuf]** « Aissence de chât » (décoction vendue comme remède de la vérole urticante ; traité du Dr Lindwurm ; Savoir (Science/Remède) Facile (+40) pour constater l'imposture) — `absent` (sans valeur mécanique propre hors Test)

### 022 - Découvrir le Rat-Koustikk (3)
- `LRC 022 l.15-20` **[créature·neuf]** Le Rat-Koustikk — `5 25 – 20 30 25 35 – 15 15 – 3` ; Arme +3, Armure 1, Taille (Très petite), Vision nocturne — `absent` ; voisin `creatures#rat-geant`/`nuee-de-rats`
- `LRC 022 l.11-13` **[règle·neuf]** Détection du Rat-Koustikk aux 3 rencontres avec Schutzmann (Perception Complexe −10 puis Facile +40) — `absent`
- `LRC 022 l.32-46` **[règle·neuf]** Récompenses : PX et ajustements du Score de preuves (±1 à ±3) — `absent` (idem toutes les sections « Récompenses » : 033, 038, 042, 048, 049 l.205-210, 055, 061, 069, 074, 077, 081, 084, 088, 100)

### 023 - Éléments déclencheurs (2)
- `LRC 023 l.21-35` **[créature·neuf]** Snikkit, vermine de choc — `5 55 25* 35 35 55 50 30 30 25 20 11` (* un seul œil) ; CàC (Base 70, Parade 65), Discrétion (Urbaine) 60, Esquive 55, Perception 65 ; Arme (Lance courte) +7, Armure 3, Infecté, Pisteur, Vision nocturne — `absent` (sonde `Snikkit` = 0) ; voisin `vermine-de-choc`
- `LRC 023 l.39` **[règle·neuf]** Bande de Snikkit = Snikkit + 6 guerriers des clans ; Garde = 2d10+2 gardes + 2 sergents + 1 capitaine (profil égoutier) — `absent`

### 024 - La nouvelle Kommission de Schutzmann (2)
- `LRC 024 l.13-20` **[créature·neuf]** Ulrich Schutzmann, capitaine de la Garde (Or 1) — `4 64 37 58 48 57 36 34 57 57 54 18` ; Calme 80, Commandement 79, CàC (Base) 89 … ; Talents Coude-à-coude, Destinée, Discret, Effraction, Guerrier né, Lire/Écrire, Persévérant, Perspicace, Robuste, Savoir-vivre ; épée de cérémonie, heaume ouvert argenté — `absent` (sonde `Schutzmann` = 0)
- `LRC 023 l.57` **[service·neuf]** Offre de Schutzmann : réquisition d'équipements non magiques, hébergement raffiné, salaire 1 couronne d'or/semaine (jusqu'à 2 CO, LRC 025 l.11) — `absent`

### 025 - La Kommission (1)
- `LRC 025 l.5-11` **[groupe·neuf]** Kommission d'Enquête sur les Menaces Inconnues (sceau de Schutzmann = mandat ; armureries de la Garde) — `absent` (`Kommission` = 0)

### 028 - La poudre d'escampette / 030 - La traque / 031 - L'enquête (3)
- `LRC 031 l.21` **[lieu·neuf]** L'Épée et le Fléau (auberge du Nordtor, Gerhard Heller) : +10 aux Tests de Sociabilité pour une Carrière de guerrier — `absent`
- `LRC 031 l.44-49` **[lieu·neuf]** L'emporium de Stiefel (fournitures alchimiques, Freiburg) — narratif, `absent`
- `LRC 030 l.53` **[objet·neuf]** Reçu de l'emporium (3 CO 14/-) — valeur d'intrigue seulement (non entité)

### 032 - La confrontation (6)
- `LRC 032 l.29-38` **[créature·neuf]** Erich Kalzbad, Magister Impedimentae (Or 1) — `4 34 43 35 45 52 47 47 51 52 36 16` ; Évaluation 61, Focalisation (Dhar) 62, Langue (Langue sombre 61, Magick 66), Savoir (Chaos 57, Loi 53, Magie 53…) ; Talents Doué en calcul, Magie du Chaos (Tzeentch), Magie des Arcanes, Magie mineure, Perception de la magie, Suborneur… ; Arme (Épée) +7, Souffle 2 (Feu multicolore) — `absent` (`Kalzbad` = 0) ; sorts Flamme magique `present:spells#flamme-magique`, Feu bleu de Tzeentch `present:spells#feu-bleu-de-tzeentch` (EDOC), Feu spirituel `present:spells#feu-spirituel` (EDOC), Trahison de Tzeentch `present:spells#trahison-de-tzeentch` (LDB p.257) ; Chute, Déplacement d'objet : non reconciliés
- `LRC 032 l.19-21` **[mutation·neuf]** Troisième bras lance-flammes de Kalzbad (flamme bleue ; 1d10 Dégâts à tous sauf lui à une localisation au hasard ; génère des flammes animées ; Résistance Facile (+40) sinon 1 point de Corruption, l.48) — `absent` (pas dans `mutations.json` ; sonde `git grep -n -i "bras lance" -- src/data` = 0)
- `LRC 032 l.50-61` **[créature·neuf]** Flammes animées — `4 35 – 25 25 40 40 – – 30 – 7` ; Arme (Attaque enflammée) +5 (inflige 1 En flammes), Effrayé (Eau), Perturbant, Taille (Petite) ; très vulnérables à l'eau (un verre d'eau = bombe incendiaire) — `absent` (`git grep -n -i "flammes anim" -- src/data projets` = 0)
- `LRC 032 l.65-79` **[créature·neuf]** Mercenaire du Bouclier rouge — `4 35 38 38 36 34 36 35 25 33 31 12` ; Athlétisme 41, CàC (Base) 45, Intimidation 47, Projectiles (Arc) 47 ; À distance (Arc) +6 (50), Arme (Épée) +7, Armure (Corps) 1 — `absent` ; voisins `mercenaire-experimente` (MDG), `soldat-mercenaire-aguerri` (GF)
- `LRC 032 l.63` **[groupe·neuf]** Compagnie du Bouclier rouge (mercenaires de Bergsburg, chef Jurgen Muntz) — `absent`
- `LRC 032 l.91` **[objet·neuf]** 35 CO + document chiffré de Kastor Lieberung (aide de jeu, 101) — narratif

### 036 - Enquêtes (3)
- `LRC 036 l.79-91` **[créature·neuf]** Alfric « Demi-nez » Brisenclume, receleur nain (Argent 2) — `3 42 32 42 44 38 30 46 49 51 38 17` ; Évaluation 64, Ragot 68, Signes secrets (Voleurs) 52… ; Costaud, Criminel, Négociateur, Résistance à la Magie… ; Animosité (Elfes), Arme (Dague) +6, Haine (Peaux-vertes), Préjugé (Étrangers) — `variante:creatures#alfric-demi-nez-brisenclume` (MCLB p.39 : `3 42 32 42 44 38 30 36 49 41 38 16` → Dex 46 vs 36, FM 51 vs 41, B 17 vs 16)
- `LRC 036 l.23-35` **[lieu·neuf]** Cinq sanctuaires de Shallya (Larmes bénites/Osttor, Sainte-Agnete/Brotkopfs, La colombe et le cœur/Geldmund, Sainte Berta/Venelle, Larmes de la Dame/Ostwald) — narratif, sans valeur chiffrée ; `absent`
- `LRC 036 l.51-69` **[service·neuf]** Informateur Demi-nez : renseignements 1 à 12 pistoles (Petits Rois 10, Bleyden 2, Heiwardt 4, Grosse Meule 6, l'Homme ≥12) — `absent` (tarifs de scénario)

### 037 - Un abri (3)
- `LRC 037 l.23-28` **[créature·neuf]** Sœur Anais Nuhn, initié (Shallya) — `4 31 31 37 30 34 28 49 33 33 30 12` ; Crochetage 54, Escamotage 54 ; Béni (Shallya), Destinée, Fuite !, Lire/Écrire, Mains agiles — `absent`
- `LRC 037 l.32-48` **[créature·neuf]** Gottfried Jarmund, juriste, magus du culte (Or 1) — `4 28 35 30 28 39 27 35 55 39 55 10` ; Focalisation (Dhar) 49… ; Affable, Criminel, Double Vie, Ferveur ardente, Identité Secrète, Magie des arcanes (Démonologie), Magie du Chaos (Tzeentch)… ; Arme (Dague) +5 ; sorts mineurs Alerte, Choc, Fléchette, Pas léger, Putréfaction, Sommeil ; Arcane Bouclier anti-flèches, Bouclier magique, Effrayant ; Démonologie Manifestation de démon mineur `present:spells#manifestation-de-demon-mineur`, Octogramme `present:spells#octogramme` ; Tzeentch Trahison de Tzeentch — `absent` (`Jarmund` = 0)
- `LRC 037 l.116` **[règle·neuf]** Poursuite de chariot : distance initiale 4, Conduite d'attelage Accessible (+20) — renvoi `present:regles#poursuite` (LDB p.166), paramétrage `absent`

### 038 - Récompenses (2)
- `LRC 038 l.14-28` **[créature·neuf]** Max le Rançonneur, rançonneur (Bronze 5) — `4 40 28 39 35 30 27 32 32 35 31 15` ; Talents Destinée, Dur à Cuire, Guerrier né, Imperturbable, Infatigable, Très fort ; À distance (Arbalète) +9 (60), Arme (Coup-de-poing…) — `absent` (`Max le Ran` = 0)
- `LRC 038 l.30-46` **[créature·neuf]** Dierk Vormann, acolyte du culte de Tzeentch (Bronze 1) — `4 32 38 32 33 30 30 28 42 40 38 13` ; Langue (Magick) 52, Savoir (Chaos) 52 ; Destinée, Magie mineure, Perspicace ; Arme (Dague) +5 ; sorts mineurs Choc, Drain, Fléchette — `absent`

### 041 - Enquête (5)
- `LRC 041 l.65-76` **[créature·neuf]** Hannes (chef de bande, sbire de la Grosse Meule) — `4 55 50 45 35 30 30 30 30 65 45 16` ; Commandement 55, CàC (Base) 65, Esquive 45 ; Arme (Épée) +8, Armure (Veste de cuir) 1, Élite, Meneur — `absent` (occurrences « Hannes » : `names.json`, prénom dans `diligence-projet.json` « Johannes ») ; traits `present:traits#elite`, `traits#meneur`
- `LRC 041 l.78-87` **[créature·neuf]** Loup démoniaque / « Gentil toutou » (Lyca, animal de compagnie de Bhar) — `5 55 – 35 40 35 40 – 15 25 – 26` ; Arme (Mâchoire) +6, Armure 2, Coriace, Démoniaque 8+, Foulée, Furtif, Hurlement fantomatique, Infravision, Instable, Morsure 6, Mort-vivant, Peur 2, Pisteur, Rapide, Souffle 9 (Feu bleu), Taille (Grande) — `absent` (`git grep -n -i "loup d[ée]moniaque" -- src/data projets` = 0) ; trait « Hurlement fantomatique » à vérifier (`traits.json`, non sondé)
- `LRC 041 l.133-138` **[créature·neuf]** Zombies améliorés de Bhar — `3 40 – 40 40 5 10 15 – – – 16` ; Arme (Gourdin) +8, Brutal, Fabriqué, Infravision, Insensible à la douleur, Instable, Mort-vivant, Perturbant, Peur 2, Territorial — `absent` ; voisin `creatures#zombie` (LDB `4 15 – 30 30 5 10 15 – – – 12`)
- `LRC 041 l.115-190` **[lieu·neuf]** Windhund Transports & Cie (cour, entrepôt, sous-sol, laboratoire, chambre froide ; porte −10 Crochetage ; mur 2,5 m) — `absent`
- `LRC 041 l.11-41` **[lieu/groupe·neuf]** Guilde des Pigeons (pigeon voyageur, oiseau à trois yeux) — `absent`

### 042 - Récompenses (5)
- `LRC 042 l.20-42` **[créature·republie]** Grand vizir Bhar, nécromancien (Argent 3) — `4 42 37 32 55 45 37 40 62 54 49 18` — `present:creatures#grand-vizir-bhar` (MCLB p.106 ; mêmes caractéristiques ; emplacement LRC à ajouter ; sorts Drain, Éblouissant… non comparés un à un)
- `LRC 042 l.48-56` **[créature·republie]** L'horreur bleue de Bhar — `4 30 30 35 30 35 30 35 25 30 10 12` ; Arme (Griffes) +6, Corruption (Modérée), Démoniaque 9+, Feu de Tzeentch, Instable, Langue préhensile +3 (3 m), Peur 1 ; sorts Attaques en chaîne, Carreau, Explosion — `present:creatures#horreur-bleue` (EDOC p.85 : mêmes caractéristiques, traits arme(Griffes) 6/corruption modérée/démoniaque 9/feu-de-tzeentch/instable/peur 1, sans Langue préhensile ; écart = Langue préhensile +3) ; voisin `horreur-bleue-de-tzeentch` (GF `4 30 40 30 40 35 30 35 30 30 10 14`)
- `LRC 042 l.62-70` **[créature·neuf]** Theodor, cultiste et gérant de Windhund — `4 45 30 45 40 35 30 30 28 30 30 19` ; Conduite d'attelage 40, CàC (Base) 55, Esquive 40, Savoir (Tzeentch) 38 ; Dur à Cuire ; Arme (Hache) +8 — `absent`
- `LRC 042 l.72-78` **[créature·neuf]** Chiens de Theodor (Brute, Force, Bettë) — `4 25 – 40 30 35 25 – 15 10 15 11` ; Arme (Morsure) +7, Brutal, Bestial, Foulée, Immunité Psychologique, Nerveux, Rapide, Taille (Moyenne), Vision nocturne — `absent` ; voisin `creatures#chien` (LDB `4 25 – 20 20 35 30 – 15 10 15 5`)
- `LRC 042 l.7-12` **[règle·neuf]** Récompenses PX (voir 022)

### 044 - Le dernier des Wittgenstein / 045 - Le Sceptre contre-attaque (4)
- `LRC 045 l.13-21` **[créature·neuf]** Felix von Rosam, cultiste supérieur du Sceptre de Jade, héritier (Or 1) — `4 33 36 38 44 41 32 51 46 45 63 15` ; Charme 69, Savoir (Chaos 49, Slaanesh 61), Signes secrets (Sceptre de Jade) 68 ; Affamé, Arme (Épée) +7, Corruption (Mineure) ; amulette du Sceptre de Jade, parchemin magique (Aura de Consentement), boîte de langues d'alouette — `absent` ; sort Aura de Consentement `absent` (sonde index : aucun `consentement`)
- `LRC 045 l.27-37` **[créature·neuf]** Blanca Emrich, cultiste supérieur du Sceptre de Jade, héritier (Or 1) — `4 47 24 42 38 48 52 46 37 33 28 13` ; CàC (Fléau) 52 ; Arme (Fléau) +9, Armure 1, Corruption (Mineure), Rage ; 4 doses de mystracine — `absent` ; `present:trappings#mystracine` (LDB p.307)
- `LRC 045 l.43-53` **[créature·neuf]** Acolytes du Sceptre de Jade (quatre ruffians) — `4 30×10 12` ; Savoir (Chaos) 34, Signes secrets (Sceptre de Jade) 38 ; Arme (Épée) +7, Armure 1 — `absent` ; voisin `cultiste`
- `LRC 045 l.21,37` **[objet·neuf]** Amulette du Sceptre de Jade (signe de culte) — `absent` (sans valeur mécanique)

### 047 - La Complainte du Ciel (2)
- `LRC 047 l.78-90` **[créature·neuf]** Gotthard Wallenstein, marchand (Argent 5) — `4 45 30 32 30 47 42 43 46 41 43 13` ; Marchandage 68, Pari 63… ; Baratiner, Chanceux, Escroquer, Identité Secrète, Négociateur, Noblesse, Noctambule, Suborneur… ; Arme (Rapière) +7, Corruption mentale (Accro à l'adrénaline), Préjugé (…) ; 1d10 doses de Délice de Ranald, fleur de lune et/ou mystracine — `absent` (`Wallenstein` : seul `locations.json`) ; drogues `present:trappings#delice-de-ranald`, `fleur-de-lune`, `mystracine` (LDB) ; mutation `present:mutations#accro-a-l-adrenaline` (LDB p.185)
- `LRC 047 l.9-35` **[lieu·neuf]** La Complainte du Ciel (propriétaire Martina Graf, vigile Galzara, servante Heidi ; salle Verdra ; salle de torture / Caverne des Secrets) — `absent`

### 049 - La tentative de dissimulation (3)
- `LRC 049 l.143-151` **[créature·neuf]** Eunice Hasche, chercheur humain (Argent 5) — `4 34 34 37 55 43 28 33 57 51 43 18` ; Recherche 77, Pari 72, Langue (Classique 72, Tiléen 67)… — `absent` (`Hasche` = 0)
- `LRC 049 l.161-173` **[créature·neuf]** Karl Zeigenalter, espion du Croc Jaune (Argent 3) — `4 39 34 33 32 31 44 42 36 41 51 13` ; Ragot 81, Marchandage 71, Subornation 61 ; Affable, Baratiner 4, Négociateur, Sociable 3… ; Arme (Dague) +5 — `absent`
- `LRC 049 l.179-189` **[créature·neuf]** Gaius Stummzunge, espion du Croc Jaune (Argent 3) — `4 44 34 54 40 31 44 42 31 41 25 21` ; CàC (Bagarre 64, Base 64) ; Combat déloyal 2, Dur à Cuire, Riposte, Très fort… ; Arme (Coup-de-poing +9, Dague +7), Armure 1 — `absent`

### 053 - Au voleur ! (1)
- `LRC 053 l.59-76` **[créature·neuf]** Bors Sirk, prêtre de Ranald (Argent 1) — `4 30 29 40 33 36 30 47 41 50 43 15` ; Crochetage 67, Escamotage 72, Prière 58 ; Béni (Ranald), Chat de gouttière, Criminel, Doigts de fée, Effraction, Invocation (Ranald), Visions sacrées… ; À distance (Arbalète de poing) +7 (10), Arme (Dague) +6, Armure 1 — `absent` (`Bors Sirk` = 0)

### 054 - Démanteler le Croc Jaune (2)
- `LRC 054 l.19-37` **[objet·neuf]** Contenu du coffre de la Planque (amulette tête de chat, carte, bannière/écusson du clan Galeux, boucle d'oreille runique skaven, jambière, shuriken triangulaire, télescope, fiole de lotus noir, documents Ansten Krohn, fromage, caquelon, ours en peluche) — objets d'intrigue sans règle sauf shuriken et lotus noir ; `present:trappings#lotus-noir` ; shuriken `absent` en trapping (sonde `git grep -n -i "shuriken" -- src/data projets` non lancée hors LRC 019 l.51)
- `LRC 054 l.39-45` **[objet·neuf]** Carte du Fort d'Airain annotée (« Krisstal d'imortalité ») — objet d'intrigue

### 055 - Récompenses (2)
- `LRC 055 l.17-25` **[créature·neuf]** Kritik le Souillé, skaven du clan Scruten (lieutenant) — `5 50 50 30 40 40 35 30 30 50 20 16` ; Athlétisme 60, Commandement 45, CàC (Base) 65, Intimidation 50, Projectiles (Poudre noire) 55 ; À distance (Pistolet à malepierre) +8 (30), Arme (Épée) +7, Armure 3, Cornes (Asymétriques) +3, Mutation (+1 PA à la Tête), Vision nocturne — `absent` (`Kritik` = 0) ; mutation `present:mutations#cornes-asymetriques` (LDB p.184)
- `LRC 055 l.27-35` **[créature·republie]** Pwa-Niar le rat ogre — `5 50 15 60 50 40 45 30 11 30 15 38` ; CàC (Base) 65, Savoir (Poignarder) 22 ; Arme (Épée) +10, Armure 1, Attaque caudale +9, Infecté, Maladie (Fièvre du rongeur), Taille (Grande), Vision nocturne — `variante:creatures#rat-ogre` (LDB `5 35 10 55 45 35 45 25 10 25 15 30`, Arme +9, Stupide) ; voisins `rat-ogre-fonctionnel`, `rat-ogre-augmente` (GF)

### 057-061 - Assassinats (3)
- `LRC 057 l.5-12` **[groupe·republie]** Clan Eshin à Middenheim — `present:groups#clan-eshin` (LRCC 14 l.3 ; emplacement LRC à ajouter)
- `LRC 061 l.20-34` **[créature·neuf]** Riktus Tussek, maître assassin du clan Eshin — `6 62 64 42 45 55 65 55 45 55 30 21` ; Athlétisme 80, Discrétion (Urbaine) 75 (+6 DR via Furtif), Esquive 85, Projectiles (Lancer) 84 ; Assaut féroce, Chanceux 2, Combat instinctif, Distraire, Dur à Cuire, Frappe blessante 2, Impitoyable 2, Maîtrise du combat 2, Maniement de deux armes, Pas de côté, Tir précis 3, Tir sûr 3 ; À distance (Lames de jet) +9 (8), Attaque caudale +6, Arme (Épée) +8, Furtif, Grimpant, Immunité Psychologique, Infravision, Protection 8+ — `absent` ; voisins `creatures#maitre-assassin` (GF `5 90 90 45 45 90 60 65 90 70 20 16`), `assassin`
- `LRC 061 l.34` **[règle·neuf]** « Vif-vif comme l'éclair » : esquive toutes les attaques à distance (hors Poudre noire) — `absent`
- `LRC 061 l.36-40` **[objet·neuf]** Cape des ombres (objet magique : Protection 8+ et Furtif ; l'ôter = Athlétisme Intermédiaire (+0), échec : Protection 9+, 10+, puis détruite) — `absent` (`git grep -n -i "cape des ombres" -- src/data projets` = 0) ; lames de jet et poison de lotus noir (4 fioles) `present:trappings#lotus-noir`, lames de jet `absent`

### 063 - Le point sur les faits (6)
- `LRC 063 l.63-75` **[créature·neuf]** Siegfried Prunkvoll, chevalier commandeur (Or 2) — `4 58 31 55 32 54 49 37 25 44 24 15` ; Arme (Épée) +11, Armure 5, Préjugé (…) ; armure de plates complète magique (compte comme Magique, 0 Enc en ensemble complet) — `absent` (`Prunkvoll` = 0)
- `LRC 063 l.75` **[objet·neuf]** Armure de plates complète magique de Prunkvoll (Armure 5 au profil, 0 Enc porté en ensemble) — `absent`
- `LRC 063 l.173-179` **[créature·neuf]** Katarina Todbringer, noble (Or 3) — `4 38 32 31 31 42 32 44 29 37 51 12` ; Charme 71, Commandement 66, Subornation 61, Musicien (Luth) 59 ; Affable, Attirant, Imperturbable, Noblesse… — `absent` (`Katarina` = 0)
- `LRC 063 l.179` **[objet·neuf]** Pendentif doré des Todbringer (3 PA à toutes les Localisations + Résistance à la Magie 3 ; valeur 25 CO vs 250 CO connaissant) — `absent`
- `LRC 063 l.132-158` **[règle-mécanique·neuf]** Plaidoirie : Test de Charme Intermédiaire (+0) par orateur, DR additionnés + Score de preuves, +1 par témoin (Hasche, Bors, Jacko Chantrille), −5 à +2 comportement, +2 Champion du Graf, +1 par Or/Guerrier professionnel/fidèle d'Ulric ; **[table·neuf]** Résultats de la plaidoirie (≥5 irréfutable 250 CO … ≤−4 classé sans suite 50 CO ; rencontres évitées 0-3 ; attitude des Middenheimers ±) ; ressources par bienfaiteur (Katarina / Boris / Prunkvoll) — `absent`
- `LRC 063 l.29-47` **[règle·neuf]** Incident diplomatique « Le courroux de Kärzburdger » — narratif ; `absent`

### 064 - Rencontres (7)
- `LRC 064 l.27-39` **[créature·neuf]** Heimrad Gaffel, capitaine de la Garde (Or 1) — `4 62 31 56 44 63 42 30 41 64 56 23` ; Athlétisme 77, Escalade 86, Perception 83… ; Désarmer, Dur à Cuire, Frappe assommante, Maîtrise des dés, Menaçant… ; À distance (Pistolet) +8 (20), Arme (Épée) +9, Armure 2 — `absent` ; épée avec l'Atout Raffiné
- `LRC 064 l.53-65` **[créature·neuf]** Heinrich le Siffleur, cambrioleur (Argent 3) — `4 32 33 55 35 65 65 69 40 65 40 17` ; Crochetage 99, Esquive 95, Intuition 95… ; Chanceux 3, Chat de gouttière, Doigts de fée, Effraction, Grimpeur, Souplesse féline… — `absent`
- `LRC 064 l.75-87` **[créature·neuf]** Espion du Croc Jaune (Argent 3) — `4 44 34 33 32 31 42 42 31 41 41 13` ; Signes secrets (Skavens) 41 ; Arme +7 — `absent` ; voisin Karl Zeigenalter / Gaius Stummzunge (049)
- `LRC 064 l.103-115` **[créature·neuf]** Jannick Warsteiner, garde du Croc Jaune (Argent 3) — `4 58 36 46 55 36 32 31 55 67 53 20` ; CàC (Bagarre 88, Base 78), Savoir (Middenheim) 75 ; Coup puissant 2, Criminel, Guerrier né, Menaçant… ; Arme (Dague) +8 — `absent`
- `LRC 064 l.149-161` **[créature·neuf]** Cavalier du Fléau (mercenaire des Principautés Frontalières, chef Lobar Zumborski) — `4 50 40 45 30 30 45 30 30 30 30 13` ; Chevaucher 60, Projectiles (Poudre noire) 45 ; Cavalier émérite, Guerrier né ; À distance (Pistolet) +8 (20), Arme +8, Armure 2 ; cheval de selle — `absent`
- `LRC 064 l.187-197` **[créature·neuf]** Esclavagiste skaven du clan Galeux — `5 45 40 30 40 40 45 30 30 30 20 14` ; Piégeage 45, Pistage 55, Projectiles (Fronde) 60 ; Discret, Frappe assommante, Tireur de précision ; À distance (Fronde) +6 (60), Arme +7, Armure 1, Infecté, Pisteur, Vision nocturne ; piège à homme, fronde, corde — `absent`
- `LRC 064 l.199-211` **[objet·neuf]** Piège à homme — 18/-, Enc 2, Disponibilité Commune, Allonge Personnelle, BF+4 (10) à la jambe, Rapide, Perforante, Immobilisante ; Force Complexe (−10) pour l'ouvrir ; déclenché par Test de Piégeage opposé à Perception ; enchaîné = immobilise, sinon État Empêtré — `absent` (sonde `git grep -n -i -E "pi[eè]ges? [aà] hommes?" -- src/data projets` = 0) ; homonyme approchant `trappings#piege-a-animaux` (LDB p.303, enc 1, 2/6)
- `LRC 064 l.117-134, 163-176, 5-22` **[règle·neuf]** Rencontres de campagne (Réfugiés, Menace dans les égouts, Fauteurs de trouble ; 3 à 5 rencontres entre l'audience et le Piquet) — narratif, `absent`

### 066 - Vous ne passerez pas / 067 - Enquêtes / 068 - Aux bonnes victuailles de Lachmann (4)
- `LRC 066 l.9` **[règle-mécanique·neuf]** La Faim noire (skavens privés de nourriture : faiblesse puis folie, frénésie dévorante) — `absent` (`git grep -n -i "faim noire" -- src/data projets` = 0) ; états/psychologies liés `present:psychology#frenesie` (LDB p.190) ; trait `Affamé` `present:traits#affame` (LDB p.338)
- `LRC 068 l.111-121` **[créature·neuf]** Guerriers des clans affamés (meute Folgriff, clan Galeux) — `5 30 30 21 23 30 35 30 15 10 10 7` ; Affamé, Arme (Mains nues) +3, Frénésie, Infecté, Vision nocturne — `absent` ; voisin `guerrier-des-clans`
- `LRC 068 l.130-138` **[créature·neuf]** Grandes-griffes Rikkhin — `5 38 30 30 35 45 35 30 30 25 20 11` ; Affamé, Arme (Épée) +7, Armure 1, Frénésie, Infecté, Vision nocturne ; casque, armure de cuir, épée rouillée — `absent`
- `LRC 068 l.67` **[règle·neuf]** Spectacle d'horreur : Calme Difficile (−20), échec = 1 point de Corruption — `absent`

### 073 - La mine (4)
- `LRC 073 l.31-52` **[objet·neuf]** Foreuse à malepierre — Prix N/A, Enc 2 (partagé entre 2 porteurs), Disponibilité « Skryre uniquement », portée Longue, +12, Épuisante, Lente, Malepierre, Perforante ; tunnel 1,5 m ø à Mouvement 2 ; 2 utilisateurs (pointe + condensateur) — `absent` (`git grep -n -i "foreuse" -- src/data projets` : seulement `trappings.json` desc d'atelier) ; **groupe réservé : « Skryre » — absent de `groups.json`** (voir en-tête)
- `LRC 073 l.47-52` **[table·neuf]** Maladresse de la foreuse (1d10 : 1 effondrement 1d10 Dégâts + Empêtré ; 2-6 panne, Métier (Ingénierie) Très Difficile (−30) ; 7-8 surchauffe +16 Dégâts puis explosion ; 9-0 explosion +12 avec Explosion 5) — `absent`
- `LRC 073 l.56-58` **[objet·neuf]** Barils de poudre aux armoiries Kärzburdger (12 ; comptent comme bombes WFJDR p.295, Enc 2, ×2 dégâts aux structures) — `present:trappings#bombe` (LDB p.295) pour le renvoi ; règle `absent`
- `LRC 073 l.23-29` **[règle·neuf]** Allumage de la mine (sections non lues en détail)

### 076 - Le village de Gladbeich / 077 - Récompenses (4)
- `LRC 076 l.65-69` **[table·neuf]** Le chat et la souris (Test de Pistage Intermédiaire : DR ≥4 / 0-3 / ≤−0 → délais de la rencontre, −10 ou −20 vision) — `absent`
- `LRC 077 l.16-29` **[créature·republie]** La Bête, griffon muté — `6 55 45 50 50 45 60 – 20 40 – 66` ; Arme (Serres) +9, Armure 2, Corruption (Mineure), Langue préhensile (Dents aiguisées) +8 (10), Morsure (Bec crochu) +9, Perturbant (Cris terribles), Rage, Taille (Énorme), Vision nocturne ; « Mauvaise passe » (Blessures diminuées) — `variante:creatures#griffon` (LDB `6 50 – 50 50 45 60 – 20 40 – 76`, Arme 9, Armure 1, Vol 80)
- `LRC 077 l.31-46` **[créature·neuf]** Veronika Troger, guide — `4 30 53 32 43 30 33 40 30 44 31 19` ; Projectiles (Arc 63, Fronde 58), Survie en extérieur 45 ; Tir précis 2, Tireur de précision, Nomade… ; À distance (Arc) +8 (50) — `absent`
- `LRC 077 l.52-58` **[créature·neuf]** Krat Krotordu, apprenti technomage — `5 30 45 30 30 40 45 30 40 30 20 12` ; Projectiles (Armes à distance skaven) 60 ; À distance (Pistolet à malepierre) +8 (30), Arme (Fémur aiguisé) +7, Armure 2, Infecté — `absent` (`Krotordu` = 0) ; variante voisine `creatures#apprenti-technomage` (GF `5 30 45 30 30 45 45 35 50 20 20 11`)

### 079 - Départ de Middenheim (2)
- `LRC 079 l.15-19` **[table·neuf]** Route menant au Fort d'Airain (3 étapes ; chevauchée rapide : Résistance Complexe (−10) / Difficile (−20) sinon Exténué cavalier et cheval ; 1 journée / 1 journée / 2 jours) — `absent`
- `LRC 079 l.41-50` **[table·neuf]** Preuves d'ignorance (Score de preuves vs sort du Croc Jaune : Indéniable / Déni plausible / Déni total ; +2 PA d'armure aux cultistes en Déni total) — `absent`

### 080 - Hovelhof (1)
- `LRC 080 l.49-61` **[créature·neuf]** Valeria Roth, contrebandier (Bronze 3) — `4 33 29 35 30 48 55 47 31 41 31 13` ; Conduite d'attelage 60, Discrétion (Rurale) 65 ; Affable, Criminel, Sociable… ; Arme (Épée) +7, Armure 1 ; mule et charrette (38 barils de bière, 2 barils de poudre) — `absent` ; voisin `creatures#contrebandier` (GF `4 30 30 30 40 40 40 30 30 40 30 12`)

### 082 - Le Piquet (9)
- `LRC 082 l.193-205` **[créature·neuf]** Commandant Emmiline von Kärzburdger, officier (Or 1) — `4 52 50 34 51 50 34 36 32 48 48 17` ; Commandement 69, Projectiles (Poudre noire) 69 ; Rechargement rapide… ; À distance (Pistolet) +8 (20), Arme (Rapière) +7, Armure 3 (5 en combat) — `absent`
- `LRC 082 l.225-237` **[créature·neuf]** Prêtresse Hildegund Froiz, prêtre sergent (Argent 3) — `4 49 30 45 50 49 32 28 39 51 38 19` ; Prière 53 ; Béni (Myrmidia), Cœur vaillant, Invocation (Myrmidia)… — `absent` (`Hildegund` : seul `names.json`)
- `LRC 082 l.249-261` **[créature·neuf]** Artilleur Degni Rulsson, maître ingénieur (Argent 4) — `3 37 45 33 51 46 29 61 50 48 26 17` ; Métier (Ingénieur) 71 ; Artilleur 3, Bricoleur, Maître artisan (Ingénieur), Résistance à la Magie… ; Arme (Marteau) +4 (Inoffensive) — `absent`
- `LRC 082 l.269-279` **[créature·neuf]** Intendant Willus Habicht, valet (Argent 5) — `4 24 26 38 37 43 46 32 41 25 42 11` ; cachette 164 CO — `absent`
- `LRC 082 l.285-295` **[créature·neuf]** Capitaine de cavalerie Tylik, sergent de cavalerie légère (Or 1) — `4 54 47 46 38 40 47 30 29 27 29 15` ; Acrobaties équestres, Cavalier émérite, Claquer le fouet, Tir rapide… ; À distance (Arc) +7 (50), Arme (Dague +6, Épée +8, Lance +10), Armure 3 — `absent`
- `LRC 082 l.303-315` **[créature·neuf]** Sergent Otfried Brantner, sergent/cultiste (Argent 5) — `4 43 37 34 47 35 30 33 39 34 30 14` ; Signes secrets (Croc Jaune) 49 ; Arme (Épée) +7, Armure 2 — `absent`
- `LRC 082 l.323-335` **[créature·neuf]** Soldats en garnison — `4 50 40 35 40 30 30 30 30 40 25 15` ; Coude-à-coude, Rechargement rapide ; À distance (Arbalète) +9 (60), Arme (Épée ou Hallebarde) +7 — `absent`
- `LRC 082 l.341-353` **[créature·neuf]** Archers à cheval ungols (Argent 4) — `4 50 45 40 35 30 45 30 30 35 30 13` ; Acrobaties équestres, Cavalier émérite ; À distance (Arc long) +8 (100), Arme (Dague +6, Épée +8, Lance +10), Armure 1 ; cheval de guerre léger — `absent`
- `LRC 082 l.136-190` **[lieu·neuf]** Le Piquet (casernes, entrepôt, sanctuaire, écuries, mur) — `absent`

### 083 - Le clan Galeux passe à l'attaque ! (3)
- `LRC 083 l.44` **[règle·neuf]** Fort d'Airain chargé en Dhar (Seconde vue ; sorts Dhar +2 DR, autres Vents −1 DR) — `absent`
- `LRC 083 l.145` **[maladie·neuf]** Flux sanglant à Incubation 1 jour (variante du Flux sanglant WFJDR p.187, Résistance Accessible (+20) quotidienne, guérison le lendemain) — `variante:maladies#flux-sanglant` (LDB p.187 ; 5e `flux-sanglant-5e`)
- `LRC 083 l.133-137` **[règle·neuf]** Artisanat nain : armes/outils marqués de runes de guilde identifiables par Degni — narratif

### 085 - Dans les montagnes du Milieu (1)
- `LRC 085 l.23-29` **[objet·neuf]** Bombe calcinante de Degni — 3 CO, Enc 0, Exotique, portée BF, +14, Dangereuse, Explosion 3, Percutante, Perforante ; 2 exemplaires par artilleur — `absent` (`git grep -n -i "calcinante" -- src/data projets` = 0) ; homonymes de classe : `trappings#bombe-incendiaire` (LDB p.295), `bombe-explosive` (AA)

### 086 - Les montagnes malveillantes (6)
- `LRC 086 l.5-19` **[table·neuf]** Dangers du voyage vers Karak Skygg (Test d'Orientation → DR : Serpent !, Survivants du clan Galeux, Fantôme vengeur, Météo peu clémente, Jeune vouivre) — `absent`
- `LRC 086 l.9-37` **[règle·neuf]** Météo peu clémente (tente : Dextérité Très Difficile (−30) étendu 5 DR ; Résistance Intermédiaire par quart d'heure sinon Exténué ; hypothermie : 1d10 perdu à chaque Caractéristique) — `absent` (états `present:etats#extenue`)
- `LRC 086 l.42-58` **[maladie·neuf]** Mal des montagnes (Résistance Accessible (+20), Incubation 1d10 h, Durée 2 jours de repos, malaise, nausée ; aggravation Résistance Complexe (−10) : Exténué + Sonné) — `absent` (`git grep -n -i "mal des montagnes" -- src/data projets` = 0 ; `maladies.json` : `mal-de-mer` (MDG) seul voisin)
- `LRC 086 l.68-79` **[créature·republie]** Serpent — `3 40 – 30 25 25 40 – 5 45 – 8` ; À sang-froid, Arme +5, Armure 1, Bestial, Rapide, Taille (Petite), Venin (Intermédiaire) — `present:creatures#serpent` (LDB p.317 ; mêmes valeurs ; emplacement LRC à ajouter)
- `LRC 086 l.81-92` **[créature·republie]** Fantôme vengeur — `6 30 – 30 30 10 30 20 15 15 – 10` ; Arme +6, Éthéré, Infravision, Instable, Mort-vivant, Peur 2, Rage, Territorial (Lieu de la mort) — `variante:creatures#fantome` (LDB mêmes caractéristiques ; le catalogue n'a ni Rage ni Territorial)
- `LRC 086 l.96-107` **[créature·neuf]** Survivants du clan Galeux — `5 30 30 30 30 40 35 30 30 20 20 B=1d10*` (* généré aléatoirement) ; Arme (Épée, Bouclier) +7, Armure 1, Infecté, Maladie (Fièvre du rongeur), Nerveux, Pisteur, Vision nocturne — `absent` ; voisin guerrier-des-clans
- `LRC 086 l.109-122` **[créature·neuf]** Jeune vouivre — `4 50 – 55 50 15 45 – 10 40 – 38` ; Affamé, Arme +10, Armure 2, Attaque caudale +9, Bestial, Cornes +8, Taille (Grande), Venin (Complexe), Vol 90 — `absent` (`Jeune vouivre` : voisin `creatures#vouivre` LDB `4 55 – 60 55 15 45 – 10 50 – 84`)

### 087 - Le territoire des Chov'souris d'la Mort (3)
- `LRC 087 l.36-49` **[créature·neuf]** Bartog Foulcamp, diplomate gobelin de la nuit — `4 25 35 30 30 20 35 30 30 20 22 11` ; Combattant en espace clos, Rat d'égout ; Animosité (Tout), Arme (Épée) +7, Armure 1 — `absent` ; voisin `creatures#gobelin-de-la-nuit` (ZI `4 30 35 30 35 20 35 30 30 20 20 11`)
- `LRC 087 l.59-71` **[créature·neuf]** Caracaillasse, troll de pierre — `6 35 15 60 45 20 15 15 10 25 5 32` ; Combat instinctif, Déterminé ; Affamé, Arme (Merlin) +10, Armure 2, Coriace, Increvable, Infecté, Morsure +8, Régénération, Résistance… — `variante:creatures#troll` (LDB `6 30 15 55 45 10 15 15 10 20 5 30`) ; « troll de pierre » absent comme libellé
- `LRC 087 l.89-105` **[créature·neuf]** Gobelin de la nuit mal nourri — `4 25 35 30 30 20 35 30 30 20 – B=1d10+1` ; Affamé, Animosité (Tout), Arme (Bouclier, Épée) ; Combattant en espace clos, Rat d'égout — `variante:creatures#gobelin-de-la-nuit` (ZI `4 30 35 30 35 20 35 30 30 20 20 11`)

### 090 - Déroulement du scénario / 091 - Plan de Maliss (2)
- `LRC 090 l.18-26` **[table·neuf]** Preuves de l'existence des skavens — Karak Skygg (Indéniable / Déni plausible / Déni total : cloche sonnée 3 fois à l'entrée, tous les cultistes survivants présents) — `absent`
- `LRC 091 l.13-19` **[règle·neuf]** Quand sonne l'heure (cloche, imprévisibilité de Morrslieb) ; Solutions : cibler Maliss, révolte d'esclaves, sabotage — `absent`

### 093 - Karak Skygg (3)
- `LRC 093 l.25-37` **[table·neuf]** Rencontres dans Karak Skygg (1d100, 12 entrées : Tué à la tâche, Colonie de rats, Chaud devant, Gardes (6 vermines de choc Skryre), Esclaves skavens, Grondement, Esclaves, Technomages (1 PA, 25 % pistolet à malepierre), Incident de sécurité sanitaire, Esclaves du clan Galeux, Poussez-vous !, Cultistes) — `absent`
- `LRC 093 l.39-70` **[règle-mécanique·neuf]** Bluff (Charme opposé à Calme/FM), Combat (15 %/Round de renforts fortuits), Fuite (Discrétion Accessible (+20) étendu, 5 DR), Capture — `absent`
- `LRC 093 l.73-92` **[créature·neuf]** Griffe-Kassée, maître espion du clan Skryre (agent de Keubrulé) — `5 58 43 32 38 59 55 36 42 32 29 12` ; CàC (Base 67, Parade 62), Esquive 65, Projectiles (Ingénierie) 51 ; Discret, Prévoyant, Tir mortel ; À distance (Lance-fléchettes) +8 (10), Arme +7, Armure 2, Champion, Infravision, Morsure +5, Venin (Complexe) — `absent` (`git grep -n -i "lance-fl[ée]chettes" -- src/data projets` = 0)

### 094 - Lieux (13)
- `LRC 094 l.43-53` **[créature·neuf]** Tiktik le comptable, chef de meute du clan Skryre — `5 38 34 42 52 35 27 42 56 47 38 18` ; Dressage (Rat géant) 64 ; Chirurgie, Frappe assommante ; Arme (Attrape-coquin +8, Épée +8), Corruption (Mineure), Increvable, Infecté, Maladie (Fièvre du rongeur) — `absent` ; attrape-coquin `present:trappings#attrape-coquin` (AA p.96 : Défensive, Immobilisante, +BF+2 ; LRC : « considérez comme une lance avec Immobilisante et Inoffensive »)
- `LRC 094 l.81-93` **[créature·neuf]** Hetri Ruderoche, esclave naine — `3 43 28 34 42 23 29 40 37 35 38 14` ; Savoir (Montagnes du Milieu 52, Nains 65), Signes secrets (Patrouilleur des karak) 46 ; Bonnes jambes, Costaud, Déterminé, Résistance à la Magie ; Animosité (Elfes), Haine (Skavens) — `absent`
- `LRC 094 l.171-183` **[créature·neuf]** Seigneur de guerre Kratz, général du clan Galeux — `5 55 45 49 48 69 50 30 43 47 28 16` ; Commandement 48, CàC (Base) 75 ; Arme (Chaîne barbelée) +8, Champion, Coriace, Meneur, Rage, Vision nocturne — `absent` (`Kratz` : seul `names.json`)
- `LRC 094 l.219-231` **[créature·neuf]** Hermann von Talg, maître ingénieur (Argent 4) — `4 40 51 38 40 39 32 38 41 41 26 15` ; Métier (Ingénieur) 53, Projectiles (Poudre noire) 66 ; Artilleur, Bricoleur… ; À distance (Pistolet) +8 (20), Arme (Dague) +5 — `absent`
- `LRC 094 l.291-299` **[créature·neuf]** Trois-Zyeux, sonneur de cloche et garde du corps rat-ogre — `5 45 10 55 45 35 45 25 10 25 15 30` ; Arme +11, Corruption (Mineure), Infecté, Stupide, Taille (Grande), Vision nocturne — `variante:creatures#rat-ogre` (LDB CC 35, Arme +9)
- `LRC 094 l.303-317` **[créature·neuf]** Janna Eberhauer, maître sorcier (Or 1) — `4 43 27 30 32 52 54 37 58 53 55 14` ; Focalisation (Azyr) 68, Langue (Magick 73) ; sorts mineurs Alerte, Coup de vent, Éblouissant, Flamme magique, Fléchette, Lumière, Repères, Serrure ouverte, Sommeil ; Arcane Arme aethyrique, Armure aethyrique, Attaques en chaîne, Bouclier anti-flèches, Envol, Téléportation ; Domaine Arc de T'Essla `present:spells#arc-de-t-essla`, Bouclier céruléen `present:spells#bouclier-ceruleen`, Ironie du Destin `present:spells#ironie-du-destin`, Le Premier/Second Signe d'Amul `present:spells#le-premier-signe-d-amul`/`le-second-signe-d-amul`, Maudit (non trouvé comme sort) — créature `absent` en `creatures` (`git grep -l -i eberhauer` : seulement `pregens.json`, à vérifier : non ouvert)
- `LRC 094 l.57-63` **[lieu·neuf]** Les fourneaux de Karak Skygg (éteindre ralentit les treuils) — narratif
- `LRC 094 l.185-201` **[lieu·neuf]** L'arsenal secret (500+ barils, 10 intacts = effet de bombe ; Perception Complexe (−10) pour les barils pourris, Savoir (Science) Facile (+40)) — `absent`
- `LRC 094 l.203-213` **[lieu·neuf]** Ateliers du clan Skryre (+20 aux Tests de Discrétion ; Savoir (Ingénierie) Facile (+40)) — `absent`
- `LRC 094 l.257-273` **[règle·neuf]** La raffinerie / Brûlure chimique (malefioul : 10 % d'aspersion, Esquive Intermédiaire, 1d10+2 Dégâts ; chute dans une cuve = −1 Point de Destin) — `absent` (`git grep -n -i "malefioul" -- src/data projets` = 0)
- `LRC 094 l.275-283` **[objet·neuf]** Le canon briselune (cylindre de bronze ~55 m, broches à induction, cristal de malepierre pure) — `absent` (`briselune` = 0)
- `LRC 094 l.19-23` **[lieu·neuf]** La fosse (Résistance Accessible (+20) à l'air vicié) — `absent`
- `LRC 094 l.25-155` **[lieu·neuf]** Strates de Karak Skygg (Halls de Valaya, Halls de la Hache, Forges, Sommet) — `absent` (`Karak Skygg` = 0)

### 095 - Le génie du mal (4)
- `LRC 095 l.29-41` **[créature·neuf]** Maliss Martyrizom, maître technomage — `5 50 62 46 55 67 35 65 64 66 20 20` ; Athlétisme 87, Métier (Ingénieur) 90, Recherche 89, Projectiles (Poudre noire) 75 ; Artilleur, Bricoleur, Inébranlable, Rechargement rapide, Tireur de précision ; À distance (Pistolet à malepierre) +8 (30), Arme (Hallebarde à malelame) +9, Armure 3, Infecté, Vision nocturne — `absent` (`Maliss`/`Martyrizom` = 0) ; hallebarde à malelame : voisin `trappings#malelame-a-deux-mains` (ZI, BF+5, Zap)
- `LRC 095 l.21-27` **[créature·neuf]** Joli rat blanc à poil long du Grand Méchant — `6 35 – 24 30 52 48 – 15 15 – 7` ; Arme +4, Bestial, Dressé (Divertir, Guerre), Infecté, Nerveux, Taille (Petite), Vision nocturne — `absent` ; traits `present:traits#dresse-guerre`, `traits#dresse-divertir`
- `LRC 095 l.43-45` **[objet·neuf]** Générateur de malebrume (une Action ; non-skavens : Résistance Difficile (−20) sinon Empoisonné) — `absent` (`malebrume` = 0)
- `LRC 095 l.47-49` **[objet·neuf]** La malebarde (hallebarde de Maliss + accumulateur de malefoudre ; touché : Résistance Intermédiaire (+0) sinon Sonné) — `absent` (`malebarde` = 0)

### 096 - Viser la lune ! (3)
- `LRC 096 l.5-17` **[règle·neuf]** Canon proche de la victoire (cloche 13 coups, Maliss doit être tué avant le levier, Trois-Zyeux après 2 Rounds) — `absent`
- `LRC 096 l.19-21` **[règle·neuf]** Explosion du canon briselune (1d10+4 Dégâts aux Personnages) — `absent`
- `LRC 096 l.13-15` **[objet·neuf]** Miroir à main doré (objet magique, espionnage d'un des Neuf Yeux de Tzeentch ; se brise au premier regard) — `absent` ; voisin non magique `trappings#miroir-a-main` (LDB p.303)

### 099-100 - Vous montez ? / Récompenses (1)
- `LRC 099 l.5-9` **[créature·neuf]** Baron Heinrich Todbringer et Veiran Tugenheim (Chevalier Panthère) — narratif, aucun profil chiffré dans les lignes lues

### Hors périmètre / non couvert
- `00 - Index.md`, `001`-`004` (couverture, cartes, crédits, sommaire) : non lus (pages de garde/sommaire).
- `005 - Introduction.md` et `006 - Résumé de l'aventure.md` : non lus (introduction/synopsis).
- `011`, `012` : tableau « avis sur les skavens » lu à 500 caractères par ligne seulement ; listes nominatives de PNJ par niveau non relevées.
- `013`, `014` : 014 l.5-17 (guidage), l.23-29 (légende de l'Arlequin vielleur) non détaillés ; aucun profil.
- `026`, `027`, `029`, `034`, `035`, `039`, `040`, `043`, `044`, `046`, `048`, `050`, `051`, `052`, `056`, `058`, `059`, `060`, `062`, `065`, `067`, `069`, `070`, `071`, `072`, `074`, `075`, `078`, `081`, `084`, `088`, `089`, `092`, `097`, `098` : lus par extraction de titres / grep de mots-clés mécaniques (profils, tableaux, Prix/Enc, Corruption, maladie, mutation, bonus/pénalités) mais NON lus intégralement ; entités narratives (lieux sans chiffres, PNJ sans profil) volontairement omises ; les objets d'intrigue de 052-053 (Heaume, objets volés, Signes de Ranald, 053 l.17-21) et 072 (pioche, pelle, vielle à roue, arme skaven l.37) non inventoriés.
- `049` : l'amphithéâtre anatomique (corps d'ungors, têtes de rats géants, l.73-110) non lu en détail (aucune valeur mécanique repérée au grep).
- `058` Victimes (Ansten Krohn, Yiva, Haludan Gerg) et `059`-`060` : pas de profil repéré au grep ; `060 l.7` « Affronter l'assassin » non lu.
- `070`-`072`, `075`, `078` : aucune table ni profil au grep ; non lus intégralement.
- `082` : tables de preuves (l.69-76) non détaillées ; sections « Lieux » l.136-190 non lues ; `083` l.11-123 (marche vers le Fort d'Airain, rencontre des skavens) non lu intégralement (grep seulement).
- `101 - Aides de jeu.md` : lu (lettres, codes chiffrés, liste de lieux, affiche de la Démonstration) ; aides de jeu = objets d'intrigue, non inventoriés comme entités.
- Sorts de statblocks non reconciliés un par un : Bruits, Secousse, Tendre l'oreille, Dégradation, Mauvais œil, Menace rampante, Perturbant (Raina Müs) ; Chute, Déplacement d'objet (Kalzbad) ; Bouclier anti-flèches… (Jarmund, Janna) ; Attaques en chaîne, Carreau, Explosion (horreur bleue).
- Talents/traits de statblocks non sondés individuellement hors cités : Hurlement fantomatique, Frénésie (Frénésie : `psychology`), Vif-vif… ; traits `champion`, `affame`, `cornes`, `langue-prehensile`, `dresse-*`, `fabrique`, `meneur`, `elite` sondés présents.
- `docs/primitives.md`, `docs/vocabulaire-mecanique.md`, `docs/index-moteur.md` : NON consultés (l'inventaire porte sur la complétude des données ; aucun manque de vocabulaire moteur n'est affirmé).
- Poison de commentaire : aucun relevé (aucun fichier de code lu).

## Le Rat Cornu : Compagnon (LRCC)

Livre : `Source/Warhammer v4 - 4.0 Le Rat Cornu Compagnon/` (96 fichiers). Abréviation `LRCC`. Id livre au catalogue : `rat-cornu-compagnon`.
Sondes générales : index des labels de `src/data` (normalisés) + balayage Python de `src/data/*.json` et `projets/**/*.json` (texte normalisé sans accents) pour chaque radical cité ; `projets/` ne contient aucune entrée LRCC (aucune occurrence de `rat-cornu-compagnon` ni `LRCC` sous `projets/`). Fichiers du catalogue qui citent `rat-cornu-compagnon` aujourd'hui : `groups.json` (clan-eshin), `domains.json` (ruine, peste, ruse), `qualities.json` (malepierre, zap), `spells.json` (14 sorts), `trappings.json` (6 objets), `books.json`.
Les numéros de ligne sont ceux du fichier `Source/` du chapitre (cat -n par fichier).
Conventions : « absent » = sonde `label normalisé` + radical sur `src/data` et `projets` sans résultat pertinent.

### Points connus du ticket : confirmés / infirmés

- `clan-skryre`, `clan-pestilens`, Moulder, Mors, Rictus absents de `groups.json` : CONFIRMÉ. `groups.json` ne porte que `clan-eshin` (source LRCC 14 l.3). Absents aussi : Treecherik, Septik, Gritus, Vrrtkin (et Skrat, Morbidus, Gratzz cités LRCC 17 l.13).
- Objets réservés qui portent `reserveeA: {id:"skaven"}` alors que LRCC dit autre chose : `encensoir-de-la-peste` (LRCC 21 l.49, 97 : « Pestilens et clans alliés uniquement » / table « Pestilens uniquement »), `mousquet-a-malepierre` (LRCC 21 l.213, 264 : « Skryre uniquement »), `malelame-a-une-main` (LRCC 21 l.71, 73 : « Skryre et clans alliés uniquement »). Les voisins ZI (`jezail-a-malepierre`, `lance-maleflamme`, `pistolet-a-malepierre`, `canon-ratling`, `malelame-a-deux-mains`, `decharge-de-malelame`) portent aussi `skaven` (LRCC : Skryre). `etoile-de-malepierre`, `bombe-fumigene`, `griffes-de-poing` portent `clan-eshin` conformément à LRCC.
- Carrière Brise-fer (LRCC 70), Gromril (LRCC 71), talent Combat caudal (LRCC 21 l.33-39) : CONFIRMÉS absents (sondes ci-dessous).
- Profils voisins aux valeurs différentes : CONFIRMÉS (`jezail-a-malepierre`, `pistolet-a-malepierre`, `rat-ogre-briseur-d-os`, `rat-loup`, `grand-aigle`, `chef-de-meute-du-clan-moulder`, `lance-maleflamme`, `canon-ratling`, `filet`, `pavois`). Détail aux entrées. NB : la réf « LRCC 26 l.67 » du brief est en réalité `LRCC 25 l.71-88` (le fichier 26 est le chapitre « L'apprenti », sans profil).
- Filet Eshin : le filet ZI (`trappings#filet`, qualité `filet` ZI 29) pose un Empêtré (`value 1`, `escapeThreshold 3`) ; LRCC 21 l.143-145 : « deux fois le nombre normal d'États Empêtré », Portée 4, Immobilisante. Variante (voir entrée).
- Magie skaven (ch. 22-23) : 14 sorts sur 38 déjà au catalogue (source LRCC), 24 absents ; domaines `ruine`, `peste`, `ruse` présents. Curation : #5884/#5888.

### Poison rencontré (signalé, non corrigé)

- `src/data/raw.manifest.json` entrée `4e/maladies#maladie-type` (ticket #3040), champ `bloque` : affirme la maladie « Pourriture de Nurgle » « absente de la VF » et sa définition « VO (Compagnon du Rat Cornu …) » « livres non extraits au registre `books.json` ». Faux au dépôt : `books.json#rat-cornu-compagnon` existe (VF) et définit la maladie `LRCC 65 l.55-84` (Contraction, table de Difficulté par source, Incubation, Durée, 7 paliers de symptômes). Ligne exacte du `bloque` dans le fichier non relevée (une seule entrée, trouvée par `json.load`).
- `src/data/trappings.json` `canon-ratling` : note `ZI 13 l.197 ; Enc : LRCC 21 l.254 (Mitrailleuse ratling, 3*, part du tireur principal)` et `lance-maleflamme` : note `Enc et Groupe : LRCC 21 l.253 …` : fusionnent un objet ZI et un objet LRCC dont les valeurs divergent (Portée, Dégâts), identité décidée dans une note. À arbitrer par la doctrine « une entité, n variantes ».
- Aucun commentaire de code relu (périmètre données seulement) : poison de commentaire non recherché.

### 07 - Histoire des skavens (0)
- narratif (dialogue d'ouverture, histoire) ; aucune entité de jeu.

### 08 - Les skavens aujourd'hui (0)
- narratif.

### 09 - Histoire (0)
- narratif ; « La Variole pourpre » l.29-31 : récit historique sans règle (non-entité).

### 10 - Le Conseil des Treize (7)
- `LRCC 10 l.86-90` **[règle-mécanique·neuf]** Règles relatives aux palanquins — plateforme portée par esclaves, Combat monté (+20 CC contre cibles plus petites) — règle Combat monté : `present:regles.json#combat-monte` (LDB) ; véhicule « palanquin » : `absent` (sonde `palanquin` sur src/data+projets : seulement `vehicles.json#petite-litiere`, `#grande-litiere`, EDOC p.27, entités distinctes).
- `LRCC 10 l.137-155` **[créature/PNJ·neuf]** Prophète gris Skrittar, Héraut du Conseil des Treize — M5 CC55 CT30 F32 E58 I65 Ag38 Dex35 Int65 FM55 Soc43 B18 ; Arme (Bâton) +7 ; Magie des Arcanes (Ruine) + Magie mineure ; 6 mineurs + 8 sorts de Ruine — `absent` (sonde `skrittar`, creatures.json) ; voisin générique `creatures#prophete-gris` (guide-frenchy 415, autre profil).
- `LRCC 10 l.157-159` **[objet magique·neuf]** Talisman à malepierre — relance d'un Test une fois toutes les 13 heures — `absent` (sonde `talisman` : aucun objet, seulement `tables.json`, `traits.json`).
- `LRCC 10 l.161-163` **[objet/drogue·neuf]** Maletabac à priser — +1 DR au Test de Focalisation ; en Incantation imparfaite +1d10 aux lancers du tableau — `absent` (sonde `maletabac`).
- `LRCC 10 l.169-180` **[créature·neuf]** Le Rat (rat géant à deux têtes de Skrittar) — M5 CC35 F40 E35 I25 Ag25 Int17 FM15 B11 ; Arme (Griffes) +8, Bestial, Brutal, Foulée, Infecté, Nerveux, Taille Moyenne ; Mutations Bicéphale, Griffes — `absent` (sonde `le rat`, `rat-geant` LDB p.316 est une autre créature).
- `LRCC 10 l.186-198` **[créature·neuf]** Gardes de palanquin — M5 CC45 CT35 F45 E35 I55 Ag50 B13 ; Arme (Lame malemaudite) +8, Armure 3, Champion ; talents Combattant en espace clos, Coude-à-coude, Coup puissant, Rat d'égout — `absent` (voisin `vermine-de-choc` LDB, valeurs différentes).
- `LRCC 10 l.200` **[arme·neuf]** Lames malemaudites — Arme simple, Dévastatrice + Empaleuse, flamme verte — `absent` (sonde `malemaudite`).

### 11 - Une multitude de clans (0) / 12 - Primus Inter Rattus (0)
- narratifs (clans guerriers, alliances). Aucune valeur chiffrée.

### 13 - Les clans mineurs (0)
- narratif (introduction).

### 14 - Le clan Eshin (5)
- `LRCC 14 l.3-9` **[groupe/faction·neuf]** Clan Eshin — `present:groups.json#clan-eshin` (source LRCC 14 l.3 déjà citée).
- `LRCC 14 l.11` **[groupe/faction·neuf]** Clan Treecherik (mineur, allié Eshin ; Les Vils surineux l.15) — `absent` (sonde `treecherik`).
- `LRCC 14 l.23-30` **[créature/PNJ·neuf]** Grisl Tranch'tendon, Grandes-Griffes — M5 CC40 CT40 F40 E35 I45 Ag40 Dex40 Int35 FM25 Soc20 B15 ; Arme +8, Armure 3, Bouclier 2* (2 PA contre attaques par derrière), Infecté — `absent`.
- `LRCC 14 l.38-47` **[créature·neuf]** Guerriers du clan Treecherik — M5 CC30 … I40 Ag35 B11 ; Arme +7, Armure 2, Bouclier 2* — `absent` (voisin `guerrier-des-clans` LDB p.337).
- `LRCC 14 l.53-64` **[créature·neuf]** Infiltrés du clan Eshin — M5 CC55 CT55 F40 E40 I50 Ag60 Dex50 B24 ; À distance (Étoile de jet à malepierre +7 (8), Globe de la mort), Arme (Griffes) +10, Armure 1, Furtif — `absent` (références : étoile `present:trappings#etoile-de-malepierre`, « globe de la mort » = Sphère de mort, `absent`).

### 15 - Le clan Mors (4)
- `LRCC 15 l.3-5` **[groupe/faction·neuf]** Clan Mors (clan guerrier du Conseil, chef Ronj Creuse-les-Terriers) — `absent` (sonde `clan mors`, `mors` : aucune occurrence).
- `LRCC 15 l.7` **[groupe/faction·neuf]** Meute Griffus de Claque-dents — `absent`.
- `LRCC 15 l.15-26` **[créature/PNJ·neuf]** Scrak Claque-dents, Grandes-Griffes — M5 CC55 CT40 F45 E45 I40 Ag55 B15 ; Arme (Lance) +8, Armure 3 ; Seigneur de guerre, Exaltant, Inspirant… — `absent`.
- `LRCC 15 l.32-48` **[créature·neuf]** Guerriers du clan Mors — M5 CC35 CT30 F35 E35 I50 Ag35 B11 ; Arme (Lance) +7, Armure 4, Coude-à-coude 2 — `absent`.

### 16 - Le clan Rictus (4)
- `LRCC 16 l.3-7` **[groupe/faction·neuf]** Clan Rictus (vermines de choc noires, Seigneur Kratch) — `absent` (sonde `rictus` : creatures.json, 2 occurrences narratives seulement, aucun groupe).
- `LRCC 16 l.9` **[groupe/faction·neuf]** Les Vermines de la mort — `absent`.
- `LRCC 16 l.17-32` **[créature/PNJ·neuf]** Klik Rouyegrif, Commandant des vermines de la mort — M5 CC65 CT40 F40 E45 I55 Ag50 Int42 FM48 B20 ; Arme (Lance) +8, Armure 4, 3d10 amulettes en malepierre — `absent`.
- `LRCC 16 l.38-54` **[créature·neuf]** Vermines de choc de la mort — M5 CC50 CT35 F40 E40 I55 Ag50 B14 ; Arme (Lance) +8, Armure 3 — `absent` (voisin `vermine-de-choc` LDB p.337 : CC45, Armure 4).

### 17 - La Confrérie de la Peste (8)
- `LRCC 17 l.3-21` **[groupe/faction·neuf]** Clan Pestilens (Confrérie de la Peste, Moines de la Peste ; clans alliés Skrat, Septik, Morbidus, Gratzz l.13) — `absent` (sonde `pestilens` : creatures.json seulement, aucun groupe).
- `LRCC 17 l.23-27` **[groupe/faction·neuf]** Clan Septik (mineur de Pestilens) — `absent`.
- `LRCC 17 l.29-31` **[groupe/faction·neuf]** Meute pesteuse d'Eskarre Le Croûteux — `absent`.
- `LRCC 17 l.37-49` **[créature/PNJ·neuf]** Eskarre Le Croûteux, prêtre de la Peste — M5 CC55 CT40 F45 E55 I40 Ag55 B17 ; Arme (Fléau d'armes) +10, Infecté, Maladie (Décomposœil sanglante) — `absent`.
- `LRCC 17 l.55-67` **[créature·neuf]** Guerriers des clans pesteux — M5 CC35 … B11 ; Arme (Épée) +7, Armure 2, Maladie (Décomposœil sanglante) — `absent`.
- `LRCC 17 l.108-114` **[maladie·neuf]** Décomposœil sanglante — Contraction : échec Endurance Facile (+40) après eau infectée ; Incubation 3d10+5 j ; Durée 3d10+8 j ; Symptômes blessé, défaillance d'un organe (Yeux), persistant (Intermédiaire) — `absent` (sonde `decomposoeil`, `maladies.json` : 19 maladies, aucune).
- `LRCC 17 l.120-122` **[règle-mécanique/symptôme·neuf]** Symptôme « Défaillance d'un organe » — −3 DR aux Tests de Perception reposant sur l'organe, pendant la maladie — `absent` (sonde `defaillance d'un organe` ; `symptoms.json` a bubons, convulsions, blessé, persistant, toxine… mais pas celui-ci).
- `LRCC 17 l.124` **[objet/service·neuf]** Onguents apaisants (10 doses pour une pistole ; une dose soulage le symptôme 1d10 heures) — `absent` (aucun objet).

### 18 - Monstruosités du clan Moulder (6)
- `LRCC 18 l.3-5` **[groupe/faction·neuf]** Clan Moulder (maîtres corrupteurs, Malefosse) — `absent` (sonde `moulder` : creatures.json, 19 occurrences, aucun groupe).
- `LRCC 18 l.25-31` **[groupe/faction·neuf]** Clan Gritus (mineur, ancien esclave du clan Mors) — `absent`.
- `LRCC 18 l.33-51` **[créature·neuf]** La furimmonde suintante — M6 CC45 F55 E55 I35 Ag45 Int10 B68 ; Arme +10, Armure 1, Dressé (Monture), Increvable, Infecté, Peur 2, Sang corrosif, Stupide, Taille Énorme ; Mutations Armes aux extrémités, Bicéphale, Sang acide, Tête de mort — `absent` (sonde `furimmonde`).
- `LRCC 18 l.59-69` **[créature/PNJ·neuf]** Kléstrukteur, maître corrupteur — M5 CC50 … FM55 B17 ; Arme (Épée +8, Lance +8), Armure 4 — `absent`.
- `LRCC 18 l.75-85` **[créature·neuf]** Chefs de meute — M5 CC35 CT30 F35 E35 I40 Ag40 Dex35 Int35 FM25 Soc25 B11 ; À distance (Fouet) +5 (6), Arme (Épée) +7, Armure 2 — `variante:creatures#chef-de-meute-du-clan-moulder` (ZI p.41 : CC45 CT45 F40 E40 I50 Ag50, Arme +8, Armure 1, fouet +6 portée 6) ; autre homonyme `creatures#chef-de-meute` (guide-frenchy 195, non comparé).
- `LRCC 18 l.13-23` — corrélat narratif Moulder/Skryre (sans entité).

### 19 - Le clan Skryre (5)
- `LRCC 19 l.3-15` **[groupe/faction·neuf]** Clan Skryre (technomages, équipes d'armement) — `absent` (sonde `clan skryre` : trappings.json, creatures.json en prose seulement ; aucun groupe).
- `LRCC 19 l.17` **[groupe/faction·neuf]** Clan Vrrtkin — `absent`.
- `LRCC 19 l.21` **[groupe/faction·neuf]** Les Fauss'kompani (meute griffue, régiment Vrrtkin) — `absent`.
- `LRCC 19 l.49-63` **[créature·neuf]** Guerriers des clans Fauss'kompani — M5 CC30 CT35 F30 E30 I45 Ag45 Int45 FM15 B10 ; À distance (Fusée funeste +12 (50), Lance-maleflamme +12 (30), Mousquet à malepierre +9 (40)), Armure 4, talent Fuite ! ; 50 % masque à gaz ; équipe d'armement pour 5 guerriers — `absent`.
- `LRCC 19 l.69-83` **[créature·neuf]** Globadiers de vent toxique Fauss'kompani — M5 CC30 CT40 … B10 ; À distance (Globe de vent toxique Spécial (9)), Arme (Dague) +5, Armure 4 — `absent`.

### 20 - L'arsenal skaven (0)
- titre de chapitre seul.

### 21 - Armes et équipements skavens (60)
Règles générales
- `LRCC 21 l.9` **[règle-mécanique·neuf]** Toute arme skaven à malepierre (composant, munition, carburant) = Exposition mineure à la Corruption chaque jour hors boîte doublée de plomb — `absent` comme règle de portage (sonde `corruptionExposure` dans `trappings.json` : seulement par arme, ex. `malepierre`, `encensoir`) ; primitive moteur `corruptionExposure` : `docs/vocabulaire-mecanique.md` l.83 et l.165 (consulté).
- `LRCC 21 l.13-15` **[qualité·neuf]** Atout ZZAP ! — PA −1 et ignore les PA des armures en métal — `present:qualities#zap` (source MDG 16 l.536, `alsoIn` LRCC 21 l.13 déjà cité).
- `LRCC 21 l.17-19` **[qualité·neuf]** Atout Malepierre — attaques magiques, chaque coup blessant = Exposition mineure — `present:qualities#malepierre` (source LRCC 21 l.19).
- `LRCC 21 l.348-350` **[règle-mécanique·neuf]** Addiction à la malepierre — Force Mentale Complexe (−10) à chaque amulette avalée ; dépendant : 1 amulette/jour sinon −10 cumulatif par jour — `absent` (sonde `addiction`, `dependance` : aucune règle).
Armes de corps à corps (table l.87-97)
- `LRCC 21 l.25-27, 90` **[arme·neuf]** Aiguillon — Enc 3, Longue, BF+4, Zzap !, deux mains, comme hallebarde mais ignore l'armure ; « Moulder uniquement » — `absent` (sonde `aiguillon` : uniquement prose de `careers.json`).
- `LRCC 21 l.29-31, 93` **[arme·neuf]** Arme caudale — Enc 0, Courte, BF+1, Perturbante, Imprécise ; « Skavens uniquement » ; une attaque CàC supplémentaire par Round — `absent` (sonde `arme caudale`).
- `LRCC 21 l.33-39` **[talent·neuf]** Combat caudal — Maxi 1 ; Test de CàC avec arme caudale ; queue utilisable comme une main ; attaque supplémentaire par tour avec arme caudale — `absent` (sonde `combat caudal` sur src/data+projets : 0). Primitives existantes : trait `traits#attaque-caudale` (LDB 338, `grantsManeuvers caudale`), op `grantFreeAttack` (`docs/vocabulaire-mecanique.md` l.76 et l.198 consultés).
- `LRCC 21 l.41-43, 91` **[arme·neuf]** Attrape-choses — Enc 3, Longue, BF+2, Immobilisante, deux mains ; texte « Moulder et clans alliés », table « Skavens uniquement » (incohérence interne) — `absent`.
- `LRCC 21 l.45-47, 94` **[arme·neuf]** Dague coup-de-poing — Enc 0, Très courte, BF+1, Défensive, Rapide ; Eshin — `absent` (voisin distinct `trappings#coup-de-poing` LDB 294).
- `LRCC 21 l.49-51, 97, 99-105` **[arme·neuf]** Encensoir à peste — Enc 3, Longue, BF+4, Épuisante/Imprécise/Malepierre/Percutante/Perturbante ; exposition Corruption selon distance (2 m Majeure, 4 m Modérée, 8 m Mineure) — `present:trappings#encensoir-de-la-peste` (valeurs et zones identiques) ; ÉCART : `reserveeA` = `skaven`, LRCC = Pestilens ; groupe `clan-pestilens` absent.
- `LRCC 21 l.107-109, 95` **[arme·neuf]** Griffes de rat — Enc 0, Très courte, BF+2, Défensive, Rapide, +10 Escalade ; Eshin — `present:trappings#griffes-de-poing` (label « Griffes de rat », source LRCC 21 l.95).
- `LRCC 21 l.111-113` **[arme/bouclier·neuf]** Pavois — Enc 4 ; rend Difficile (−20) toutes les attaques à distance visant les protégés (ne fait pas office de bouclier) — `variante:trappings#pavois` (AA p.92 : bouclier BF+2, Défensive, Protectrice 5, enc 4).
Lames skavens (modificateurs d'armes)
- `LRCC 21 l.59-65` **[arme·neuf]** Lame de corruption — Arme simple ; blessure : Endurance Complexe (−10) sinon +3 Dégâts et Empoisonné ; non-skaven : Endurance Complexe à chaque usage, perte définitive 1d10 Endurance, 0 = dissolution ; Pestilens — `absent` (sonde `lame de corruption`).
- `LRCC 21 l.67-69` **[arme·neuf]** Lames de Nurglitch — Armes simples, Trait Infecté renforcé, Résistance Complexe (−10) contre Blessure Purulente ; Pestilens — `absent`.
- `LRCC 21 l.71-73` **[arme·neuf]** Malelames — hallebarde (hampe) ou Arme simple (implantée) +1 Dégâts + Zzap ! ; Skryre — `present:trappings#malelame-a-une-main` (source LRCC 21 l.73) et `present:trappings#malelame-a-deux-mains` (ZI 94 ; emplacement LRCC 21 l.73 à ajouter) ; ÉCART `reserveeA` skaven vs Skryre.
- `LRCC 21 l.75-77` **[règle-mécanique/arme·neuf]** Armes maleforgées — Atout Perforante ajouté ; si déjà Perforante : ignore 2 premiers PA métal et tous PA non métalliques — `absent` (sonde `maleforg`).
- `LRCC 21 l.79-83` **[arme·neuf]** Lames suintantes — 2 États Empoisonné par DR du Test d'attaque ; Eshin — `absent` (sonde `suintante`).
Armes à distance (table l.245-265)
- `LRCC 21 l.119-121, 257` **[arme·neuf]** Bombe infernale — Enc 0, Portée BF, +12, Dangereuse, Explosion 5, Percutante, Retardement (jusqu'à 10 Rounds) ; Eshin — `absent` (sonde `bombe infernale`). Atout « Retardement** » : `absent` de `qualities.json` (sonde `retard`).
- `LRCC 21 l.123-125, 248` **[arme·neuf]** Électro-fouet — Enc 0, Portée 6, +BF+2, Immobilisante, Zzap ! ; Moulder — `absent` (sonde `electro`).
- `LRCC 21 l.127-131, 258` **[arme·neuf]** Étoile de jet à malepierre — BFx2, +BF+3, Dévastatrice, Malepierre ; Eshin — `present:trappings#etoile-de-malepierre`.
- `LRCC 21 l.133-139` **[table·neuf]** Tableau des maladresses avec une fusée-funeste (1d100 : 01-33 pétard mouillé, 34-89 hors trajectoire, 90-00 explosion 2d10+5 rayon 5 m) — `absent`.
- `LRCC 21 l.141-145, 249` **[arme·neuf]** Filet — Enc 0, Portée 4, Immobilisante, Eshin ; inflige deux fois le nombre d'États Empêtré — `variante:trappings#filet` (ZI 29 : enc 1, portée 6, qualité `filet` : 1 Empêtré, seuil d'évasion 3 ; qualité `qualities#filet` ZI).
- `LRCC 21 l.147-153, 251` **[arme/machine·neuf]** Foreuse à malepierre — Enc 2*, Portée 5, +12, Épuisante, Lente, Malepierre, Perforante ; équipe de 2 ; tunnel 1,5 m, Mouvement 2 ; Skryre — `absent` (sonde `foreuse` : seulement 2 occurrences dans `trappings.json` hors LRCC, prose d'autres objets).
- `LRCC 21 l.155-157, 259` **[objet·neuf]** Fumigène — Enc 0, BFx3 ; nuage rayon 2 m 1d10 Rounds (÷2 par vent fort) ; Eshin — `present:trappings#bombe-fumigene` (zone 2 m 1d10 Rounds modélisée ; la règle « vent fort ÷2 » non vérifiée).
- `LRCC 21 l.159-163, 252, 276` **[arme·neuf]** Fusée-funeste — Enc 4, Portée 50, +12, Dangereuse, Percutante ; munition Explosion 5 (Enc 1) ; Skryre — `absent` (sonde `fusee funeste`).
- `LRCC 21 l.165-181, 169-175, 260` **[arme·neuf]** Globe de vent toxique — BFx3 ; nuage 3 m ; Endurance Intermédiaire (+0) ou +4 Blessures ignorant l'Armure, chaque Round ; durée 1d10−1 Rounds ; table d'échec 1d10 ; piège à fil de détente (Perception Intermédiaire) ; Skryre — `absent` (sonde `globe de vent` : seulement `traits#globes-de-vent-empoisonne` bestiaire-non-officiel p.17, homonyme distinct).
- `LRCC 21 l.183-189, 263, 279-280` **[arme·neuf]** Jezaïl à malepierre — Enc 4, Portée 100, +12, Dangereuse, Malepierre, Perforante, Recharge 3 ; poudre noire ordinaire : Portée 72 et +5 ; Maladresse 1d10 (1 = explose Explosion 1, 2-10 Tableau des Oups) — `variante:trappings#jezail-a-malepierre` (ZI 94 : Portée 100, +9, Dévastatrice/Pointue/Précise/Dangereuse, Recharge 4, pas de Malepierre/Perforante) ; ÉCART `reserveeA`.
- `LRCC 21 l.191-203, 253, 275, 282` **[arme·neuf]** Lance-maleflamme — Enc 2*, Portée 30, +12, Dangereuse, Malepierre ; équipe de 2 ; cible : Résistance Intermédiaire ou En flammes ; tableau des maladresses 1d10 (l.197-203) — `variante:trappings#lance-maleflamme` (ZI 94 : Portée 8, +6, À Explosion 4, Dangereuse, Arme d'équipe 2) ; note du catalogue cite LRCC 21 l.253 pour Enc.
- `LRCC 21 l.197-203` **[table·neuf]** Tableau des maladresses avec un lance-maleflamme (1 explose 2d10+5 r5 m ; 2-9 fuite : 2 En flammes ≤3 m, 1 jusqu'à 6 m ; 10 pouf) — `absent`.
- `LRCC 21 l.205-207, 254, 274, 288` **[arme·neuf]** Mitrailleuse ratling — Enc 3*, Portée 20, +9, Dangereuse, Recharge 4 ; cartouchière (4) À répétition 1d10, Malepierre — `variante:trappings#canon-ratling` (ZI 94 : « Canon ratling », Portée 40, +10, Empaleuse/À Explosion 3/Perforante/Imprécise/Arme d'équipe 2 ; la note du catalogue cite déjà LRCC 21 l.254 pour Enc ; identité des deux objets non établie par la source).
- `LRCC 21 l.209-211, 255` **[arme·neuf]** Mortier à globes de vent toxique — Enc 3*, Portée 100 (min. 20), équipe de 2 ; Spécial ; Skryre — `absent`.
- `LRCC 21 l.213-217, 264` **[arme·neuf]** Mousquet à malepierre — Enc 1, Portée 40, +8, Dangereuse, Recharge 2 ; Maladresse 1d10 comme jezaïl ; Skryre — `present:trappings#mousquet-a-malepierre` ; ÉCART `reserveeA` skaven vs Skryre.
- `LRCC 21 l.219-221, 265` **[arme·neuf]** Pistolet à malepierre — Enc 1, Portée 30, +9, Dangereuse, Malepierre, Perforante, Pistolet, Recharge 1 ; Maladresse 1d10 — `variante:trappings#pistolet-a-malepierre` (ZI 94 : Portée 20, +8, Dévastatrice/Empaleuse/Perforante, enc 0, sans Malepierre) ; autre voisin `pistolet-patte-d-oie-a-malepierre` (MDG 157).
- `LRCC 21 l.223-225, 261` **[arme·neuf]** Sphère de mort — Enc 1, BFx2 ; globe de vent toxique double nuage, Résistance Difficile (−20), perte 1d10 Blessures modifiées BE et Armure ; Skryre — `absent` (sonde `sphere de mort`).
Armes lourdes sans profil chiffré (l.227-241) : Ratasphère l.231, Roue infernale l.233, Cloche hurlante l.235, Creuset de la peste l.237, Catapulte de la peste l.239, Canon à malefoudre l.241 — aucune valeur ; non-entités (sondes `ratasph`, `creuset de la peste`, `catapulte`, `malefoudre` : `creatures.json` prose seulement ; `siege-engines` : catapultes AA distinctes).
Munitions (l.269-280)
- `LRCC 21 l.274` **[munition·neuf]** Cartouchière de mitrailleuse ratling (4) — Enc 2, À répétition 1d10, Malepierre — `absent`.
- `LRCC 21 l.275` **[munition·neuf]** Cuve de combustible à maleflamme (1) — Enc 2, Explosion 2, Malepierre — `absent`.
- `LRCC 21 l.276` **[munition·neuf]** Fusée-funeste (munition) (1) — Enc 1, Explosion 5 — `absent`.
- `LRCC 21 l.278` **[munition·neuf]** Chevrotine en malepierre — Enc 1, Explosion +1, Malepierre — `absent`.
- `LRCC 21 l.279` **[munition·neuf]** Poudre et balles en malepierre — Enc 0, +10 Portée, Dévastatrice, Malepierre, Perforante — `absent`.
- `LRCC 21 l.280` **[munition·neuf]** Poudre et balles pour jezaïl (12) — +20 Portée, +2 Dégâts, Empaleuse, Malepierre, Perforante — `absent`.
Objets magiques (l.290-346)
- `LRCC 21 l.294-298` **[objet magique·neuf]** Accumulateur de malepuissance — inverse les dés du Test d'Incantation (Malefoudre) ; si Incantation imparfaite : Métier (Ingénierie) Très Difficile (−30) sinon 3d10 Dégâts r3 m + Exposition modérée r5 m ; Skryre — `absent` (sonde `accumulateur`).
- `LRCC 21 l.300-302` **[objet·neuf]** Amulettes en malepierre — monnaie/carburant skaven (effets magiques p.42) — `absent` comme objet skaven (sonde `amulette en malepierre` ; voisins LDB `trappings#malepierre-brute`, `#malepierre-raffinee`, `#amulette` distincts).
- `LRCC 21 l.304-306` **[objet magique·neuf]** Bésicles de technomage — annule les modificateurs de tir contre cible à couvert ; Skryre — `homonyme:trappings#besicles` (LDB 303, objet courant) ; entité LRCC `absent`.
- `LRCC 21 l.308-322` **[drogue + table·neuf]** Breuvage skaven — durée 2d10−BE Rounds ; d100 : 01-29 Frelaté (2 Empoisonné), 30-59 Haineux (Haine), 60-89 Frénétique (Frénésie), 90-100 Enragé (Frénésie +2 BF, 1 Blessure/Round) ; non-skaven : Résistance Intermédiaire ensuite (Empoisonné + Hémorragique, + En flammes si Échec Stupéfiant) — `absent` (sonde `breuvage skaven`).
- `LRCC 21 l.324-326` **[objet magique·neuf]** Condensateur d'énergie — +1 Dégât aux malelames ; Skryre — `absent`.
- `LRCC 21 l.328-334` **[objet magique·neuf]** Liber Bubonicus — lance un sort du Domaine de la Peste comme depuis un parchemin impie, 1 fois/jour/sort ; perte = Tableau de la Colère des dieux ; Pestilens — `absent`.
- `LRCC 21 l.336-338` **[objet·neuf]** Masque à gaz — +40 aux Tests de Résistance contre poisons et gaz inhalés ; Skryre — `absent`.
- `LRCC 21 l.340-342` **[objet magique·neuf]** Parchemin impie — un sort du Domaine de la Peste, sans Test d'Incantation ; Pestilens — `absent`.
- `LRCC 21 l.344-346` **[objet/drogue·neuf]** Skataplasme — soigne 1d10+1 Blessures ; Exposition modérée à la Corruption par application — `absent`.

### 22 - Magie skaven (0)
- introduction narrative (l.7).

### 23 - Utilisateurs de magie skaven (49) — curation des sorts : #5884 / #5888
Règles et carrières
- `LRCC 23 l.15` **[règle-mécanique·neuf]** Listes de sorts skavens propres ; non-skavens interdits de Peste/Ruse/Ruine ; le MJ décide pour les sorts du LDB p.242-244 — `present:domains.json#ruine/#peste/#ruse` (`onlyGroups: [skaven]`) ; clause « le MJ décide » : à instruire (règle optionnelle maison).
- `LRCC 23 l.19` **[carrière·modifie]** Prophète gris / Annonciateur de Mutation / sorcier Eshin = Carrière Sorcier (LDB p.92) ; technomage = Sorcier après un niveau d'Ingénieur ; Eshin : Magie des Arcanes (Ruse) seul ; technomage : Ruine seul — `absent` (sonde `technomage`, `annonciateur` ; aucune carrière skaven dans `careers.json`).
- `LRCC 23 l.27` **[carrière·modifie]** Prêtre de la Peste / Chantre de la Peste = Prêtre guerrier (LDB p.73) avec Magie mineure et Magie des Arcanes (Peste) à la place de Béni et Invocation, + Langue (Magick) et Focalisation (Dhar) — `absent`.
- `LRCC 23 l.31-33` **[règle-mécanique·neuf]** Magie skaven et malepierre — jusqu'à 3 amulettes avant lancement/Focalisation, +2 DR chacune (pas de doublement) ; 3 amulettes : résultat doublé, +6 DR, règle Influence Malfaisante — `absent`.
- `LRCC 23 l.105-107` **[règle-mécanique·neuf]** Sorts d'Arcane skavens = sorts de Domaine ; « + » en Durée : Test de Force Mentale pour prolonger de +1 Round — `absent` (le suffixe `plus` existe dans `spells.json`, p. ex. `rage-meurtriere-hcvm`).
Magie mineure skaven (l.35-101)
- `LRCC 23 l.39-49` **[sort·neuf]** Emprise destructrice — NI 0 — `present:spells#hebetement`.
- `LRCC 23 l.51-57` **[sort·neuf]** Faveur du Rat Cornu — NI 0, 13 heures, +1 Chance — `absent` (sonde `faveur du rat`).
- `LRCC 23 l.59-69` **[sort·neuf]** Flamme fantomatique — NI 0 — `present:spells#flamme-verdatre`.
- `LRCC 23 l.71-83` **[sort·neuf]** Marque du Rat Cornu — NI 0, 1d10 heures, −10 Sociabilité — `absent`.
- `LRCC 23 l.85-91` **[sort·neuf]** Servitude du rat — NI 0, 1d10 heures — `absent`.
- `LRCC 23 l.93-101` **[sort·neuf]** Vecteur — NI 0, 24 h, −20 contre maladie — `present:spells#immuno-deficience`.
Arcanes skavens hors Domaine (l.109-177)
- `LRCC 23 l.109-117` **[sort·neuf]** Bond sournois — NI 6 — `absent`.
- `LRCC 23 l.119-129` **[sort·neuf]** Frénésie mortelle — NI 5 — `present:spells#rage-meurtriere-hcvm`.
- `LRCC 23 l.131-143` **[sort·neuf]** Malédiction du Rat Cornu — NI 19 — `absent`.
- `LRCC 23 l.151-161` **[sort·neuf]** Musc terrifiant — NI 9 — `absent` (voisin distinct `spells#vaporisation-de-musc`).
- `LRCC 23 l.163-177` **[sort·neuf]** Vermintide — NI 8 — `absent`.
Domaine de la Ruine (l.179-185 : `present:domains.json#ruine` ; bonus +1 DR Initiative/Agilité 1d10 Rounds)
- `LRCC 23 l.187-199` Appel fissurant NI 11 — `absent`.
- `LRCC 23 l.201-211` Brûlure NI 8 — `absent` (sonde `brulure` : mentions de symptômes/maladies seulement).
- `LRCC 23 l.213-223` Dépeçage NI 6 — `present:spells#depecage`.
- `LRCC 23 l.225-235` Destin crépitant NI 5 — `present:spells#crepitement-funeste`.
- `LRCC 23 l.237-245` Malebouclier NI 6 — `present:spells#bouclier-hcvm`.
- `LRCC 23 l.247-257` Malefoudre NI 7 — `absent` (sonde `malefoudre` : creatures.json prose).
- `LRCC 23 l.259-271` Maletempête NI 12 — `absent`.
- `LRCC 23 l.273-279` Malevent hurlant NI 7 — `present:spells#rafale-hurlante`.
Domaine de la Peste (l.281-287 : `present:domains.json#peste` ; Trait Perturbant 1d10 Rounds)
- `LRCC 23 l.289-301` Flétrissement NI 6 — `absent`.
- `LRCC 23 l.303-313` Infecte bénédiction NI 6 — `present:spells#arme-souillee` ; homonyme `spells#infecte-benediction` (Middenheim p.109, NI 6, Sorcellerie).
- `LRCC 23 l.315-323` Nuage de corruption NI 7 — `absent`.
- `LRCC 23 l.325-335` Plaie suintante NI 9 — `absent`.
- `LRCC 23 l.337-349` Pluie toxique NI 10 — `absent`.
- `LRCC 23 l.351-361` Pustule toxique NI 5 — `absent`.
- `LRCC 23 l.363-375` Putréfaction NI 8 — `homonyme:spells#putrefaction` (LDB 241, Magie mineure NI 0) ; sort LRCC `absent`.
- `LRCC 23 l.377-387` Souffle pestilentiel NI 8 — `present:spells#haleine-fetide`.
- `LRCC 23 l.389-399` Voile de contagion NI 4 — `absent`.
- `LRCC 23 l.401-411` Voile de mouches NI 6 — `present:spells#nuee-de-mouches`.
Domaine de la Ruse (l.413-419 : `present:domains.json#ruse` ; Trait Furtif 1d10 Rounds)
- `LRCC 23 l.421-429` Armure des ténèbres NI 6 — `present:spells#armure-d-obscurite`.
- `LRCC 23 l.431-441` Éclair fracassant NI 6 — `absent`.
- `LRCC 23 l.443-449` Étoiles imprégnées de malepierre NI 8 — `absent`.
- `LRCC 23 l.451-457` Fourrure assassine NI 8 — `absent`.
- `LRCC 23 l.459-467` Hâte NI 4 — `present:spells#poudre-d-escampette` (label « Hâte »).
- `LRCC 23 l.469-477` Passage flottant NI 6 — `absent`.
- `LRCC 23 l.479-485` Pattes collantes NI 8 — `present:spells#pattes-gluantes` (label « Pattes collantes »).
- `LRCC 23 l.487-497` Tourbillon noir NI 12 — `absent`.
- `LRCC 23 l.499-507` Trépas invisible NI 11 — `absent`.
(Chaque sort `present` : NI confrontée à `cn` du catalogue, identique ; reste des valeurs non comparée.)

### 24 - Bestiaire (0) / 25 - Bestiaire skaven (5)
- `LRCC 25 l.7-16` **[créature·neuf]** Rat géant vérolé — M6 CC35 F40 E40 I50 Ag35 B26 ; Arme +10, Armure 2, Dressé (Dompté, Guerre, Monture), Morsure +8, Taille Grande — `absent` (sonde `rat geant verole`; voisin `rat-geant` LDB 316).
- `LRCC 25 l.18-33` **[créature·neuf]** Rat loup — M6 CC45 F35 E32 I35 Ag35 B10 ; Arme (Griffes) +6, Morsure +6, Pisteur… — `variante:creatures#rat-loup` (ZI 41 : M6 CC35 F40 E35 I40, Arme +8, Armure 1, Dressé ×5, Pistage 60).
- `LRCC 25 l.35-49` **[créature·neuf]** Rat de la peste — M6 CC28 F35 E30 B3 ; Arme (Griffes) +6, Maladie, Morsure +4, Taille Très petite — `absent`.
- `LRCC 25 l.51-69` **[créature·neuf]** Horreur murine — M8 CC45 F50 E60 I45 Ag35 FM25 B76 ; Arme +8, Attaque caudale +8, Morsure +9, Régénération, Taille Énorme ; Creuser (¼ vitesse), Ichor écœurant (mort : 2d10 Dégâts r4 m, Esquive puis Résistance/2 Empoisonné) — `absent` (voisins distincts `creatures#horreur-du-clan-moulder`, `#horreur-des-profondeurs`, guide-frenchy ; rien du même profil).
- `LRCC 25 l.71-88` **[créature·neuf]** Rat ogre briseur d'os — M6 CC45 CT10 F65 E55 I35 Ag45 Dex25 Int10 FM25 Soc15 B46 ; Athlétisme 55, CàC 70, Esquive 55 ; Ambidextre 2, Dur à cuire 2, Maniement de deux armes ; Arme (Éclat de malepierre +11 [Malepierre, Perforante], Griffes aiguisées +10), Armure 2, Dressé (Guerre, Monture), Peur 1, Taille Grande — `variante:creatures#rat-ogre-briseur-d-os` (ZI 41 : M5 CC40 CT10 F75 E55 I35 Ag40 Dex20 FM20 Soc10 B76, Taille Énorme, Arme 11 griffes, pas de Peur/Dressé/talents).

### 26 - L'apprenti (0) / 27 - Les coureurs d'égouts (0) / 28 - Tel est pris qui croyait prendre (0)
- titres seuls (aucune valeur).

### 29 - Dricht Karapatt (3)
- `LRCC 29 l.11-23` **[créature/PNJ·neuf]** Dricht Karapatt, coureur d'égouts du clan Eshin — M6 CC47 CT51 F32 E43 I45 Ag55 Dex31 Int37 FM32 Soc24 B14 ; Arbalète de poing +9 (10), Jezaïl à malepierre +12 (100), Épée +7, Attaque caudale +5, Furtif ; talents Tir précis 2, Tir sûr 2… — `absent` (sonde `karapatt`).
- `LRCC 29 l.29` **[poison·neuf]** L'Illusionniste — Résistance Difficile (−20) ou table Ivre (LDB p.129) ; Force Mentale Complexe (−10) à chaque question (réponse honnête) ; durée 10−BE Rounds — `absent` (sonde `illusionniste` : seulement `species.json`/`careerLevels.json`, mentions étrangères).
- `LRCC 29 l.31` **[poison·neuf]** Le Baiser noir — Résistance Complexe (−10) ou 3 Blessures ignorant Armure et Endurance — `absent` (sonde `baiser noir`).
- Cape des ombres (l.7, 35) : objet d'intrigue sans règle chiffrée dans LRCC — non-entité.

### 30 - Ça brille ! (0) / 31 - Se servir de Karapatt (0) / 32-39 (0)
- narratifs. Ch. 34 « Ceux qui en savent trop », 35-38 Croc Jaune (origines, organisation, symboles), 39 Méthodes : aucune valeur. Les groupes/factions « Croc Jaune » : `absent` comme groupe (`books.json` seule mention ; sonde `croc jaune`) mais seulement prose, hors périmètre chiffré.

### 40 - Cultistes du Croc Jaune (0) / 41 - Signes skavens (1)
- `LRCC 41 l.5-7` **[compétence·neuf]** Signes secrets (Skavens) — propre au Croc Jaune ; les skavens n'en ont pas besoin (queekique abâtardi) — `absent` comme spécialisation : `skills#signes-secrets` (LDB 129) existe, specs listées sans `skavens` (sondes `specs` de `signes-secrets` : eclaireur … cultistes, main-pourpre, rebouteux) ; `savoir` a la spécialisation `rats`, pas `skavens` ; `langue` a `queekique`.
- `LRCC 41 l.9-13` : Croc Jaune et mutation — narratif.

### 42 - Cultistes Mineurs (2)
- `LRCC 42 l.7` **[règle-mécanique·neuf]** Cultiste Mineur = profil Cultiste (LDB p.333) + Carrière ordinaire (Citadin/Rural/Roublard) + Identité secrète — `absent` comme règle (voisin `groups#cultiste`).
- `LRCC 42 l.15-25` **[créature/PNJ·neuf]** Jan Guterwass, cultiste mineur du Croc Jaune — M4 CC37 CT41 F38 E31 I40 Ag38 Dex28 Int33 FM35 Soc41 B12 ; Arbalète lourde +9 (100), Arme (Épée) +7, Armure 2 ; Destinée, Fuite !, Identité secrète — `absent`.

### 43 - Cultistes Majeurs (2)
- `LRCC 43 l.5-7` **[règle-mécanique·neuf]** Cultiste Majeur = PNJ normal + Savoir (Skavens) + Signes secrets (Skavens) + Identité secrète (+ Corruption Mineure) ; compétences volées d'un clan — `absent`.
- `LRCC 43 l.17-29` **[créature/PNJ·neuf]** Mila Raast, cultiste majeur — M4 CC27 CT31 F28 E31 I51 Ag42 Dex38 Int55 FM65 Soc55 B14 ; Arme (Dague) +4 ; Attirant 2, Chanceux 3, Noblesse… — `absent`.

### 44 - Sorciers du culte (1)
- `LRCC 44 l.7` **[règle-mécanique·neuf]** Les sorciers du Croc Jaune n'ont ni Peste, ni Ruse, ni Ruine ; équipement skaven volé (l.13-15) — `absent` (règle d'accès ; pas de sort propre).
- l.17 : Forme bestiale, Effrayant, Créer un petit animal : `present` LDB (`spells#forme-bestiale`, `#effrayant`, `#creer-un-petit-animal`).

### 45-54 - Guide des Montagnes du Milieu, histoire, lieux (0 entité chiffrée)
- 45 Guide, 46 Histoire, 47 Fort d'Airain (renvoi), 48 Le Piquet, 49 Colonie minière pénitentiaire, 50 Château Lenkster, 51 Roezfels, 52 Fort du Premier Tueur, 53 Autres ruines de Karaz Ghumzul, 54 Un secret mortel : lieux sans donnée chiffrée (taille/richesse/services) — non-entités ; `locations.json` : aucune de ces entrées (sonde `piquet`, `airain`, `lenkster`, `roezfels`, `karak skygg` : 0 ; `locations.json` n'a que `karak-ziflin`, `karak-azgaraz`).

### 55 - Rencontres (0) / 56 - Chasseurs de monstres (0) / 58 - Prospecteurs (0) / 60 - Adeptes du Chaos (0) / 61 - Bandits (0)
- narratifs ; tailles de groupes sans table (56 l.27).

### 57 - Prisonniers évadés (1)
- `LRCC 57 l.11` **[règle-mécanique/service·neuf]** Prime de capture d'évadé : 5 à 50 CO selon la peine, payable aux postes de la Patrouille routière du Middenland — `absent`.

### 59 - Ermites (2)
- `LRCC 59 l.13` **[règle-mécanique/lieu·neuf]** Zone sanctifiée par un ermite (rayon ≤ 30 m) — monstres et Personnages à Péché trop élevé : impossible ou comme En flammes ; repos : guérison ×2 et +20 aux Tests associés — `absent` (sonde `sanctifie` : `spells.json`/`trappings.json`, effets de sorts/objets distincts).
- `LRCC 59 l.17-31` **[créature/PNJ·neuf]** Ingrid Sasslewort, paysan — M4 CC27 CT31 F28 E53 I55 Ag32 Dex28 Int33 FM61 Soc25 B23 ; Arme (Massue) +6 ; Dur à cuire 1, Fuite !, Nomade — `absent`.

### 62 - Bestiaire des montagnes (3)
- `LRCC 62 l.35-50` **[créature·neuf]** Araignée des falaises — M5 CC35 CT55 F45 E35 I40 Ag55 Int5 FM25 B24 ; Arme (Crocs) +6, Armure 1, Grimpant, Taille Grande, Venin (Intermédiaire), lasso de soie (40 m, Esquive Intermédiaire, États Empêtré par DR d'échec) — `absent` (voisin `araignee-geante` LDB 314, sous-espèce).
- `LRCC 62 l.52-70` **[créature·neuf]** Grand aigle — M2 CC65 F44 E43 I55 Ag52 Int38 FM43 Soc25 B32 ; Arme (Griffes) +6, Morsure (Bec) +8, Vol 100, Taille Grande, Peur 1 — `variante:creatures#grand-aigle` (ZI 62 : M2 CC65 F55 E43 I35 Ag40 Int45 FM45, Serres +10, Bec +9, Vol 120, Taille Énorme, Armure 1, B68).
- `LRCC 62 l.72-86` **[créature·neuf]** Chat des montagnes — M8 CC41 F40 E30 I45 Ag45 Int10 FM23 B8 ; Morsure +5, Furtif, Pisteur, Taille Petit — `absent` par nom ; voisin `creatures#chat-sauvage` (ZI 82 : M6, F43, E32, B14, Arboricole… : valeurs différentes, nom différent).
- Créatures communes l.13-33 (ours, araignées géantes, serpents, loups, basilics, squigs, dragons, géants, griffons, pégases, vouivres) : renvois WFJDR sans profil ; « serpent des rochers » (l.17) cité sans profil — non-entités.

### 63 - Le Fort d'Airain (0) / 64 - Histoire du Fort d'Airain (0)
- narratifs.

### 65 - L'avènement des Pesticrates Putrides (5)
- `LRCC 65 l.21-25` **[règle-mécanique/lieu·neuf]** Étage intermédiaire du Fort : Résistance Complexe (−10) chaque Round ou Pourriture de Nurgle (hors protection divine) ; 1 maladie/h — `absent`.
- `LRCC 65 l.27-33` **[règle-mécanique/lieu·neuf]** Tour des niveaux supérieurs : après BE minutes, −1 Blessure/Round ; Calme Intermédiaire pour comprendre ; mort = zombie 1d10 min plus tard — `absent`.
- `LRCC 65 l.39-53` **[créature·neuf]** Pesticrate Putride — M4 CC60 CT30 F45 E55 I50 Ag30 FM40 Soc25 B28 ; Arme (Épée +10, Grande hache +12), Armure 6, Belliqueux, Champion, Corruption (Modérée), Maladie (Pourriture de Nurgle) — `absent` (sonde `pesticrate`).
- `LRCC 65 l.55-84` **[maladie·neuf]** Pourriture de Nurgle — Contraction : Résistance, Difficulté selon la source (Facile +40 / Accessible +20 / Intermédiaire +0 / Complexe −10), Test chaque jour ; Incubation 1d10−5 j (min 1) ; Durée jusqu'à la mort ; 7 paliers hebdomadaires de symptômes (toux/fièvre → mort, nouveau Porte-Peste) ; Point de Destin pour éviter — `absent` de `maladies.json` (19 maladies, aucune) ; mentionnée seulement par `tables.json`, `spells.json`, `traits.json`, `raw.manifest.json#4e/maladies#maladie-type` (voir Poison).
- l.25 : champion du Chaos Rançeur le Souillé cité sans profil — non-entité.

### 66 - Rencontres fortuites (0)
- introduction.

### 67 - Behram Gundarson, Tueur de skavens (1)
- `LRCC 67 l.17-29` **[créature/PNJ·neuf]** Behram Gundarson, tueur de géants (Bronze 2), ancien brise-fer — M3 CC60 CT30 F40 E55 I38 Ag20 Dex40 Int30 FM45 Soc28 B18 ; Arbalète +9 (60), Arme +8, Armure 4, Haine (Peaux-vertes, Skavens), Animosité (Elfes) ; Frénésie, Tueur, Sans peur (Tout), Résistance à la magie… — `absent` (sonde `behram` ; carrière Tueur de géants `present:careerLevels` LDB).

### 68 - Gimbrin Barbe-Silex, Fantôme de roi nain (3)
- `LRCC 68 l.13-25` **[créature/PNJ·neuf]** Gimbrin Barbe-Silex — M6 CC30 F30 E30 I10 Ag30 Dex20 Int45 FM70 Soc20 B16 ; Arme (Grande hache) +9, Éthéré, Instable (hors Karak Skygg), Mort-vivant, Peur 2, Territorial (Karak Skygg)… — `absent`.
- `LRCC 68 l.33` **[règle-mécanique·neuf]** Armée d'esprits : 1d10 fantômes (profil Fantôme WFJDR 328 + Trait Nuée) — `absent` comme profil nommé (voisin `traits#nuee` LDB 340).
- `LRCC 68 l.35` : malédiction à la destruction (passages effondrés) — narratif.

### 69 - Nain Brise-fer (0) / 70 - Brise-fer (5)
- `LRCC 70 l.9-15` **[carrière·neuf]** Brise-fer — Carrière de Guerrier ; nain Garde/Soldat aléatoire peut la choisir ; schéma de progression (CC, E, FM, I×3, Soc×4…) — `absent` (sondes `brise` dans `careers.json`/`careerLevels.json` : 0 ; `books.json` ne cite le mot que dans la description du livre).
- `LRCC 70 l.19-25` **[carrière-niveau·neuf]** Combattant des tunnels, Bronze 4 — Athlétisme, Calme, CàC (Base), Discrétion, Divertissement (Chant), Escalade, Esquive, Intimidation, Langue (Bataille), Résistance ; Combattant en espace clos, Coude-à-coude, Coup puissant, Guerrier né ; bouclier Grand, brassards, hache, heaume ouvert, jambières, plastron — `absent`.
- `LRCC 70 l.27-31` **[carrière-niveau·neuf]** Brise-fer, Argent 3 — Parade, Projectiles (Explosifs), Ragot, Résistance à l'alcool, Savoir (Géologie), Survie en extérieur ; Battement, Inébranlable, Porte-bouclier, Vigilance ; 3 bombes soufflebraise, une arme ou pièce d'armure en gromril — `absent` (sonde `soufflebraise` : 0).
- `LRCC 70 l.33-39` **[carrière-niveau·neuf]** Barbe de fer, Or 1 — Commandement, CàC (Deux mains), Intuition, Perception ; Frappe précise, Frappe réactive, Maîtrise du combat, Seigneur de guerre ; hache à deux mains, armure complète de gromril — `absent`.
- `LRCC 70 l.41-45` **[carrière-niveau·neuf]** Vieux garde, Or 3 — Orientation, Savoir (Guerre) ; Cœur vaillant, Endurci, Exaltant, Présence imposante ; unité de brise-fers, arme à Rune majeure — `absent`.
- Talents des niveaux : tous `present` (talents LDB : combattant-en-espace-clos, coude-a-coude, guerrier-ne, battement, inebranlable, porte-bouclier, frappe-precise, frappe-reactive, maitrise-du-combat, seigneur-de-guerre, endurci, presence-imposante) ; « Cœur vaillant » et « Exaltant » non revérifiés ; objet « bombe soufflebraise » : `absent`.

### 71 - Gromril (5)
- `LRCC 71 l.5` **[règle-mécanique/matériau·neuf]** Gromril — objets toujours Incassable, sans prix (jamais vendus), non-nains censés les restituer — `absent` comme matériau (sonde `gromril` : prose de `careers.json` ; `creatures.json` : 2 mentions) ; qualité `qualities#incassable` `present` (LDB 298).
- `LRCC 71 l.15-19` **[armure·neuf]** Armure de gromril — comme armure de plates, +3 PA ; porteur immunisé aux Blessures critiques (sauf dégâts reçus à 0 Blessure) — `absent`.
- `LRCC 71 l.21-23` **[règle-mécanique·neuf]** Armes en gromril — durables, acceptent les runes — `absent`.
- `LRCC 71 l.25-27` **[objet magique·neuf]** Bouclier de Gudii — gromril, Incassable, contrer = pas de Blessure Critique, Rune majeure d'inflexibilité (+10 Endurance) — `absent` (sonde `gudii`, `inflexibilite`).
- `LRCC 71 l.29-33` **[objet magique·neuf]** Épée von Haffenhof — gromril, Incassable, Arme simple, Rune de découpe (+5 au lieu de +4), ignore tous PA des armures non gromril — `absent` (sonde `von haffenhof`, `rune de decoupe`).

### 72-75 - Un peu d'aide de mes (nouveaux) amis (mini-scénario) (3 règles)
- `LRCC 74 l.65-75` **[règle-mécanique·neuf]** Escalade urbaine : Escalade Complexe (−10) maison à un étage, Difficile (−20) à deux, gouttières aux coins, Grimpeur pour les façades, clôtures Intermédiaire (+0) — `absent` comme table (valeurs d'adaptation de scénario).
- `LRCC 74 l.49-55` **[règle-mécanique·neuf]** Détection nocturne : Perception Accessible (+20) opposée à Discrétion (Urbaine) Intermédiaire (+0) ; endormis/ivres Intermédiaire contre Accessible — valeurs de scénario, `absent`.
- `LRCC 75` (Le guet, 193 l.) : horaires de ravisseurs, Tests de Perception ; aucune entité (valeurs de scénario).
- Ch. 73 Recherche enquêteurs, 74 Repérage, 77-78 : narratifs.

### 76 - Alphonse Hercule de Gascoigne (6)
- `LRCC 76 l.13-25` **[créature/PNJ·neuf]** Alphonse Hercule de Gascoigne, enquêteur halfling (Argent 5) — M3 CC42 CT51 F37 E32 I60 Ag75 Dex65 Int75 FM59 Soc63 B11 ; Arme (Dague) +5, Armure 1 ; +10 Sociabilité des halflings (l.11) — `absent`.
- `LRCC 76 l.27-31` **[objet magique·neuf]** Anneau de subduction — picotement à moins de 3 m d'objet/créature magique ou lanceur de sorts — `absent` (sonde `anneau de subduction`).
- `LRCC 76 l.39-51` **[créature/PNJ·neuf]** Claudia Carbonetti, chef de gang (Argent 3) — M4 CC45 CT38 F42 E54 I35 Ag33 Dex28 Int41 FM35 Soc28 B17 ; Arbalète de poing +7 (10), Coup-de-poing +10, Épées +10, Armure 2 — `absent`.
- `LRCC 76 l.53-63` **[créature/PNJ·neuf]** Paolo Gentile, coupe-jarret (Bronze 3) — M4 CC55 CT28 F51 E41 I32 Ag30 B16 ; Tromblon +8 (20), Épée +9, Armure 1 — `absent`.
- `LRCC 76 l.69-74` **[créature·neuf]** Giuseppe le chien, molosse tiléen — M4 CC45 F30 E30 I30 Ag25 Int15 FM10 Soc15 B10 ; Arme (Dents) +6, Armure 1, Frénésie, Morsure +6 — `absent`.
- `LRCC 76 l.80-90` **[créature·neuf]** Knud, Britta, Ilona et Mikhail, coupe-jarrets (Bronze 3) — toutes caractéristiques 35, B15 ; Coup-de-poing +6, Épée +7, Armure 1 ; Combat déloyal, Dur à cuire — `absent`.

### 79 - Oberholzbek (0) / 80 - L'horreur dans les mines (4)
- `LRCC 80 l.21-31` **[règle-mécanique·neuf]** Poches de gaz (grisou) — Perception Complexe (−10) pour sentir ; 5 % cumulés par mètre avec flamme nue ; explosion : 1d10 Dégâts (Armure, BE), Résistance Intermédiaire ou À Terre, BE − DR États Assourdi et Sonné, 1 En flammes ; −10 Agilité après 8 h, levé après 2 h à l'air libre — `absent` (sonde `poche de gaz`, `grisou` : seule la prose de `trappings#lampe-davrich`).
- `LRCC 80 l.33-41` **[règle-mécanique·neuf]** Effondrements miniers — 10 % par 12 h ; Athlétisme Intermédiaire ; 5 Dégâts (pan de mur) / 7 Dégâts + Force Accessible (+20) (plafond, 2d10 m) ; déblaiement 1d10 h pour 3 m² (−1 h par aide) / 2d10 h — `absent` (sonde `effondrement` : `structure-criticals.json`, `spells.json` distincts).
- `LRCC 80 l.43-47, 87-89` **[règle-mécanique·neuf]** Orientation et mouvement dans la mine (Orientation Complexe (−10) si pressé ; Athlétisme Accessible (+20) à la course) ; Éboulis (temps ×2, Athlétisme Accessible (+20)) — `absent` (sonde `eboulis`).
- `LRCC 80 l.49-65` **[règle-mécanique·neuf]** Jouer l'horreur murine — Mouvement 2 en creusant, 20 Rounds par niveau (Mouvement 4 dans son tunnel), retraite à ≤10 Blessures, régénère jusqu'à ≥25 ; chaque ruse ne la prend qu'une fois — `absent` (créature `absent` ch. 25).

### 82 - Points d'Expérience (0) / 91 - Récompenses et PX (0)
- barèmes de PX (20/20/50 ; Le guet 75 l.171-173) : valeurs de scénario, non-entités.

### 83 - PNJ (2)
- `LRCC 83 l.9-21` **[créature/PNJ·neuf]** Martina Kurtz, contremaître de la mine (Argent 4) — M4 CC45 CT30 F55 E45 I54 Ag33 Dex34 Int28 FM43 Soc38 B21 ; Arme (Pioche) +10, Armure 1 ; lampe Davrich — `absent` (lampe : `present:trappings#lampe-davrich`, LDB).
- `LRCC 83 l.27-39` **[créature/PNJ·neuf]** Wilhelm Koch, prospecteur (Bronze 2) — M4 CC26 CT24 F35 E40 I34 Ag33 Dex25 Int22 FM22 Soc22 B13 ; Arme (Dague) +5, Arme (Pioche) +8, Armure 1 ; Corruptions mentales — `absent`.

### 84-89 - Le retour du Seigneur des tombes, déroulement, Parties 1-4 (0 entité chiffrée)
- narratifs et Tests ponctuels (Charme, Perception, Savoir) ; `LRCC 88 l.57-61` : usage de la Bave (`present:trappings#bave`, LDB 306) — aucune entité nouvelle.

### 90 - Partie cinq - Charogne dans les montagnes (2)
- `LRCC 90 l.41-71` **[règle-mécanique·neuf]** Assaut du dirigeable : dirigeable 200 points de Dégâts, squelettes 4 Dégâts/Round chacun, Escalade Intermédiaire par Round, −10 aux attaques, Athlétisme Facile (+40) en cas de Blessure, Dextérité Difficile (−20), chute de 3 m à l'atterrissage — `absent` (sonde `dirigeable` : 1 occurrence `spells.json`).
- `LRCC 90 l.73-85` **[table·neuf]** Les choses empirent (1d10 : 1-5 rien, 6-7 Squelettes, 8 Crâne volant, 9 Charognard, 10 sort Crâne hurlant/Attaques en chaîne/Vol de vie) — `absent` ; sorts cités `present` (`spells#crane-hurlant`, `#attaques-en-chaine`, `#vol-de-vie`, LDB).
- Chauves-souris cruelles (fell bats) l.67, aigle l.65 : sans profil.

### 92 - PNJ et Monstres (0)
- titre de chapitre.

### 93 - Hans Gräber, le Seigneur des tombes (4)
- `LRCC 93 l.7-23` **[créature/PNJ·neuf]** Hans Gräber, ancien moine, sorcier niveau 4 (nécromancien) — M4 CC34 CT39 F27 E32 I35 Ag42 Dex44 Int56 FM47 Soc32 B12 ; Magie des Arcanes (Mort, Nécromancie), Magie mineure ; Arme (Bâton) +6, Arme (Dague) +4 ; tous sorts Mort/Nécromancie « à la discrétion du MJ » — `absent` (sonde `graber`).
- `LRCC 93 l.25-34` **[créature·neuf]** Terreur abyssale — M4 CC65 F60 E55 I15 Ag45 Int10 FM50 B84 ; Arme (Griffes) +12, Morsure +10, Armure 2, Mort-vivant, Peur 2, Taille Énorme, Vol 75 — `absent` (sonde `terreur abyssale`).
- `LRCC 93 l.36-41` **[créature·neuf]** Charognard — M4 CC43 F30 E30 I40 Ag30 FM30 B24 ; Arme (Bec) +9, (Griffes) +7, Dressé (Guerre), Mort-vivant, Peur 3, Taille Grande, Vol 100 — `variante:creatures#charognard` (guide-frenchy 559, valeurs non comparées).
- `LRCC 93 l.43-54` **[créature·neuf]** Crânes volants — M variable (Vol 100*), CC45 F35 E37 I41 Ag34 Dex30 B3 ; Fabriqué, Instable, Morsure +4, Mort-vivant, Peur 2, Taille Très Petit — `absent`.

### 94 - Index (0) / 95 - Aides de jeu (1)
- `LRCC 95 l.7-11` **[table·neuf]** Difficultés du crochetage — Volets fermés Accessible (+20) DR 0 ; Porte intérieure Intermédiaire (+0) DR 2 ; Porte extérieure Complexe (−10) DR 2 — `absent` (sonde `crochetage` : `tables.json` 1 hit hors serrures — aucune table de serrures ; `serrure` : 0).

### 00-06 : index, couverture, plans, sommaire, crédits (0)
- sans entité de jeu.

### Hors périmètre / non couvert
- Paragraphes narratifs longs des chapitres 07, 08, 09, 11, 12, 13, 14, 15, 16, 17, 18, 19 : filtrés par longueur de ligne (coupe 420/700 caractères) et par `grep` de marqueurs mécaniques (Test, Talent, Trait, Dégâts, tableaux) ; pas relus mot à mot. Les lignes de statblocks, tableaux et règles ont été lues en entier.
- Chapitres 26-28, 30-40, 45-58, 60-61, 63-64, 66, 69, 72-73, 77-79, 81, 84-89, 91, 94 lus par marqueurs mécaniques et extraction de statblocks seulement (aucune lecture intégrale de la prose) ; chapitres 75 (Le guet) et 74 : seules les lignes de Tests/PX relevées.
- Ch. 02 « Plans de Middenheim », 03 Sommaire, 05 Crédits, 01 Couverture : non lus (cartes/sommaire).
- Comparaison de valeurs fine des entités `present` (spells : seul NI comparé ; trappings : champs principaux comparés, qualités/valeurs rares non) ; `creatures#chef-de-meute` (guide-frenchy 195) et `#charognard` (guide-frenchy 559) non ouverts.
- Pas de relecture des commentaires de code (poison de commentaire) ni de `projets/` hors recherche texte (aucune occurrence LRCC).
- Un champ non vérifié : « vent fort ÷2 » du fumigène (LRCC 21 l.157) dans `trappings#bombe-fumigene`.

## Le Pouvoir derrière le Trône : Compagnon (PDTC)

Source : `Source/Warhammer v4 - 3.0 Le Pouvoir Derriere le Trone Compagnon/` (82 fichiers). Réf nue `PDTC NN l.X`.
Sondes catalogue : index des labels de `src/data` (normalisés) + `git grep -n -i "<radical>" -- src/data projets`. Entités PDTC déjà au catalogue : `git grep "pouvoir-derriere-le-trone-compagnon" -- src/data` = spells.json (4 entrées : `cacophonie-scabreuse`, `langue-aceree`, `courage-du-loup` en source ; `consentement` en `alsoIn`) + books.json.
Abréviations : BFM = Bonus de Force Mentale, FM = Force Mentale, BSoc = Bonus de Sociabilité, DR = degré de réussite.

### 21-24 - Le Sceptre de Jade : guide, Slaanesh, Organisation, Méthodes (1)
- `PDTC 23 l.15` **[objet·neuf]** Sceptre de Jade (objet de culte) — souffrance irrésistible à qui le tient ; rumeur de guérison des mutations contre tribut ; aucune valeur chiffrée — absent (sonde : `git grep -i "sceptre de jade" -- src/data projets` = 0) ; objet d'intrigue sans règle chiffrée, à écarter selon le brief
- 22 (Slaanesh), 23 l.9 (cellule jusqu'à 40 individus), 24 (méthodes) : narration, pas d'entité.

### 25 - L'ennemi de mon ennemi (2 talents)
- `PDTC 25 l.17` **[talent·neuf]** Corruption contrôlée — Maxi 1 ; Tests de Résistance pour éviter une mutation Complexes (-10) au lieu d'Intermédiaires (+0) ; à la mutation, 2 jets au choix ; réservé aux fidèles de Slaanesh (l.15) — absent (sonde : `git grep -n -i "Corruption contrôlée" -- src/data projets` = 0 ; talents.json : aucun label « Corruption* »)
- `PDTC 25 l.23` **[talent·neuf]** Sort supplémentaire — Maxi « Spécial » ; un seul sort noté entre parenthèses, ex. Sort supplémentaire (Don de Slaanesh), sans besoin d'être du Domaine de Slaanesh ; réservé aux fidèles de Slaanesh — absent (sonde : `git grep -n -i "Sort supplémentaire" -- src projets` : seule occurrence `src/data/schemas/defs/domains.ts:156`, champ `extraSpells` d'un autre mécanisme)
- `PDTC 25 l.15` **[groupe·neuf]** accès réservé aux fidèles de Slaanesh — groupe existant `groups.json#slaanesh` « Suivants de Slaanesh » (l.231) ; emplacement PDTC à ajouter

### 26 - Cultistes du Sceptre de Jade (3 règles)
- `PDTC 26 l.11-15` **[règle-mécanique·neuf]** Cultiste mineur : profil LDB p.333 + Savoir (Chaos) et Signes secrets (Sceptre de Jade) ; carrière ordinaire Lettrés/Citadins/Courtisans + Identité secrète ; 25 % de mutation (colonne Slaanesh du tableau des mutations EDOC p.66-68) — créature de base `creatures#cultiste` (LDB 333) présente ; règle d'extension absente (sonde : `git grep -n -i "Sceptre de Jade" -- src/data projets` = 0)
- `PDTC 26 l.19-21` **[règle-mécanique·neuf]** Cultiste majeur : Argent/Or, Savoir (Chaos), Savoir (Slaanesh), Signes secrets (Sceptre de Jade), Identité secrète, Corruption contrôlée, Trait Corruption (Mineure) ; 50 % de mutation (source écrit « cultiste mineur » : coquille) — absent (même sonde)
- `PDTC 26 l.25-34` **[règle-mécanique·neuf]** Sorcier du culte (table par Niveau, l.27-32) : 1 Signes secrets (Sceptre de Jade) + Identité secrète ; 2 Savoir (Slaanesh) + Magie du Chaos (Slaanesh) + Corruption (Mineure) ; 3 Savoir (Chaos) + Corruption contrôlée ; 4 Savant (Slaanesh) ; 50 % de mutation par niveau — absent (même sonde) ; éléments référencés présents : `talents#identite-secrete`, `talents#magie-du-chaos`, `talents#savant`, `skills#signes-secrets`, `traits#corruption`

### 27 - Le Domaine de Slaanesh (31 sorts : 7 mineurs, 24 d'Arcane)
Mineurs (NI 0) :
- `PDTC 27 l.9` **[sort·neuf]** Appât — NI 0 ; Portée Contact ; Cible 1 ; Durée (BFM) minutes — objet rendu quasi irrésistible — absent (sonde : `git grep -n -i "appât" -- src/data projets` : seul `trappings#appats` « Appâts » LDB 96, objet de chasse sans lien)
- `PDTC 27 l.17` **[sort·neuf]** Bénédiction de Slaanesh — NI 0 ; Vous ; Vous ; (BFM) Rounds — +10 Intelligence ou Sociabilité — absent (sonde : `git grep -i "bénédiction de slaanesh"` = 0 ; bénédictions LDB 221 : autres entités)
- `PDTC 27 l.25` **[sort·neuf]** Détection du vice — NI 0 ; (BFM) m ; 1 ; Instantanée — Test opposé Intuition/Calme, révèle une chose appréciée — absent (sonde : `git grep -i "détection du vice"` = 0)
- `PDTC 27 l.37` **[sort·neuf]** Embrouiller — NI 0 ; Contact ; 1 ; (BFM) Rounds — Test FM ou État Assommé — absent (sonde : index + `git grep -i embrouill` = 0)
- `PDTC 27 l.47` **[sort·neuf]** Endurer l'excès — NI 0 ; Vous ; Vous ; Spéciale — ignore les Exténué pendant une activité appréciée ; à l'arrêt 1 Blessure ignorant BE et armure — absent (sonde : `git grep -i "endurer l"` = 0)
- `PDTC 27 l.53` **[sort·neuf]** Regard lubrique — NI 0 ; (BFM) m ; 1 ; Spéciale — localisation désignée sans malus -20 — absent (sonde : `git grep -i "regard lubrique"` = 0)
- `PDTC 27 l.65` **[sort·neuf]** Toilette — NI 0 ; Vous ; Vous ; Instantanée — propreté instantanée avec défauts — absent (sonde : `git grep -i toilette` : seul `trappings#trousse-de-toilette` ZI, objet distinct)
Arcane :
- `PDTC 27 l.73` **[sort·neuf]** Aura de consentement — NI 12 ; Vous ; ZE (BSoc) m ; (BFM) Rounds — Consentement de zone — absent (sonde : `git grep -i "aura de consentement"` = 0)
- `PDTC 27 l.81` **[sort·neuf]** Caresse cacophonique — NI 6 ; Vous ; ZE (BFM) m ; Instantanée — ennemis à portée de voix : 1 Dégât +3 par DR, armure ignorée — present:`spells.json#cacophonie-scabreuse` (cn 6, source PDTC 27 l.89, `alsoIn` guide-frenchy 290)
- `PDTC 27 l.91` **[sort·neuf]** Caresse de succube — NI 8 ; (Sociabilité) m ; 1 ; (BSoc) heures — Test Calme Accessible (+20)/heure : Exténué puis Aveuglé/Assourdi cumulés, Inconscient si somme ≥ BInit — absent (sonde : `git grep -i "caresse de succube"` = 0 ; `caresse-de-laniph`/`caresse-de-rhya` LDB = autres entités)
- `PDTC 27 l.103` **[sort·neuf]** Caresse maudite — NI 8 ; Contact ; 1 ; Instantanée — tableau Blessures critiques à la tête (LDB p.174) sans os brisés — absent (sonde : `git grep -i "caresse maudite"` = 0)
- `PDTC 27 l.115` **[sort·republie]** Consentement — NI 5 ; (FM) m ; 1 ; (BFM) Rounds — Initiative à 10, déplacements aléatoires, Test Calme (+0) pour agir — present:`spells.json#consentement` (source LDB 257 ; `alsoIn` PDTC 27 l.115 (page 37) déjà posé)
- `PDTC 27 l.127` **[sort·neuf]** Convocation de démonette — NI 12 ; (BFM) m ; Spéciale ; (BFM) Rounds — invoque une démonette (LDB p.335), non contrôlée — absent (sonde : `git grep -i "convocation de d"` = 0) ; `creatures#demonette-de-slaanesh` (LDB 335) présente
- `PDTC 27 l.139` **[sort·neuf]** Convocation de meute de démonettes — NI 25 ; (BFM) m ; Spéciale ; (BFM) Rounds — (BFM) démonettes — absent (idem)
- `PDTC 27 l.151` **[sort·neuf]** Délicieuse torture — NI 6 ; (FM) m ; 1 (amie) ; (BFM) Rounds — perd les États Brisé et n'en gagne plus — absent (sonde : `git grep -i "délicieuse torture"` = 0)
- `PDTC 27 l.163` **[sort·neuf]** Don de Slaanesh — NI 8 ; Vous ; Vous ; (BFM) Rounds — d10 (l.171-182) : 1 Griffe de démonette (Arme magique +9, Corps à corps (Bagarre), non désarmable) ; 2 Aspect démoniaque (Peur 2) ; 3 Sombre séduction ; 4 Aura enchanteresse (Test FM (+0)/Round) ; 5 Chant des sirènes ; 6 Musc soporifique (Perturbant) ; 7 Rapidité surnaturelle (+10 Init/Ag par DR) ; 8-10 deux jets (effets l.184-196) — absent (sonde : `git grep -i "don de slaanesh"` = 0)
- `PDTC 27 l.198` **[sort·neuf]** Engeance du Chaos — NI 10 ; (FM) m ; 1 ; Instantanée — 1 Corruption (tableau LDB p.185) par DR — absent (sonde : `git grep -i "engeance du chaos"` = 0)
- `PDTC 27 l.210` **[sort·neuf]** Fantasmagorie — NI 8 ; Vous ; ZE (BFM) m ; (BFM) Rounds — Trait Perturbant au lanceur et alliés — absent (sonde : `git grep -i fantasmagor` : seul `transmutation-fantasmagorique-de-colchis` VDM = autre entité)
- `PDTC 27 l.222` **[sort·neuf]** Fléau de la chair — NI 10 ; (FM) m ; 1 ; (BFM) Rounds — Test Calme Difficile (-20) ; table d10 par Round (l.236-243 : 1-3 excroissances 2 m ; 4-6 tentacule 1d10×2 m, 1d10+3 Dégâts ; 7-8 rien ; 9-10 déplacement 2d10 m) ; effets permanents sauf mesures drastiques (Point de Destin) — absent (sonde : `git grep -i "fléau de la chair"` = 0)
- `PDTC 27 l.245` **[sort·neuf]** Fouet de Slaanesh — NI 6 ; (BFM) m ; 1 ; (BFM) Rounds — +5 Dégâts ; Test FM (+0) (cran par DR) ou Assommé — absent (sonde : `git grep -i "fouet de slaanesh"` = 0)
- `PDTC 27 l.257` **[sort·neuf]** Illusion irrésistible — NI 8 ; (FM) m ; Voir description ; (BFM) Rounds — Tests FM (+0) pour ne pas se diriger vers l'illusion — absent (sonde : `git grep -i "illusion irr"` = 0 ; `illusion` LDB 252 = autre sort)
- `PDTC 27 l.269` **[sort·neuf]** Langue de vipère — NI 6 ; (BFM) m ; 1 ; (BFM) Rounds — Projectile magique +3 Dégâts, ignore l'Armure — present:`spells.json#langue-aceree` (cn 6, damage 3, ignorePA, source PDTC 27 l.279)
- `PDTC 27 l.281` **[sort·neuf]** Liens de Slaanesh — NI 8 ; (FM) m ; 1 ; (BFM) Rounds — 1 État Empêtré par DR — absent (sonde : `git grep -i "liens de slaanesh"` = 0)
- `PDTC 27 l.293` **[sort·neuf]** Marionnette de chair — NI 10 ; (BFM) m ; 1 ; (FM) minutes — Test opposé étendu de Calme (6 DR), contrôle des actions sans sorts ; Test Intuition (+0) pour identifier — absent (sonde : `git grep -i "marionnette de chair"` = 0)
- `PDTC 27 l.305` **[sort·neuf]** Masque de désir — NI 8 ; Contact ; 1 ; (BFM) heures — retire tous les États, cache les blessures, +10 Sociabilité — absent (sonde : `git grep -i "masque de désir"` = 0)
- `PDTC 27 l.317` **[sort·neuf]** Merveilleuse agonie — NI 6 ; (BFM) m ; 1 ; Instantanée, Spéciale — Projectile magique +6 ; touche à la tête : Empêtré maintenu (BFM) Rounds, FM au lieu de F — absent (sonde : `git grep -i "merveilleuse agonie"` = 0)
- `PDTC 27 l.329` **[sort·neuf]** Murmures imprudents — NI 8 ; 1,5 km ; 1 ; Instantanée — Test opposé étendu de Calme (6 DR) : le gagnant apprend l'Ambition ; Test Calme (+0) ou 1 Corruption — absent (sonde : `git grep -i "murmures imprudents"` = 0 ; `spells#murmures` LDB 241 et `miscast#*murmures-mortels` = autres entités)
- `PDTC 27 l.339` **[sort·neuf]** Pavane de Slaanesh — NI 8 ; Vous ; ZE (BSoc) m ; (FM) Rounds — Test Calme (+0) sinon danse ; Surpris au 1er Round si attaqués — absent (sonde : `git grep -i "pavane de slaanesh"` = 0)
- `PDTC 27 l.351` **[sort·neuf]** Plaisir dans la douleur — NI 6 ; Contact ; 1 ; (BFM) Rounds — Trait Insensible à la douleur (LDB p.340) ; Test Calme Accessible (+20) sur Blessure critique — absent (sonde : `git grep -i "plaisir dans la douleur"` = 0)
- `PDTC 27 l.363` **[sort·neuf]** Souffle d'inspiration — NI 8 ; 1 m ; 1 ; (BFM) jours — bonus = FM du lanceur sur un Test, dissipé après le Test — absent (sonde : `git grep -i "souffle d.inspiration"` = 0)
- `PDTC 27 l.373` **[sort·neuf]** Tourment somptueux — NI 8 ; (FM) m ; ZE (BFM) m ; (BFM) Rounds — État Frénésie (LDB p.190), attaque amis et ennemis — absent (sonde : `git grep -i "tourment somptueux"` = 0)
- Tables internes (rattachées aux sorts, absentes) : `PDTC 27 l.171-182` **[table·neuf]** Don de Slaanesh (d10) ; `PDTC 27 l.236-243` **[table·neuf]** Effets du Fléau de la chair (d10).

### 28-31, 33-34 - Culte d'Ulric : généralités, temples, sites, Ar-Ulric, hérésie, présages (4 lieux)
- `PDTC 29 l.17-23` **[lieu·neuf]** Site de l'illustre pierre — 80 km de Middenheim sur la route d'Altdorf ; sentier ~800 m ; clairière ~1 ha ; bâtiment ~12 m — taille seulement ; absent (sonde : `git grep -i "illustre pierre" -- src/data projets` = 0)
- `PDTC 29 l.25-27` **[lieu·neuf]** Sanctuaire du Loup — ~15 km au nord d'Altdorf, tour de pierre 3 m² sur trois étages — absent (sonde : `git grep -i "sanctuaire du loup"` = 0)
- `PDTC 29 l.33-37` **[lieu·neuf]** Collège du Loup Sacré de la Drakwald — séminaire, ~12 initiés/an, moins de la moitié ordonnés — absent (sonde : `git grep -i "loup sacré"` = 0)
- `PDTC 29 l.11-15` **[lieu·neuf]** Les Entrailles du Loup — site sans donnée chiffrée (renvoi Middenheim p.108) — non retenu.
- 28 l.17-51 (Ulricains historiques), 31 (Ar-Ulric, chasteté), 33 (hérésie sigmarite, Fils d'Ulric l.23), 34 (présages l.9-15 : aucune table chiffrée) : narration ou conseils au MJ, aucun profil ni valeur.

### 32 - Adeptes d'Ulric (1)
- `PDTC 32 l.89-96` **[règle-mécanique·neuf]** PNJ ulricains (génération rapide) — profil standard de la carrière +10 CC, +10 F ; Savoir (Ulric) +10 ; Talents Coup puissant et Guerrier né — absent (sonde : `git grep -i "Savoir (Ulric)\|Guerrier né" -- src/data projets` sans règle de PNJ ulricain)
- `PDTC 32 l.15`, `l.55-57` : titres (« Enfant du Loup », « Seigneur Loup ») et carrières de référence (Chevalier LDB p.70, Prêtre guerrier LDB p.73) ; narration, non retenu.

### 35 - Miracles d'Ulric (7 miracles ; Portée/Cible/Durée, pas de NI)
Introduction l.5 : miracles facultatifs « à la discrétion du MJ » (règle optionnelle). Aucun n'est un miracle LDB republié (LDB 227-228 présents sous-type Ulric : Frisson du givre, Fureur d'Ulric, Hurlement du loup, Jugement du Roi de la neige, Morsure de l'hiver, Peau de loup d'hiver : noms distincts).
- `PDTC 35 l.7` **[miracle·neuf]** Anéantissement des faibles — Vous ; Vous ; (BSoc) Rounds — relance d'une attaque manquée par Round — absent (sonde : `git grep -i "anéantissement des faibles"` = 0)
- `PDTC 35 l.15` **[miracle·neuf]** Cœur du loup — Vous ; ZE (BSoc) m ; (BSoc) Rounds — alliés perdent Brisé, immunisés Peur/Terreur/Intimidation/Effrayant — present:`spells.json#courage-du-loup` (label « Cœur du loup », source PDTC 35 l.23, `alsoIn` guide-frenchy 93)
- `PDTC 35 l.25` **[miracle·neuf]** Engelure — (Sociabilité) m ; 1 ; spéciale — 1d10 Blessures ignorant Armure et BE ; Test Résistance (+0) ou sans action au prochain tour sauf défense — absent (sonde : `git grep -i engelure` = 0)
- `PDTC 35 l.35` **[miracle·neuf]** Force du givre — Vous ; Vous ; (BSoc) heures — immunité au froid — absent (sonde : `git grep -i "force du givre"` = 0 ; `frisson-du-givre` LDB 227 = autre)
- `PDTC 35 l.45` **[miracle·neuf]** Hurlement de la bataille — Vous ; Vous ; (BSoc) Rounds — Talent Charge berserk (LDB p.134), cumulable — absent (sonde : `git grep -i "hurlement de la bataille"` = 0 ; `hurlement-du-loup` LDB 227 = autre)
- `PDTC 35 l.53` **[miracle·neuf]** Morsure du loup — Vous ; Vous ; (BSoc) Rounds — +20 au jet de Critique par Blessure infligée — absent (sonde : `git grep -i "morsure du loup"` = 0 ; `morsure-de-l-hiver` LDB 227 = autre)
- `PDTC 35 l.61` **[miracle·neuf]** Tempête de glace — (Sociabilité) m ; ZE (BSoc) m ; Instantanée — +5 Dégâts ; Test FM (+0) ou Assommé — absent (sonde : `git grep -i "tempête de glace"` = 0)

### 36 - Index géographique du duché de Middenheim (17 lieux, table d100 l.13-29)
Colonnes : Emplacement / Taille / Dirigeant / Pop / R / Produits / Garnison / Commentaires. Sonde : labels `locations`, `reseau-routier`… (index) + `git grep -n -i -E "Gladbeich|Holzbek|Hovelhof|Immelscheid|Jagerhausen|Nordringen|Schoninhagen|Fort d.Airain" -- src/data projets` = 0 (hors `names.json` noms propres) ; tous **absent**. La table elle-même est **[table·neuf]**.
- `PDTC 36 l.13` **[lieu·neuf]** Middenheim — d100 1-30, taille 4, Graf Boris Todbringer, Pop 40 000, R 5, Commerce, garnison 900a/12 000b
- `PDTC 36 l.14` Fort d'Airain — 31-35, taille 2, Maison Kärzburdger, 25a/45b/100c
- `PDTC 36 l.15` Gladbeich — 36-40, 2, contesté, Pop 101, R 2, Bois, 4b
- `PDTC 36 l.16` Holzbek — 41-44, 1, contesté, Pop 31, R 1, Vivres
- `PDTC 36 l.17` Place de l'Espoir — 45-48, 3, Kärzburdger, Métal, 10a/25c (pénitencier minier)
- `PDTC 36 l.18` Hovelhof — 49-53, 1, Graf, Pop 49, R 1, Vivres, 4b
- `PDTC 36 l.19` Immelscheid — 54-57, 2, Graf, Pop 90, R 2, Bois/Pierre, 6b/10c
- `PDTC 36 l.20` Jagerhausen — 58-63, 1, contesté, Pop 75, R 3, Vivres, 8c
- `PDTC 36 l.21` Linz — 64-68, 2, Margrave Danmark, Pop 139, R 2, Vivres, 8b/12c
- `PDTC 36 l.22` Nordringen — 69-74, 3, Graf, Pop <250, R 2, Bois, 20b/<34c (épidémie de Vérole cérébrale à taches vertes ; `maladies#verole-cerebrale-a-taches-vertes` présente, Middenheim 131)
- `PDTC 36 l.23` Oberholzbek — 75-80, 3, contesté, Pop 302, R 2, Métal, 10b/27c
- `PDTC 36 l.24` Schoninhagen — 81-84, 3, contesté, Pop 171, R 3, Bois/Commerce, 5b/8c
- `PDTC 36 l.25` Sohk — 85-90, 1, Graf, Pop 46, R 1, Bois, 5c
- `PDTC 36 l.26` Solzheim — 91-94, 1, Graf, Pop 37, R 1, Vivres/Bois, 4c
- `PDTC 36 l.27` Thugenheim — 95-98, 2, Graf, Pop 102, R 2, Bois, 6b/11c
- `PDTC 36 l.28` Haut Spit — 99, 1, Graf, R 2, Vivres/Bois
- `PDTC 36 l.29` Warrenburg — 00, 3, Graf, Pop 232, R 1, Vivres (taudis au pied du Fauschlag)

### 37-45 - Quelques personnages importants (profils chiffrés)
Sonde commune : `git grep -n -i -E "nastassia|klaglich|breugal|rothbert|thognar|Begegnen|Mueller" -- src projets` = 0 PNJ (seuls `aa-base-weapons.test.ts:5` mention narrative de Nastassia, `names.json`). 37 : tableaux de présentation, pas de valeur.
- `PDTC 38 l.11-23` **[PNJ·neuf]** Sascha Rothbert — Souteneur humain (Argent 1) ; M4 CC33 CT34 F33 E32 I55 Ag51 Dex50 Int35 FM48 Soc48 B13 ; Arme (Dague) +5 ; 15 compétences, 11 talents — absent
- `PDTC 39 l.15-27` **[PNJ·neuf]** Hausmeister Breugal — Gouverneur humain, ancien conseiller (Or 3) ; M4 CC46 CT31 F44 E46 I32 Ag33 Dex33 Int55 FM65 Soc37 B18 ; Arme (Dague) +6, Préjugé (basse extraction) — absent
- `PDTC 40 l.11-27` **[PNJ·neuf]** Nastassia — Agent secret humain (Or 1) ; M4 CC56 CT49 F37 E35 I60 Ag58 Dex38 Int65 FM60 Soc63 B15 ; Arme (Coupe-gorge) +6, Armure (Cotte de mailles) 2 — PNJ absent ; objets : amulette de cuivre trois fois bénie (Immunité (Poison), verdit sur un plat empoisonné) l.25 ; Coupe-gorge (dague magique : Dégâts +3, Atout Rapide, ignore les PA des armures Points faibles) l.27 — absents (sonde : `git grep -i "coupe-gorge\|amulette de cuivre" -- src/data projets` = 0)
- `PDTC 41 l.17-29` **[PNJ·republie]** Alfric « Demi-nez » Brisenclume — Receleur nain (Argent 2) ; M3 CC42 CT32 F42 E44 I38 Ag30 Dex46 Int49 FM51 Soc38 B16 ; Arme (Dague) +6, Déterminé, Haine (Peaux-vertes), Obstiné, Préjugé (Étrangers) — variante:`creatures.json#alfric-demi-nez-brisenclume` (Middenheim p.39) : Dex 36 au catalogue (PDTC 46), FM 41 (PDTC 51), traits catalogue Animosité (elfe) / Arme +6 / Haine (peau-verte) / Préjugé (étranger), sans Déterminé ni Obstiné ; compétences et talents identiques ; emplacement PDTC à ajouter
- `PDTC 42 l.37-46` **[PNJ·neuf]** Thognar — Assistant nain (Argent 2) ; M3 CC41 CT31 F32 E54 I35 Ag24 Dex42 Int31 FM56 Soc23 B18 ; sans Traits ; 6 talents — absent
- `PDTC 43 l.9-21` **[PNJ·neuf]** Edel Mueller — Grand prêtre humain (Or 1, Verena) ; M4 CC28 CT31 F33 E48 I43 Ag52 Dex35 Int59 FM55 Soc48 B16 ; Sorts : 4 Miracles de Verena au choix — absent
- `PDTC 44 l.11-23` **[PNJ·neuf]** Isolde Begegnen — Grand prêtre humain (Or 1, Shallya) ; M4 CC31 CT32 F34 E50 I44 Ag54 Dex37 Int56 FM51 Soc54 B18 ; Sorts : « 4 Miracles de Verena au choix » (incohérence source : Béni/Invocation (Shallya)) — absent
- `PDTC 45 l.11-23` **[PNJ·neuf]** Brunhilde Klaglich — Maître espion humain (Or 4) ; M4 CC61 CT49 F37 E35 I63 Ag59 Dex40 Int67 FM60 Soc61 B15 ; Arme (Dague +5, Épée magique +7), Armure (Bandeau magique 1, Cotte de mailles 2) — PNJ absent ; objets : bandeau magique (1 PA tête), épée magique (arme simple, Atouts Empaleuse et Dévastatrice), potion d'ivresse « voir p.75 », 2 doses de Brise-cœur (LDB p.306) — absents (sonde : `git grep -i "bandeau magique\|épée magique\|potion d.ivresse" -- src/data projets` = 0 ; Brise-cœur non vérifié)
- 46-57 (Vieilles connaissances) : aucun profil chiffré ; valeurs de scénario seules (`PDTC 54 l.17` 5 CO par skaven capturé vivant ; `PDTC 48 l.15` partage 50-50).

### 20 - Golthog, l'ogre mercenaire (1 + règle)
- `PDTC 20 l.13-20` **[PNJ·neuf]** Golthog — Soldat ogre (Argent 3) ; M6 CC45 CT23 F47 E56 I20 Ag27 Dex22 Int19 FM38 Soc27 B34 ; Arme (Zweihänder) +9, Armure 1 (Bras 3, Corps 3, Tête 2), Préjugé (Personnes minces), Taille (Grande), Vision nocturne — profil PNJ absent de `creatures` (sonde : `git grep -i golthog -- src projets` = `pregens.json` seul)
- `PDTC 20 l.26-28` **[règle-mécanique·neuf]** Golthog PJ : 500 PX à dépenser dans la carrière de soldat (LDB p.74), 2 CO de départ, un ogre coûte environ 3× plus à nourrir — absent

### 58 - Le Changelin (2)
- `PDTC 58 l.17-23` **[créature·neuf]** Changelin de Tzeentch — M4 CC60 CT40 F30 E30 I65 Ag60 Dex35 Int75 FM70 Soc65 B16 ; Arme +11, Corruption (Modérée), Démoniaque 8+, Horreur métamorphe, Infravision, Instable, Lanceur de Sorts (Tzeentch), Perturbant, Peur 2 — absent (sonde : `git grep -n -i changelin -- src/data projets` = 0 ; `creatures#doppelgangers` BNO 21 / `traits#doppelganger` : entités distinctes, citées comme alternative)
- `PDTC 58 l.13-15` **[trait·neuf]** Horreur métamorphe (exclusif au changelin) — transformation instantanée 1×/Round en une espèce du bestiaire LDB ou un individu étudié (BInt heures), adopte les Traits standards, peut utiliser les caractéristiques de la cible, Compétences sans souvenirs — absent (sonde : `git grep -i "horreur métamorphe\|horreur-m" -- src/data projets` = 0 ; `traits#metamorphose` Middenheim 116 = autre)

### 63 - Dans les égouts (4)
- `PDTC 63 l.53` **[table·neuf]** Rencontres dans les égouts (d10, 80 % par plage de 10 min) : 1-4 cultiste seul ; 5-6 patrouille 2-4 ; 7-8 guerrier des clans (LDB p.337) ; 9-10 2-4 guerriers + vermine de choc — table de scénario ; absente
- `PDTC 63 l.76-80` **[règle-mécanique·neuf]** Piège à fil et gaz jaunâtre : Perception (+0), Agilité Complexe (-10) ; ZE 2 m de rayon +2 m/Round pendant 1d10 demi-Rounds ; Endurance Difficile (-20) sinon inconscience 1d10 minutes — scénario ; absente
- `PDTC 63 l.124-126` **[objet magique·neuf]** Anneau magique de Skretth — lance Réanimation (LDB p.257) avec +6 DR, deux fois — absent (sonde : `git grep -i "anneau magique" -- src/data projets` : aucune entrée de cet objet)
- `PDTC 63 l.122` **[objet·neuf]** Tabac de mandragore (10 doses) — mentionné sans valeur ; `trappings#racine-de-mandragore` existe (hors PDTC) ; tabac absent

### 66 - PNJ et monstres, « Le Rituel » (6 profils, 7 blocs)
Sonde : `git grep -n -i -E "tavelli|parvisch|skretth|croc jaune" -- src projets` = 0 PNJ nommé ; `creatures#cultiste` LDB 333 et « Prophète Gris » (creatures.json:62474, générique) existent.
- `PDTC 66 l.9-23` **[PNJ·neuf]** Peter Tavelli — Cultiste du Croc Jaune (Bronze 4) ; M4 CC32 CT36 F32 E34 I30 Ag41 Dex30 Int32 FM32 Soc35 B12 ; À distance (Arbalète) +9 (60), Arme (Gourdin) +7, Préjugé — absent
- `PDTC 66 l.35-47` **[PNJ·neuf]** Tigrati « la Tronche » Parvisch — Cultiste (Bronze 2) ; M4 CC33 CT32 F40 E40 I29 Ag26 Dex37 Int22 FM29 Soc22 B14 ; Arme (Gourdin) +8, Parasité (Puces) — absent
- `PDTC 66 l.53-69` **[créature·neuf]** Cultistes du Croc Jaune v1 — M4 CC34 CT34 F40 E40 I33 Ag32 Dex35 Int28 FM31 Soc30 B15 ; Arme (Dague +7, Gourdin +8), Armure (Veste de cuir) 1 — absent
- `PDTC 66 l.71-81` **[créature·neuf]** Cultistes du Croc Jaune v2 — CC44 F50 B20 ; Arme (Dague +7, Gourdin +9), Armure (Cotte de mailles) 2 ; Coup puissant, Dur à cuire, Frappe assommante — absent
- `PDTC 66 l.87-101` **[PNJ·neuf]** Skretth, Prophète gris v1 — M5 CC33 CT25 F36 E38 I40 Ag40 Dex45 Int54 FM39 Soc19 B12 ; Lanceur de sorts (Rat Cornu), Corruption mentale (Imprévisible fantaisiste), Mage de guerre ; Sorts Armure aethyrique, Carreau — absent
- `PDTC 66 l.103-117` **[PNJ·neuf]** Skretth v2 — FM51 B20 ; Focalisation (Dhar) 71 ; malepierre doublant le DR de 3 Tests ; Sorts + Attaques en chaîne, Terrifiant — absent

### 78 - PNJ et monstres, « Des crânes volants » (14 blocs)
Sonde : `git grep -n -i -E "rocheteau|aschaffenberg|gudhoffen|lechart|kurt schulz|crânes? volants?|Gräber" -- src projets` = 0 (hors `names.json:1827`) ; `creatures#zombie` LDB 330 et `creatures#squelette` LDB 329 génériques existent.
- `PDTC 78 l.15-25` **[PNJ·neuf]** Henri-Philippe Rocheteau — Doyen (Argent 2) ; M4 CC42 CT35 F43 E41 I39 Ag36 Dex33 Int52 FM43 Soc54 B16 — absent
- `PDTC 78 l.27-37` **[PNJ·neuf]** Elisabet Rocheteau — Échevin (Bronze 4) ; CC36 CT38 F37 E45 I35 Ag43 Dex36 Int48 FM36 Soc36 B14 — absent
- `PDTC 78 l.51-61` **[PNJ·neuf]** Parzival Tristan Aschaffenberg — Noble, ancien soldat (Argent 5*, statut réduit) ; CC42 CT35 F39 E36 I39 Ag33 Dex36 Int32 FM38 Soc36 B12 — absent
- `PDTC 78 l.67-79` **[PNJ·neuf]** Isolde Gudhoffen — Échevin (Bronze 3) ; CC32 CT35 F32 E36 I33 Ag37 Dex34 Int36 FM33 Soc41 B14 ; Attirant 2 — absent
- `PDTC 78 l.85-94` **[PNJ·neuf]** La Milice — Sentinelle (Argent 1) ; CC36 CT32 F38 E42 I33 Ag43 Dex31 Int33 FM32 Soc34 B14 ; Arme (Épée) +7, Armure 1 (5) — absent
- `PDTC 78 l.104-111` **[PNJ·neuf]** Villageois classique (Bronze 3) ; CC35 CT30 F35 E35 I30 Ag35 Dex30 Int30 FM30 Soc30 B12 ; Préjugé (Étrangers) — absent
- `PDTC 78 l.127-137` **[PNJ·neuf]** Wuder Lechart — Fou du village (Bronze 0) ; CC32 CT26 F37 E55 I22 Ag24 Dex19 Int09 FM11 Soc14 B14 ; Coriace*, Corruption mentale (Totalement déséquilibré), Immunité (Peur)* ; fragment de malepierre (15 CO), malepierre (50 CO) — absent
- `PDTC 78 l.145-152` **[créature·neuf]** Crânes volants v1 — M* CC45 F35 E37 I41 Ag34 Dex30 B3 ; Arme +5, Fabriqué, Morsure +4, Mort-vivant, Peur 2, Taille (Très petit), Vision nocturne, Vol* 100 ; Optionnel Infecté — absent (sonde : `git grep -i "crânes volants"` = 0)
- `PDTC 78 l.154-161` **[créature·neuf]** Crânes volants v2 — CC65 F45 B10 ; Arme +6, Morsure +5, Taille (Petite) ; **Danger ardent** (morsure ≥ 1 Blessure : État En flammes) — absent ; trait « Danger ardent » absent
- `PDTC 78 l.167-174` **[créature·neuf]** Kurt Schulz, zombie v1 — M4 CC55 F30 E30 I05 Ag10 Dex15 B14 ; Arme (Hache) +7, Armure 2, Territorial (Caverne)… — absent
- `PDTC 78 l.176-184` **[créature·neuf]** Kurt Schulz, Champion zombie — CC65 F40 I15 Ag25 Dex25 B23 ; Arme (Hache) +8, Armure 3, Endurant 3 ; Corps à corps (Base 75, Arme d'hast 80) — absent
- `PDTC 78 l.192-206` **[PNJ·neuf]** Hans Gräber — Novice, Seigneur sorcier (Nécromancien) ; CC34 CT39 F27 E32 I35 Ag42 Dex44 Int56 FM47 Soc32 B12 ; Magie des Arcanes (Mort, Nécromancie) ; Sorts : tous ceux des Domaines Mort et Nécromancie « à la discrétion du MJ » — absent
- `PDTC 78 l.216-222` **[créature·neuf]** Squelettes sans tête — CC25 CT25 F30 E30 I20 Ag20 Dex25 B12 ; Arme +7, Armure 2 ; règle **Sans tête** l.222 (coup à la tête = coup au corps si ≥ 2 DR, sinon échec) — absent ; trait « Sans tête » absent
- `PDTC 78 l.224-232` **[créature·neuf]** Champions squelettes sans tête — CC45 CT45 F40 B14 ; À distance (Arc) +7 (50), Arme +8, Armure 2 — absent

### 74, 76, 77 - Règles de l'aventure « Des crânes volants » (3)
- `PDTC 74 l.7-13` **[règle-mécanique·neuf]** États des crânes Actif / Passif / Inactif / Mort (Perception (+0), source de Chaos à moins de 5 m, mort après 24 h loin d'une source de Chaos) — absent
- `PDTC 76 l.17-27` **[sort·neuf]** Mouchard — NI 2 ; Portée Contact ; Cible 1 ; Durée (BFM) heures — toile de (BFM) m autour d'un objet, alerte à l'entrée d'une créature de taille Petite+ ; Résistance Difficile (-20) pour se réveiller ; Intuition Difficile (-20) pour le détecter avec Seconde vue — absent de spells.json (sonde : `git grep -n -i mouchard -- src/data projets` : seule `projets/atelier-pnj/conversion-v1.ts:114` `'guide-snitch': 'Mouchard'` = mapping d'import, aucun id `snitch`/`mouchard` dans spells.json)
- `PDTC 77 l.25-29` **[règle-mécanique·neuf]** Retour de Gräber : Point de Destin PNJ (Meurs un autre jour, LDB p.170), Haine éternelle (fantôme/spectre de cairn), Voleur de corps (Test opposé de FM) — options de scénario ; absentes

### 14 - Le vin de la folie (1)
- `PDTC 14 l.49` **[drogue·neuf]** Mosca estalienne — Coût 15/– ; Enc 0 ; Disponibilité Rare ; chaque dose +10 Endurance et Agilité, -10 Intelligence et FM, supprime les Exténué et empêche d'en recevoir, durée BEnd heures — absent (sonde : `git grep -n -i mosca -- src/data projets` = 0)

### 19 - Dévorer le monde (1)
- `PDTC 19 l.13-19` **[objet magique·neuf]** Amulette en croissant de lune (Eric Schmidt) — par jour de port après le premier : Test Calme Accessible (+20), échec = cauchemars, Échec impressionnant ou pire = Exténué ; note de Shyish hors Middenheim (Ghur la masque en ville) — absent (sonde : `git grep -n -i "croissant de lune\|amulette" -- src/data projets` : aucune entrée de ce nom)

### 79 - Personnages (2 pré-tirés republiés)
- `PDTC 79 l.3-153` **[pré-tiré·republie]** Erina Eberhauer — Maître sorcier, Or 1 ; CC34 CT31 F30 E31 I33 Ag27 Dex29 Int38 FM32 Soc31 (avances +10 CC/Ag/Int/FM) ; Destin 3, Résilience 3, Excellence ; 11 sorts (Bruits, Chute, Coup de vent, Éblouissant, Envol, Fléchette, Grands feux d'U'Zhul, L'Épée ardente de Rhuin, Lumière, Serrure ouverte, Tendre l'oreille) — present:`pregens.json#erina-eberhauer` (source PDTP 01 l.157 ; initiales, avances, talents, sorts identiques) ; emplacement PDTC à ajouter ; PDTC porte XP 2175 (catalogue `xp:0`)
- `PDTC 79 l.155-304` **[pré-tiré·republie]** Golthog — Soldat (carrière Hors-la-loi, Argent), Ogre ; CC40 CT23 F47 E51 I20 Ag27 Dex22 Int19 FM33 Soc27 (avances +5 CC/E/FM) ; Destin 1, Résilience 3, Vengeance ; talents Combat déloyal, Résistance (Poisons ingérés), Savoir-vivre (Soldats), Taille (Grande), Très fort, Vice (Nourriture), Vision nocturne — present:`pregens.json#golthog` (source PDTP 01 l.355 ; valeurs identiques ; le catalogue porte `massif` là où PDTC écrit Taille (Grande), à vérifier hors lot) ; emplacement PDTC à ajouter ; XP 2425 (catalogue `xp:0`)

### Lus sans entité retenue
- 00-09, 12-13, 15-18, 59-62, 64-65, 67-73, 75, 80-81 : narration, récompenses de scénario (PX, CO : 12, 14 l.107, 15 l.17/27, 16 l.41, 18, 65 l.11-24, 72 l.49), ours de 16 l.11 = profil standard LDB 315 avec Mouvement 3 ; aucune entité en plus de celles listées.

### Hors périmètre / non couvert
- Prose de scénario lue par grep (statblocks, tables `^|`, Test, Atout/Défaut, NI, CO, potion, poison, amulette, anneau) et non ligne à ligne : 02, 04-13 (11 « Évènements » 72 Ko : table des invités l.13-50 et menu l.164-196 seulement), 15-17, 60-62, 64, 67-73, 75, 77 hors l.25-29, 80-81. Un effet chiffré noyé dans un paragraphe sans mot-clé a pu m'échapper.
- 28 l.17 (Frères de sang), 30, 31, 33, 34 : lus, aucune valeur.
- Entrées catalogue déjà rattachées : seuls cn/range/target/duration/effets de `cacophonie-scabreuse`, `langue-aceree`, `courage-du-loup`, `consentement` relus ; profils référencés (Cultiste LDB 333, Démonette LDB 335, Guerrier des clans/Vermine de choc LDB 337, Brise-cœur LDB 306) non vérifiés dans ce lot.
- Poison de commentaire : aucun relevé (lot en lecture de Source/). Incohérences de la source : PDTC 26 l.21 (« cultiste mineur » pour majeur) ; PDTC 44 l.23 (« Miracles de Verena » pour Shallya).
