# Inventaire de complétude — L'Empire en Ruine (EER) et son Compagnon (EERC)

Ticket: #7384

> Artefact DATÉ 2026-12-21 — sortie de l'inventaire par TYPE d'entité de `docs/ajouter-un-livre-source.md` § 5, quatre lecteurs, confrontée à `src/data/` à la tête `30133f1e93`. Se supprime quand #7384 est soldé.
> Les réfs `NNN l.X` visent un découpage local, non publié : au catalogue, ces livres se citent à la page.

## Réconciliation (décisions)

Même frontière qu'au tome 4 (`docs/plans/2026-12-04-lrc-lrcc-pdtc-inventaire-entites.md`) : le catalogue reçoit ce qui sert hors de la campagne, le scénario attend l'adaptation de l'aventure.

| Livre | Contenu | Couche | Disposition |
|---|---|---|---|
| EERC, EER | sorts Pas fantomatiques et Rayon de haine (remplacent la version du guide), Couteau dans le dos, Gork va t'avoir, Linceul de nuit | système | au catalogue ; Mots agiles hors catalogue, aucune op ne porte son effet |
| EER, EERC | 7 profils sans nom propre (EER p.71, 180, 187 ; EERC p.22, 42, 118), enseignes et statues animées, visions de l'amanite mauve | système | au catalogue |
| EERC | 15 créatures, et la VF officielle du Plongeur de la Mort, de l'Incendiaire de Tzeentch et du Colosse nécrofex | système | au catalogue |
| EER | 19 créatures et profils génériques (010, 015, 049, 079, 084, 090) | système | au catalogue |
| EER, EERC | 7 Traits, Souffle Maleflamme, État Paniqué, Déclencheur de Frénésie, tableau Magie sauvage | système | au catalogue ; clauses sans vocabulaire : #7422 |
| EER, EERC | 37 objets à effet propre, uniques compris, et 5 runes | système | au catalogue ; clauses sans vocabulaire : #7422 |
| EER | *Le Carroburg*, son canon et son pierrier | système | au catalogue |
| EER | canon Feu d'enfer | système | même arme que `batterie-tonnerre-de-feu` (AA) : une citation de plus |
| EER | dirigeable *Loup du Ciel* et ses règles | système | #7421 : aucun milieu aérien au moteur |
| EER, EERC | profils déjà au catalogue avec d'autres valeurs (fantôme, gobelin de la nuit, snotling, mutant, `boulet`, `beate-moser`, zombie, harpies, gor, ungor, cultiste) | système | variantes, #5934 |
| EER, EERC | objets nommés sans aucune valeur imprimée (crocs runiques du Nordland et du Middenland, Cracheur de plomb) | système | non créés : rien à saisir |
| EER, EERC | PNJ nommés, Impératrice écarlate, allégeance, conseil, siège, batailles, rumeurs, tables et règles locales, cartes et aides de jeu en image | scénario | #7461 |
| EER | poudre hilarante, nécessaire d'ingénieur | récit | non créés : aucune règle ni valeur imprimée |

## L'Empire en Ruine, fichiers 005 à 059

### Inventaire EER, fichiers 005 à 059 (#7384), lecture seule

Tous les fichiers 005 à 059 ont été lus en entier. 027, 038, 044 et 051 ne sont que des titres de chapitre.

Folio = page PDF − 4, situé par le PDF. « NEUF » veut dire : aucune entrée trouvée par recherche de libellé et, pour les profils, aucune entrée de `creatures*.json` avec les mêmes 12 caractéristiques.

#### 1. Créatures et PNJ à profil (34 blocs)

| type | nom imprimé | réf | folio | statut | id ou motif |
|---|---|---|---|---|---|
| PNJ générique | Cultiste du Chaos (Argent 2) | EER 010 l.9 | 18 | NEUF | homonyme partiel `cultiste` (LDB p333), autre profil (tout à 30, B 12) |
| PNJ générique | Fanatique religieux (Bronze 1) | EER 010 l.21 | 18 | NEUF | |
| PNJ générique | Ruraux (Bronze 2) | EER 010 l.31 | 18 | NEUF | `villageois` (HCVM) a un autre profil (B 19) |
| PNJ générique | Serviteur (Argent 1) | EER 010 l.39 | 18 | NEUF | mêmes caractéristiques que `batelier` (HCVM p132), autre entité |
| PNJ générique | Serviteur de confiance (Argent 3) | EER 010 l.47 | 18 | NEUF | |
| PNJ générique | Chevalier (Argent 5) | EER 010 l.67 | 19 | NEUF | existe comme carrière seulement |
| PNJ générique | Chevalier commandeur (Or 2) | EER 010 l.85 | 19 | NEUF | existe comme niveau de carrière seulement (`chevalier-3`) |
| PNJ générique | Soldat (Argent 3) | EER 010 l.99 | 19 | NEUF | |
| PNJ générique | Sergent (Argent 5) | EER 010 l.115 | 19 | NEUF | `sergent-du-guet` (HCVM) diffère |
| PNJ | Graf Liepmund Holzkrug | EER 010 l.153 | 20 | NEUF | |
| PNJ | Immanuel-Ferrand Holswig Schliestein | EER 010 l.191 | 21 | NEUF | |
| PNJ | Yann Zuntermein | EER 010 l.227 | 22 | NEUF | |
| PNJ | Wolfgang Holswig-Abenauer | EER 010 l.267 | 23 | NEUF | |
| PNJ | Volkmar « le Sinistre » von Hindenstern | EER 010 l.309 | 24 | NEUF | |
| PNJ | Yorri XV | EER 010 l.357 | 25 | NEUF | |
| PNJ | Emmanuelle von Liebwitz | EER 010 l.401 | 26 | NEUF | |
| PNJ | Hermann von Feilbach | EER 010 l.435 | 27 | NEUF | |
| PNJ | Graf Boris Todbringer | EER 010 l.471 | 28 | NEUF | |
| PNJ | Baron Heinrich Todbringer | EER 010 l.487 | 29 | NEUF | |
| PNJ | Katarina Todbringer | EER 010 l.491 | 29 | NEUF | |
| PNJ | Ar-Ulric Emil Valgeir | EER 010 l.523 | 30 | NEUF | `moritz-valgeir` est un autre personnage |
| PNJ | Vieran Thugenheim | EER 010 l.565 | 31 | NEUF | |
| PNJ | Malthe Barthelm | EER 010 l.579 | 32 | NEUF | |
| PNJ | Karl Heinz Wasmeir (titre ; « Wasmeier » ailleurs) | EER 010 l.617 | 33 | NEUF | |
| PNJ | Colonel Reikhardt Sievers | EER 010 l.649 | 34 | NEUF | |
| PNJ (bloc commun) | Nabbi Nodrisson et Sindri Suttrisdottir | EER 014 l.118 | 39 | NEUF | |
| créature | Aigle géant | EER 015 l.25 | 41 | NEUF | `grand-aigle` (ZI p62) a un autre profil (F 55, B 68, Énorme contre Grande) |
| PNJ | Nielsa Klammer | EER 016 l.13 | 42 | NEUF | |
| PNJ | Sepp Wurnhauser | EER 016 l.21 | 42 | NEUF | |
| PNJ (bloc commun) | Hanne, Boris, Niklas, Mikhal | EER 016 l.27 | 43 | NEUF | |
| PNJ | Elvyra Kleinestun | EER 031 l.13 | 59 | NEUF | |
| PNJ | Beate Moser | EER 037 l.11 | 66 | PRÉSENT DIVERGENT | `beate-moser` (Middenheim p143), détail ci-dessous |
| PNJ générique | Membre des Neuf Yeux (Professeur, Or 1) | EER 042 l.11 | 71 | NEUF | |
| créature | Cochons héraldiques ivres | EER 049 l.85 | 81 | NEUF | `cochon` (EDOC p24) est autre ; nom perdu dans le md, lu dans le PDF |

**Divergences de `beate-moser`.** Les caractéristiques sont identiques. Côté données, il manque ce qu'EER imprime :
- Trait Arme (Hache) +8 et Armure (Corps) 2 : `traits: []` dans les données.
- Corps à corps (Base) 51 : absent de `skills`.
- Six Bénédictions (Bataille, Courage, Puissance, Sauvagerie, Ténacité, Vigueur) et Miracles Frisson du givre, Fureur d'Ulric, Morsure de l'hiver : `spells: []`.
- Destinée : « abandonnée et seule » (EER), « abandonné et seul » (données).
- Le folio EER 66 n'est pas dans `source`.

#### 2. Variantes et réemplois de profil

| type | nom | réf | folio | statut | motif |
|---|---|---|---|---|---|
| variante | Fils d'Ulric (sur Fanatique) | EER 010 l.29 | 18 | NEUF | Assaut féroce, CàC 60 |
| variante | Flagellant sigmarite (sur Fanatique) | EER 010 l.29 | 18 | NEUF | Charge berserk, fléau +9 |
| variante | Chevaliers Panthères | EER 010 l.59 | 19 | NEUF | Talents conditionnels |
| variante | Loups Blancs | EER 010 l.61 | 19 | NEUF | pas d'Armure à la tête, marteau +12 |
| variante | Chevaliers du Cœur Ardent | EER 010 l.63 | 19 | NEUF | Miracles de Sigmar |
| variante | Reiksguard | EER 010 l.65 | 19 | NEUF | 3 Talents |
| variante | Noble (Chevalier sans Armure ni lance) | EER 010 l.77 | 19 | NEUF | |
| variante | Garde / sentinelle (Soldat + Perception 55) | EER 010 l.95 | 19 | NEUF | |
| variante | Ingrid Rademakers | EER 043 l.11 | 74 | NEUF | CàC (Escrime) 88 et 4 Talents |
| variante | Les 9 professeurs (spécialité) | EER 007, 042 | 71 | NEUF | noms : Ruttmann, Haldestaake, Novak, Jessner, Rademakers, Ahlquist, Klaus, Ursin, Fulci |
| réemploi | Griswald Voit (profil de Beate) | EER 009 l.39 | 16 | NEUF | |
| réemploi | Gravin Ekstein, baron Laue (profil Noble) | EER 025 l.63 | non situé | CITÉ SEULEMENT | renvoi à *Altdorf, la Couronne de l'Empire*, repli sur le profil Noble p.19 |

PNJ avec un score isolé, sans profil : Margarethe Savinien (052), Drakberg et ses partenaires de cartes (058), le conducteur de charrette (055).

#### 3. Objets, armes, véhicules, produits

| type | nom imprimé | réf | folio | statut | id ou motif |
|---|---|---|---|---|---|
| objet magique | Imitation de Ghal-Maraz | EER 010 l.445 | 27 | NEUF | |
| qualité/rune | Rune de Tuegobelin | EER 010 l.451 | 27 | NEUF | |
| qualité/rune | Rune de Feu | EER 010 l.453 | 27 | NEUF | |
| objet magique | Sceau d'argent | EER 010 l.455 | 27 | NEUF | |
| objet magique | Amulette de jade | EER 010 l.279 | 23 | NEUF | |
| objet magique | Griffon de jade | EER 010 l.367 | 25 | NEUF | |
| objet | Bâton de commandement | EER 010 l.367 | 25 | NEUF | |
| arme magique | Petite dague d'Emmanuelle (dague magique +5) | EER 010 l.409 | 26 | NEUF | |
| arme | Croc runique du Middenland « Mord-les-Jambes » | EER 010 l.479 | 28 | NEUF | nommé, sans stats |
| arme magique | Taille-Rats | EER 010 l.485 | 29 | NEUF | |
| objet magique | Pendentif des Todbringer (Katarina) | EER 010 l.495 | 29 | NEUF | |
| arme magique | Hache-marteau de Skoll | EER 010 l.527 | 30 | NEUF | |
| armure magique | Plateloup | EER 010 l.529 | 30 | NEUF | |
| arme magique | Croc d'Horros | EER 010 l.577 | 31 | NEUF | |
| objet magique | Bannière de Carroburg | EER 039 l.19 | 67 | NEUF | |
| véhicule | Loup du Ciel, dirigeable nain moyen (avec moteur, bidons, bâches) | EER 014 l.31 | 37 | NEUF | le PDF p.41 : Enc 180, contenance 120, M 2 ou 6, E 40, B 20, longueur 30 |
| arme de siège | Canon Feu d'enfer (185, +12, Explosion 5) | EER 017 l.11 | 43 | NEUF | distinct de `canon-a-repetition-feu-d-enfer` et `-ade2` |
| véhicule partiel | Tank à vapeur *Indomptable* (E 80, 8 Blessures aux engrenages) | EER 049 l.109 | 82 | NEUF | pas de profil complet |
| objet | Nécessaire d'ingénieur | EER 014, 016 | 39, 42 | NEUF | aucun id (les Qualités et le prix ne sont pas donnés) |
| poison | Brise-cœur à effet lent (2d10 h) | EER 010 l.233 | 22 | PRÉSENT DIVERGENT | `brise-coeur` (LDB p306) ; EER décrit une variante |
| poison | Lotus noir | EER 010 l.233 | 22 | PRÉSENT | `lotus-noir` |
| drogue | Délice de Ranald | EER 048 | 78 | PRÉSENT | `delice-de-ranald` |
| drogue | Poudre hilarante | EER 031, 052 | 59, 84 | NEUF | mentionnée sans stats |
| maladie | Fièvre cérébrale pourpre | EER 052 | non situé | PRÉSENT | `fievre-cerebrale-pourpre` (EDO p145) |

Les possessions courantes (armes, armures, pistolets, longue-vue, nécessaire d'écriture, uniforme) ont des entrées.

#### 4. Compétences, talents, traits, sorts, carrières

| type | nom | réf | statut | détail |
|---|---|---|---|---|
| compétence (spécialisation) | Voile (Dirigeable) | EER 014 | NEUF | absent de `skills.json` |
| compétence (spécialisation) | Représentation (Danser) | EER 010 | PRÉSENT | `representation` / `danser` |
| sorts, bénédictions, miracles | tous ceux cités dans les profils | EER 010, 037 | PRÉSENT | libellés trouvés dans `spells.json` (les Bénédictions sous « Bénédiction de X ») ; entrées non relues une à une |
| talents, traits | tous ceux cités dans la liste contrôlée | EER 010 à 042 | PRÉSENT | libellés trouvés ; « Sens aiguisé » est un talent (`sens-aiguise`), pas un trait |
| carrière | titres des profils | EER 010 à 042 | PRÉSENT ou CITÉ | aucune carrière, sort, trait, talent, mutation, état ni race nouveaux dans 005 à 059 |

Les spécialisations de Langue, Signes secrets, Savoir et Musicien des profils n'ont pas été contrôlées une à une (SUPPOSÉ existantes ou libres). Exemples à contrôler : Langue (Ancien Teutogen, Mérogen), Signes secrets propres à la campagne, Musicien (Épinette).

#### 5. Sous-systèmes et tables

| type | nom | réf | folio | statut |
|---|---|---|---|---|
| sous-système | Allégeance du groupe (score, modificateurs de DR, ajustements répartis dans les chapitres) | 007 l.231 | 14 | NEUF |
| table | Dates approximatives de la campagne | 007 l.208 | 14 | NEUF |
| table | Temps de voyage suggérés | 008 l.21 | 15 | NEUF |
| table | Rencontres (6 scènes, sans dé) | 009 l.7-39 | 16 | NEUF |
| table | Tableau des vents (dirigeable) | 014 l.15 | 37 | NEUF ; les vents de `river-navigation.json` (MSRC p29) sont une autre table |
| règle | Charbon, turbines, altitude | 014 l.44 | 37 | NEUF |
| table | Localisations et Coups critiques du dirigeable | 014 l.56-100 | 38-39 | NEUF |
| table | Évolution du feu | 014 l.70 | 38 | NEUF |
| table | Éviter les explosions | 014 l.88 | 39 | NEUF |
| règle | Écrasement et réparations | 014 l.104-112 | 39 | NEUF |
| règle | Panne du moteur | 015 l.29 | 41 | NEUF |
| table | Rumeurs de Middenheim | 022 l.5 | 46-47 | NEUF |
| table | Résolution des 3 esclandres (allégeance) | 025 l.69-150 | non situé | NEUF |
| table | Épier (résultat par DR) | 025 l.190 | 55 | NEUF |
| table | Incident de Warrenburg | 029 l.21 | 57 | NEUF |
| règle | Bataille abstraite de l'Illustre pierre (Test étendu, difficulté selon le nombre) | 035 l.11, 036 l.11 | 64-65 | NEUF |
| table | Complications 2e et 3e attaques (d100) | 035 l.37, 036 l.25 | 64-65 | NEUF |
| table | Bannière et allégeance | 039 l.33 | 68 | NEUF |
| règle | Magie pénalisée au château Reiksguard (−3 / −6 DR) | 040 l.15 | 69 | NEUF |
| table | Explorer le château (d100) et infractions | 042 l.47 | 73 | NEUF |
| table | Chambres des enseignants | 043 l.3 | 74 | NEUF |
| table | Formations du défilé (horaire) | 048 l.33 | 79-80 | NEUF |
| sous-système | Localiser quelqu'un / ragot chronométré | 052 | 84-89 | NEUF |
| table | Embuscade Barthelm et Wasmeier (par Round) | 054 l.29 | 91 | NEUF |
| jeu de taverne | Impératrice écarlate | 058 l.97-101 | 97-98 | NEUF (absent de `tavernGames.json`) |
| règle | Duel au premier sang | 058 l.157 | non situé | NEUF |
| règle citée | Poursuite, Chute, Soutien, Empoigner | 029, 055, 015, 049 | | CITÉ (LDB p.166, 166, 155, 163) ; `regles.json` a Poursuite et Chute |
| règle citée | Voyage sur route et sur rivière | 008 | 15 | CITÉ (EDOC, MSRC) |

Les récompenses en PX de fin de chapitre (015, 025, 037, 042, 049, 055, 059) sont des données d'adaptation, non comptées.

#### 6. Défauts d'extraction

| fichier:ligne (EER) | défaut |
|---|---|
| 049:85 | Nom et en-tête des « Cochons héraldiques ivres » perdus ; bloc collé au milieu du récit de 14h30-15h |
| 058:115-117 | Phrase manquante (« Si un Personnage veut écouter discrètement… Test opposé Intermédiaire (+0) de Discrétion », le PDF p.102). Le livre enchaîne ensuite sur « (Urbaine) Facile (+40) » : deux difficultés contradictoires |
| 010:99-111 | Soldat : le « 55 » de Projectiles (Arbalète) est détaché de sa compétence |
| 010:357-400 | Yorri : « Régénération » et « Protection, Vigueur » transformés en titres |
| 010:579-585, 649-653 | Malthe et Sievers : bloc de profil placé avant le titre et la prose |
| 031:13-15 | Ligne de valeurs d'Elvyra soudée au titre, placée avant l'en-tête |
| 014:31-42 | Tableau du véhicule éclaté (valeurs à prendre dans le PDF p.41) |
| 014:15-29, 56-58, 70-80 | Tables des vents, localisations et feu désordonnées |
| 033:22-39 | Défenseurs : colonnes mélangées |
| 035:37-52 | Complications : colonne des résultats glissée |
| 007 (Neuf Yeux, électeurs, complots), 008:21, 022:5, 039:33, 048:33, 052:21 | Tableaux aplatis ou éclatés ; 008 et 022 à reprendre depuis le PDF |

Les 34 lignes de caractéristiques d'le PDF ont été relevées par script et comparées à l'œil au md : aucun écart de valeur vu. Les valeurs de compétences, talents et possessions n'ont pas été comparées à le PDF (SUPPOSÉ fidèles).

#### 7. Comptes

| type | PRÉSENT | PRÉSENT DIVERGENT | NEUF | CITÉ SEULEMENT |
|---|---|---|---|---|
| Profils créature/PNJ | 0 | 1 | 33 | 0 |
| Variantes et réemplois | 0 | 0 | 11 | 1 |
| Objets, armes, armures, runes, véhicules | 0 | 0 | 19 | 0 |
| Poisons, drogues, maladies | 3 | 1 | 1 | 0 |
| Spécialisations de compétence | 1 | 0 | 1 | 0 |
| Sous-systèmes, règles, tables, jeu | 0 | 0 | 26 | 2 |

Les lignes sorts, talents, traits et carrières du §4 sont des contrôles groupés, hors comptes. La ligne des 9 professeurs compte pour une.

#### Non couvert
- Fichiers 00, 001 à 004, 060 et suivants, et le Compagnon (EERC).
- Cartes et images du PDF.
- La recherche de doublons par caractéristiques ne porte que sur `creatures*.json`.

## L'Empire en Ruine, fichiers 060 à 109

Inventaire EER, fichiers 060-109. Folio = page PDF − 4. Les profils sont comparés en valeurs au texte du PDF (le PDF) : aucune divergence md/PDF relevée sur les chiffres M..B (comparaison visuelle).

**Couverture de lecture**
- 060-106 et 108 lus. Une ligne de 104 (l.13) est partiellement coupée à l'affichage.
- 107 (index) lu en diagonale, début seulement.
- 109 : légendes seules. Les images des aides de jeu et cartes (PDF 204-212) n'ont pas été regardées.

Sauf mention contraire, les « id » sont dans `src/data/`. « NEUF » signifie : aucune entrée trouvée par recherche de libellé (script sur tous les `*.json`).

### 1. Créatures et PNJ nommés à profil (31, tous NEUF)

| type | nom | réf EER | folio |
|---|---|---|---|
| PNJ | Henrik Kappelmuller | 061 l.21 | 104 |
| PNJ | Quintus Fassbinder | 062 l.25 | 106 |
| PNJ | Brunhilde von Flamme | 066 l.23 | 112 |
| PNJ | Ottilie Grissen | 066 l.41 | 113 |
| PNJ | Karl Bauermann | 066 l.55 | 113 |
| PNJ | Cerdic Linden | 068 l.27 | 116 |
| PNJ | Klaus von Bachmann | 068 l.75 | 117 |
| PNJ | Hans Knees | 069 l.17 | 118 |
| PNJ | Orla Feder (mutée, Vol 50) | 069 l.47 | 120 |
| PNJ | Fione Brecht | 070 l.35 | 122 |
| PNJ | Marius Leitdorf | 071 l.57 | 125 |
| PNJ | Marcus Karlssen | 071 l.81 | 126 |
| PNJ | Rauf Wasserburg | 073 l.45 | 129 |
| PNJ | Cruzzik Glouss'crach' | 079 l.33 | 139 |
| PNJ | Slik Gob'lune | 079 l.127 | 141 |
| PNJ | Globnak Bouillid'hom | 079 l.185 | 142 |
| PNJ | Le vieux Gruntlob | 079 l.231 | 142 |
| PNJ | Martin Schmidt | 090 l.17 | 169 |
| créature | Homme-bête à tête de renard | 090 l.41 | 170 |
| PNJ | Frère Adric | 091 l.29 | 171 |
| PNJ | Treize | 092 l.13 | 173 |
| créature | Drexol le Fléau | 093 l.11 | 174 |
| créature | Krukan | 093 l.31 | 174 |
| PNJ | Emil Baecker | 098 l.37 | 180 |
| PNJ | Maria-Luise von Walfen | 100 l.61 | 183 |
| PNJ | Ermine Liebwitz | 101 l.35 | 184 |
| démon | Sheerargetru (à peine exalté) | 103 l.101 | 191 |
| démon | Gideon | 103 l.141 | 192 |
| démon | Héraut traître | 084 l.113 | 152 |
| créature | Minotaure seigneur du Chaos | 084 l.296 | 157 |
| PNJ | Adelfried Jarmund | 084 l.322 | 157 |

### 2. Profils génériques (19)

| nom | réf | folio | statut | id / motif |
|---|---|---|---|---|
| Chamanes (Oddblat, Grikkle) | 079 l.251 | 143 | NEUF | |
| Gobalafrés | 079 l.265 | 143 | NEUF | |
| Gobelins de la nuit Jabo'fou | 079 l.275 | 143 | DIVERGENT | `gobelin-de-la-nuit` (ZI 28). EER : CC31 CT40 F30 E36 I20 Ag39 Dex30 Int30 FM26 Soc20. Données : 30/35/30/35/20/35/30/30/20/20. EER : Armure 1, pas de Haine (Nains) |
| Fanatiques | 079 l.304 | 144 | DIVERGENT | `fanatique-gobelin` (guide-frenchy 441). EER : CC30 CT35 F35 E43 B13. Données : 40/35/40/40 B14 |
| Morveux | 079 l.312 | 144 | NEUF | |
| Snotlings | 079 l.324 | 144 | DIVERGENT | `snotling` : mêmes caractéristiques. EER : Arme +3 (données +4), Effrayé (Elfes), Venin en trait fixe (données : facultatif) |
| Molosse du Chaos à trois têtes | 084 l.17 | 149 | NEUF | |
| Fantômes | 084 l.62 | 151 | DIVERGENT | `fantome` : B50 contre 10, avec Nuée (facultatif des données) |
| Nuée de serpents arcs-en-ciel | 084 l.197 | 153 | NEUF | |
| Zombies | 084 l.242 | 155 | DIVERGENT | `zombie` : mêmes caractéristiques, Armure 2 (facultative dans les données) |
| Horreur rose | 084 l.270 | 156 | PRÉSENT | `horreur-rose` (EDOC 85) : valeurs et traits identiques |
| Horreur bleue | 084 l.278 | 156 | PRÉSENT | `horreur-bleue` (EDOC 85) |
| Harpies | 084 l.346 | 158 | DIVERGENT | `harpies` (bestiaire-non-officiel 23). EER : M5 CC38 CT– F35 E35 B11 Vol 50. Données : M4 CC40 CT25 F40 E40 B18 Vol 60 |
| Gors | 093 l.39 | 175 | DIVERGENT | `gor` : Armure 2 contre 1 (2 est facultatif) |
| Mutants | 093 l.49 | 175 | PRÉSENT | `mutant` (LDB 333) : 30 partout, B12, Arme +7, Corruption mineure, Mutation |
| Ungors | 093 l.71 | 175 | DIVERGENT | `ungor` : F35 contre 30 (vérifié dans le PDF) ; Armure 1 facultative |
| Agents du Spionwerber | 098 l.49 | 180 | NEUF | |
| Fausse garde d'honneur | 102 l.50 | 187 | NEUF | |
| Fidèles cultistes de Gideon | 103 l.153 | 192 | DIVERGENT | `cultiste` : Hallebarde +7 et Armure 1 (données : dague +6, Armure facultative) |

### 3. Variantes de profil (6, toutes NEUF)

| nom | réf | folio |
|---|---|---|
| Sheerargetru exalté | 103 l.113 | 191 |
| Sheerargetru supérieurement exalté | 103 l.125 | 191 |
| Mutant 1 (F +30, Poings +12) | 093 l.61 | 175 |
| Mutant 2 (Morsure +6, Sang corrosif) | 093 l.61 | 175 |
| Mutant 3 (Armure 3) | 093 l.61 | 175 |
| Mutant 4 (Tisonnier +8) | 093 l.61 | 175 |

### 4. Les 5 blocs de Sort (PDF 144, folio 140, Petite Waaagh !)

| nom | réf 079 | NI | portée | cible | durée | statut / proche dans `spells.json` |
|---|---|---|---|---|---|---|
| Couteau dans le dos | l.63 | 6 | FM m | tous alliés peaux-vertes à portée | BFM Rounds | NEUF. Donne Empaleuse et Perforante ; rien de proche trouvé |
| Gork va t'avoir | l.79 | 7 | FM m | 1 | BFM Rounds | NEUF. Exténué +1 par DR. Proche thématique seulement : `lune-de-malheur` (NI 8, 6 m, zone 6 m, 6 Rounds, Fatigue) |
| Linceul de nuit | l.91 | 5 | BFM m | ZdE BFM m | BFM Rounds | NEUF. Ténèbres, Aveuglé, À Terre ; composant belladone |
| Mots agiles | l.103 | 0 | FM m | 1 | BFM minutes | NEUF. `comprehension-parfaite` (NI 5, sur soi) fait l'inverse |
| Rayon de haine | l.115 | 5 | FM m | ZdE BFM m | Instantané | NEUF. Projectile +4, Calme ou Sonné. Proche : `crepitements-vengeurs` (NI 6, 30 m, zone 3 m, 7 Dégâts, Calme ou « Étourdi ») |

La recherche d'équivalents s'est faite par domaine Waaagh et par motifs dans les descriptions ; son exhaustivité est SUPPOSÉE. Les domaines `waaagh-mineure` et `waaagh-majeure` (`domains.json:1394`, `:1414`) viennent de guide-frenchy. Aucun domaine « Petite Waaagh » dans la liste des libellés.

### 5. Trait, état, qualités

| type | nom | réf | folio | statut |
|---|---|---|---|---|
| trait | Portail vivant | 103 l.135 | 191 | NEUF |
| état | Paniqué (+10 Perception, −10 ailleurs, non cumulable) | 084 l.68 | 150-151 | NEUF. Absent de `etats.json` ; seul homonyme : `mutations/panique-extreme` |
| rune | Bris de crânes de Smednir | 084 après l.378 | 160 | NEUF |
| rune | Tuegobelin | idem | 160 | NEUF |
| rune | Feu (inactive avant régénération) | idem | 160 | NEUF |
| rune | Courage (idem) | idem | 160 | NEUF |
| rune | Brise-Sort (idem) | idem | 160 | NEUF |
| propriété | Nimbe rayonnant | idem | 160 | NEUF |

### 6. Objets, armes, véhicule

| nom | réf | folio | statut | id / valeurs |
|---|---|---|---|---|
| Ghal-Maraz | 085 l.19 (texte : fin de 084) | 160 | NEUF | Enc 3, Moyenne, BF+7, Assommante, Dévastatrice, Incassable, Raffinée 3 (PDF 164 ; md tronqué) |
| Elthrai Cadaith | 084 l.29 | 150 | NEUF | Base, Longue, Enc 1, BF+4, Empaleuse, Précise, Rapide, magique |
| Feu pur | 093 l.19 | 174 | NEUF | Base, Moyenne, Enc 1, BF+4 (BF+5 contre le Chaos), Raffiné 3, Solide 3 |
| Canon (petit) du Carroburg | 066 l.86 | 114 | DIVERGENT | `siege-engines/canon-petit` (AA 122). EER : 100, +10, Dangereuse, Dévastatrice, Explosion 2, Recharge 4. Données : 50, +10, Dangereuse, Recharge 4, Équipe 2, Siège |
| Pierrier | 066 l.86 | 114 | DIVERGENT | `siege-engines/pierrier` : 30, +14 identiques ; les données n'ont pas Explosion 2 (porté par la munition : SUPPOSÉ) |
| Boulet et chaîne | 079 l.283 | 143 | DIVERGENT | `trappings/boulet` (ZI 28) : +10 fixe, Enroulement, Percutante, Dangereuse. EER : Gobelin fanatique, Longue, BF+6, Enroulement, Assommante, Dévastatrice, Percutante ; règle d'effondrement 20 % (079 l.302) |
| Le Carroburg (patrouille rapide) | 066 l.73 | 113 | NEUF | Enc 180, contenance 120, M10, E60, B140, L35. Proche : `vehicles/bateau-de-patrouille` (E60, B120, L25) |
| Perche à morveux | 079 l.241 | 142 | NEUF | bâton de combat + Immobilisante |
| Pendentif prédateur-proie | 068 l.23 | 116 | NEUF | +20 sur 3 Tests |
| Plume du héraut | 084 l.159 | 153 | NEUF | usage unique, `tempete-de-feu-de-tzeentch` |
| Œil flétri | 084 l.161 | 153 | NEUF | `eclair-du-changement` |
| Griffe | 084 l.163 | 153 | NEUF | `feu-spirituel` |
| Langue (malédiction) | 084 l.165 | 153 | NEUF | Int m, ZdE 9 m, horreurs roses remplacées par bleues |
| Relique sacrée | 083 l.23 | 149 | NEUF | restaure Chance et Détermination |
| Potion du Don de Shallya | 083 l.29 | 149 | NEUF | 1d10 Blessures, 4 doses |

### 7. Règles / sous-systèmes et tables

| type | nom | réf | folio | statut |
|---|---|---|---|---|
| règle | Combat fluvial simplifié (adaptation du dirigeable) | 066 l.9-15 | 112 | NEUF (renvoie à MSR-Compagnon p.28-29) |
| règle | Magie gobeline, Petite Waaagh ! | 079 l.59 | 140 | NEUF |
| règle | Lieux « Empreint » d'un Vent, +1 DR (9 cavernes) | 084 l.7 et suivantes | 149-159 | NEUF comme effet de lieu. Les talents « Empreint de… » existent dans `talents.json` |
| sous-système | Bataille de la Wolfshügel (attrition tous les 5 Rounds) | 091 l.94-116 | 172-173 | NEUF |
| règle | Portails selon la puissance | 103 l.11-31 | 188 | NEUF |
| règle | Ghal-Maraz déchargé puis régénéré | 088 l.19 ; 093 (« La régénération ») | 162 et 176 | NEUF |
| table | Les morts se relèvent (Ramer) | 084 l.225 | 154 | NEUF |
| table | S'échapper de Streissen (d100) | 089 l.63 | 167 | NEUF |
| table | Incarnations de Sheerargetru (modificateurs) | 103 l.45 | 190 | NEUF |
| table | Score de puissance | 103 l.86 | 191 | NEUF |
| table | Rencontres Jabo'fou par point de carte | 079 l.328-336 | 145 | NEUF |

**Équivalents dans `src/` (bataille, démons, Ghal-Maraz)**
- Bataille de masse : `src/engine/massBattle.ts` (`resolveClash` l.124, `resolveHoldRound` l.208, `battleHazard` l.253), `src/data/mass-battle.json` (AdE II), `docs/index-moteur.md:51`, `docs/primitives.md:59` et `:108`. La mécanique est la Puissance d'armée, pas une attrition par effectifs (jugement tiré des exports et de la donnée, SUPPOSÉ au-delà).
- Ghal-Maraz et Sheerargetru : aucune occurrence dans `src/` (`grep -rniE` sur json, ts et md).
- Démons proches en données : `seigneur-du-changement-de-tzeentch` et `seigneur-du-changement-exalte-de-tzeentch` (guide-frenchy 328 et 332), `heraut-de-tzeentch` (323). Ce ne sont pas ces profils.

### 8. Cités seulement, ou déjà présents (hors comptes)

- **Renvois de profil :**
  - Veille nocturne : profil des membres de la Main Pourpre (073).
  - Sergent Oldheim : « page 19 » (090 l.49). Zuntermein : page 22 (098 l.47).
  - Émeutiers : profil des ruraux (097 l.31). Fantômes : WFJDR p.328. Snotlings : p.326.
  - Renate et Sigrid : Mort sur le Reik p.21 et p.83. Golthog et Erina : PDT-Compagnon p.31 et p.120 (`pregens/golthog`, `erina-eberhauer`, `sigrid-sommerfeld`).
- **Renvois de règle :** chute p.166, suffocation p.181, magie p.236, Venin p.343, bonnets de fou p.306 (`bonnet-de-fou`), mutations MSR-Compagnon p.97, allégeance du groupe (chapitre antérieur).
- **Sorts présents dans `spells.json` :**
  - LDB : Alerte, Choc, Drain, Éblouissant, Feux follets, Pas léger, Putréfaction, Serrure ouverte, Sommeil, Tendre l'oreille, Destrier d'Ombre, Illusion, Jumeau maléfique, Linceul d'invisibilité, Perte de mémoire, Explosion, Sang corrosif, Téléportation, Trahison de Tzeentch.
  - Miracles de Rhya et de Sigmar cités.
  - EDOC : Décharge et Explosion de Corruption, Feu bleu, Feu rose, Parole, Tempête de feu, Éclair du changement, Feu spirituel.
- **Maladie :** `fievre-cerebrale-pourpre` (forme atténuée). **Poisons et drogues :** `lotus-noir`, `delice-de-ranald`, `belladone`.
- **Mutations :** `terrible-inquietude`, `colere-impie`.
- **Traits et talents des profils :** tous les noms testés existent. La liste testée a été saisie à la main. Compétences et carrières non vérifiées une à une (SUPPOSÉ présentes).
- **Aucune carrière, compétence, talent, race, activité, maladie ou mutation nouvelle** relevée dans 060-109 (SUPPOSÉ pour l'exhaustivité).

### 9. Défauts d'extraction

| réf | défaut |
|---|---|
| 085 l.19-24 | Table Ghal-Maraz tronquée : « Incassable, Raffinée 3 » manquent |
| 084 vers l.180 (avant « Domaine des Cieux ») | Titre « Lieu 4 – La tempête » et début « Empreint d'Azyr » absents |
| 084 l.377-378 | Perdus : « La libération du traître » et le début de la phrase (Test d'Intuition Intermédiaire) |
| 084 l.31-38 | Table Elthrai éclatée |
| 084 l.227-228 | Table « Les morts se relèvent » : ligne Succès Stupéfiant soudée à l'en-tête |
| 079 l.135-137 | Gob'lune : talents et possessions entremêlés (« Seconde vue noueux, robes ») |
| 079 l.285-294 | Boulet et chaîne : table éclatée, groupe réduit à « fanatique » (PDF : « Gobelin fanatique ») |
| 103 l.45-76 | Table Incarnations décalée : valeurs sur les mauvaises lignes. Faire foi : PDF 194 |
| 103 l.96-99 | Colonnes Sheerargetru / Neuf Yeux collées |
| 103 l.141-143 | Titre de Gideon scindé |
| 066 l.73-80 | Table du véhicule éclatée |
| 066 l.63 | « Compétences » de Bauermann promu en titre |
| 093 l.53 | Profil des mutants en titre `##`, « Mutation » (fin des Traits) collé au profil |
| 091 l.39-48 | Liste des Bénédictions au-dessus de son titre ; table fantôme issue de la carte |

**Valeurs de référence de la table Incarnations (PDF 194)**
- Trois conditions de base : Marteau récupéré ; un Œil, Wasmeier ou Zuntermein vivant ; un hôte vivant.
- Hôte principal le Prince +3 ; incantation +1 ; Yorri tué +1 ; neuvième jour +2.
- Neuf Yeux vivants : 3 donne +1, 6 donne +3, 9 donne +5.
- Bögenhafen +5 ; Etelka ou Ernst +3 ; complot de Wasmeier +3 ; Morrslieb +5.
- Vrai nom −3 ; même pièce que le Marteau −4 ; Empereur guéri −2.

### 10. Comptes (95 entités)

| type | total | NEUF | DIVERGENT | PRÉSENT |
|---|---|---|---|---|
| PNJ et créatures nommés | 31 | 31 | 0 | 0 |
| profils génériques | 19 | 7 | 9 | 3 |
| variantes de profil | 6 | 6 | 0 | 0 |
| sorts | 5 | 5 | 0 | 0 |
| trait | 1 | 1 | 0 | 0 |
| état | 1 | 1 | 0 | 0 |
| runes et propriétés | 6 | 6 | 0 | 0 |
| objets, armes, véhicule | 15 | 12 | 3 | 0 |
| règles et sous-systèmes | 6 | 6 | 0 | 0 |
| tables | 5 | 5 | 0 | 0 |
| **total** | **95** | **80** | **12** | **3** |

Non couvert : textes des traits existants non comparés (Feu de Tzeentch, Dédoublement) ; poison de commentaire dans le code non recherché.

## Compagnon, fichiers 005 à 069

## Inventaire EERC, chapitres 1 à 6 (fichiers 005 à 069), ticket #7384

Lecture seule, rien n'a été écrit dans le dépôt. Les fichiers 005 à 069 sont lus en entier ; 070 et suivants ne le sont pas. Le sommaire (003) n'a été lu que pour les folios.

**Folios :** les fichiers ne portent que `Pages PDF n`. Le folio vient du sommaire (003) quand l'entrée y figure ; sinon il est calculé (PDF − 3, noté `c`). Les deux concordent aux endroits comparés.

**Statuts :** « id » désigne une entrée de `src/data/`. « NEUF » veut dire qu'aucun libellé n'a été trouvé par recherche dans : creatures, creatureTemplates, spells, trappings, traits, qualities, talents, skills, careers, careerLevels, activities, groups, mutations, etats, maladies, symptoms, miscast, tables, pregens, factions, materials, regles, reglesOptionnelles, breath-types, maneuvers, gods, domains. La recherche porte sur le libellé, pas sur un synonyme.

### Créatures et PNJ à profil

| type | nom imprimé | réf | folio | statut | id / motif |
|---|---|---|---|---|---|
| PNJ | Père Gregor Braun | 011 l.13-21 | 10 | NEUF | |
| PNJ | Prêtresse Silvie Unterfaust | 012 l.9 | 10 | NEUF | |
| PNJ | Fernand Wagner l'Enfant-loup | 013 l.9-15 | 11 | NEUF | |
| PNJ | Prêtre Manfred Ulricson | 014 l.9-15 | 11 | NEUF | |
| PNJ | Frère Martin et frère Rolf (un profil pour deux) | 015 l.9-15 | 12 | NEUF | |
| PNJ | Marsie Wagnershoff | 024 l.9-11 | 20 | NEUF | |
| créature | Incendiaire(s) de Tzeentch | 024 l.35-43 | 21 c | PRÉSENT DIVERGENT | `incendiaire-de-tzeentch` (guide-frenchy p317). Caractéristiques identiques. Souffle : EERC (Maleflamme), donnée `feu`. Vision : EERC Vision nocturne, donnée `infravision`. La donnée ajoute `immunite-psychologique` et des compétences. EERC a « Fontaine de flammes ». |
| créature | Agitateur (Bronze 2) | 025 l.9-25 | 22 | NEUF | La carrière `agitateur` existe, pas de profil de créature de ce nom. Calme 70* conditionnel. |
| créature | Altdorfer meurtrier | 026 l.11-15 | 22 | NEUF | |
| créature | Diligence animée | 028 l.9-11 | 24 | NEUF | Perches (massue, allonge Longue, BF+6) et Piétinement : l.5-7. |
| créature | Grand meuble animé | 029 l.11-21 | 24 | NEUF | |
| créature | Meuble animé moyen | 029 l.23-31 | 24 c | NEUF | |
| créature | Petit meuble animé | 029 l.33-43 | 24 c | NEUF | |
| créature | Carcasse de vache | 030 l.7-15 | 25 | NEUF | Avec traits « Facultatif ». |
| créature | Carcasse de mouton | 030 l.17-27 | 25 c | NEUF | idem |
| créature | Carcasse de porc | 030 l.29-43 | 25 c | NEUF | idem, plus localisations qui ratent d'office (l.33). |
| créature | Le Tintamarre vert | 034 l.9-17 | 32 | NEUF | |
| PNJ | Olgog Crocos | 035 l.9-13 | 32 | NEUF | |
| créature | Les Plongeurs de la Mort | 035 l.21-25 | 32 c | PRÉSENT DIVERGENT | `plongeur-de-la-mort` (guide-frenchy p439). Ordre CC/CT/F/E/I/Ag/Dex/Int/FM/Soc/B : EERC M4 30/35/35/43/46/42/31/32/25/18, B13 ; donnée M4 40/35/40/30/30/45/30/30/20/20, B12. EERC Arme (Couteau) +4, donnée Arme +8 (lance). Compétences et talents différents aussi. |
| PNJ | Sal'gueule | 036 l.11-15 | 33 | NEUF | |
| PNJ | Colonel Reikhardt Sievers | 046 l.13-17 | 39 | NEUF | |
| PNJ | Porte-étendard Borys Zielin | 047 l.9-17 | 40 | NEUF | |
| PNJ | Père Eduard von Tunz | 048 l.11-19 | 40 | NEUF | |
| PNJ | Sergent éclaireur Alicja Bohun | 049 l.9-15 | 41 | NEUF | |
| PNJ | Bengt Livmatz | 050 l.9-13 | 41 | NEUF | |
| PNJ | Renia Grünewald | 051 l.9-17 | 41 | NEUF | |
| PNJ | Sebastian, Esmer, Jozef (un profil) | 052 l.11-15 | 42 | NEUF | Charme réservé à Sebastian. |
| créature | Soldat (Ostlander impérial) | 053 l.11-17 | 42 | NEUF | `creatureTemplates:soldat` (CRB) et `soldat-tt` sont des homonymes d'autres livres, non comparés. |
| créature | Soldat de l'avant-garde | 054 l.9-11 | 42 | NEUF | |
| PNJ | Wolfgang Holswig-Abenauer, le Champion des Ombres | 068 l.19-33 | 52-54 c | NEUF | |

### Variantes de profil

| type | nom | réf | folio | statut | id / motif |
|---|---|---|---|---|---|
| variante | Skarr, le Loup Blanc de l'Illustre pierre | 019 l.13-15 | 14 | NEUF | Parent possible `loup-blanc` (middenheim p117). Skarr : CC65, B30, Griffes +8, Peau 2, Morsure +7. Loup Blanc : CC45, B30, Arme +7, Peau 1, Morsure +6. |
| variante (gabarit) | Signes des temps (enseignes et statues animées) | 027 l.17-19 | 23 c | NEUF | Int, FM, Soc à 0 ; traits ajoutés ; Armure 3 (métal) ou 4 (pierre). |
| variante | Scribes bleus P'tarix et Xirat'p | 022 l.3-9 | 18 | CITÉ SEULEMENT | Pas de profil : deux horreurs bleues avec Vol (60) et les deux traits. Renvoi à Les Vents de Magie. `horreur-bleue` (EDOC) existe. |

### Traits et mutation

| type | nom | réf | folio | statut | id / motif |
|---|---|---|---|---|---|
| trait | Incantateur hasardeux | 022 l.11-17 | 18 c | PRÉSENT | `incantateur-hasardeux` (VDM p214). Les bornes du tableau concordent. |
| trait | Siphonnage de Sort | 022 l.19-23 | 18-19 c | PRÉSENT | `siphonnage-de-sort` (VDM p214). La donnée mentionne aussi l'objet magique. |
| trait | Souffle (Indice) (Maleflamme) | 024 l.27-33 | 21 c | NEUF | Aucune maleflamme dans `breath-types.json`. |
| trait | Fontaine de flammes | 024 l.43 | 21 c | NEUF | Règle propre au profil (8+ sur 1d10). |
| mutation | Déclencheur de Frénésie | 024 l.13-17 | 20 c | NEUF | `malefrenesie` (EDOC) est une autre mutation. |

### Objets, maladies et poisons

| type | nom | réf | folio | statut | id / motif |
|---|---|---|---|---|---|
| objet (relique) | Crâne d'Englebrecht le Sage | 008 l.43-45 | 6-9 c | NEUF | |
| objet (relique) | Tête de la hache de Margritte | 008 l.47-49 | 6-9 c | NEUF | +1 Dégâts aux haches. |
| objet (relique) | Fragment de l'Illustre pierre | 008 l.51-53 | 6-9 c | NEUF | |
| objet (arme) | Bombe d'acide | 036 l.17 | 33 c | NEUF | Enc 0, Portée BF, Dégâts spéciaux (1d10, BE et Armure), Dangereuse, Explosion 2, Perforante. |
| objet | Amulette de jade | 068 l.25 | 52-54 c | NEUF | Accorde Régénération. |
| objet (arme) | Lame de Corruption | 068 l.25 | 52-54 c | PRÉSENT | `lame-de-corruption` (LRCC p33, BF+4). L'effet de Corruption de sa description n'a pas été comparé (SUPPOSÉ identique). |
| objet (armure) | Armure du Chaos | 068 l.25 | 52-54 c | CITÉ SEULEMENT | Aucune entrée à ce libellé ; le profil donne seulement Armure 4. |
| objet (arme) | Nourrit-les-Corbeaux, croc runique du Nordland | 061 l.11 | 47 c | CITÉ SEULEMENT | Aucun profil d'arme. |
| objet (arme) | Cracheur de plomb (canon orgue) | 054 l.67 | 44 c | CITÉ SEULEMENT | Aucun profil. |
| poison/drogue | Amanite mauve | 031 l.41, 033 l.13-15 | 30-31 c | NEUF | Test comme pour la mystracine (`mystracine` existe), puis tableau des visions. |
| poison | Lame empoisonnée de Sal'gueule | 036 l.15 | 33 c | CITÉ SEULEMENT | « fonctionne comme le lotus noir » : `lotus-noir`. 040 l.7 la dit « empoisonnée à l'acide ». |
| maladie | Tétanie dégénérescente | 054 l.57 | 44 c | CITÉ SEULEMENT | Aucun renvoi imprimé. Absente de `maladies.json`. `rg --no-ignore` sur `Source/` ne la trouve que dans 054. |

### Règles et tables

| type | nom | réf | folio | statut | id / motif |
|---|---|---|---|---|---|
| règle | L'aura sacrée (reliques : Talents conférés) | 008 l.29-31 | 6-9 c | NEUF | |
| règle | Le pouvoir de la prière (+1 à 3 DR ; colère des dieux −10 à −30) | 008 l.33-35 | 6-9 c | NEUF | |
| règle | Signes de faveur (Bénédiction en plus du Miracle) | 008 l.37-39 | 6-9 c | NEUF | |
| règle | Magie sauvage : remplace les Incantations Imparfaites à Altdorf et dans les neuf lieux | 021 l.59 | 18 c | NEUF | |
| règle | « Musique » du Tintamarre (État Assourdi à 10 m) | 034 l.17 | 32 | NEUF | |
| règle (tactique) | Attaque plongeante | 038 l.5-7 | 34 | NEUF | +12 Dégâts. |
| règle (tactique) | Frappe aviaire | 037 l.5 | 34 | CITÉ SEULEMENT | Sort `vol-du-destin` (WFJDR p246), ZdE 3 m, 1 Round. |
| table | Domaine lancé par l'Incantateur hasardeux (d100) | 022 l.17 | 18 c | PRÉSENT | `vdm-incantateur-hasardeux-domaine` |
| table | Siphonnage de Sort (1d10) | 022 l.23 | 19 c | PRÉSENT | `vdm-siphonnage-de-sort`. Mêmes bornes et Explosion 5 / Dégâts 6 ; libellés différents (Pas d'effet / Aucun effet, Sort imité / Sort en miroir, Débordement de puissance / Fuite d'énergie). |
| table | Magie sauvage (d100) | 022 l.25-39 | 19 c | NEUF | |
| table | Le voleur de corps (d100, démon) | 023 l.7-13 | 20 | NEUF | La l.13 ajoute un Test étendu d'Agilité (5 DR) et des États Empêtré. |
| table | Effets météorologiques chaotiques (sans dé) | 030 l.45-61 | 25-26 c | NEUF | |
| table | Visions de l'amanite mauve (d100) | 033 l.17-28 | 31 c | NEUF | |

### Références des profils (hors comptes)

Toutes ont une entrée dans la donnée, rien à créer :
- **Sorts de Wolfgang** (068 l.29-33) :
  - mineurs `alerte`, `bruits`, `drain`, `flechette`, `serrure-ouverte`, `tendre-l-oreille` ;
  - Arcanes `carreau`, `enchevetrement` (et `enchevetrement-2`, à départager), `envol`, `explosion`, `perturbant`, `protection`, `sang-corrosif`, `teleportation` ;
  - `manifestation-de-demon-mineur`, `octogramme`, `illusion` ;
  - les 14 sorts de Tzeentch, de `aura-doree-de-tzeentch` à `transformation-de-tzeentch`.
- **Mutations de Wolfgang** : `bec`, `cri-assourdissant`, `exophtalmie`, `plumes-eparses`, `queue`, `visage-difforme`.
- **Talents des profils et de 008/017** : les libellés cherchés existent tous.
- **Traits des profils** : les libellés cherchés existent tous.
- **Niveaux de carrière imprimés** : statuts concordants avec `careerLevels` pour `pretre-2`/`-3`, `nonne-2`, `soldat-3`/`-4`, `eclaireur-2`, `artisan-2`, `emissaire-2`.
- **Compétences et spécialisations** : non vérifiées une à une (SUPPOSÉ présentes, dont Escrime, *Dhar*, Langue sombre, Magick).

**Renvois à d'autres profils, non comptés :**
- Fanatiques : L'Empire en Ruine p.18 (017 l.9).
- Glouss'crach', Gob'lune, Bouillid'hom : L'Empire en Ruine (033 l.32).
- Squig colossal : p.63 de ce livre (031 l.13, 036 l.21-25). Il est dans 079, pour le lecteur suivant.
- Incantations Imparfaites et colère des dieux : WFJDR p.218-219.

**Hors types demandés :** les Ostlanders impériaux, régiment (042-045), n'ont aucune entrée dans `factions.json` ni `groups.json` à la recherche « ostland ».

**Exclus :** les possessions sans valeurs (cor de guerre, bannière, surcot, amulettes, « soce spésial »), les PNJ sans profil (notamment tout le chapitre 5) et les Tests de scène.

### Défauts d'extraction

- **Profils entassés** (en-tête, valeurs et texte sur une ligne) : 011:15, 012:9 (titre et carrière compris), 013:11, 015:13, 019:15, 024:11, 025:13, 028:11, 029:31, 030:15, 035:11, 035:23, 046:17, 048:15, 050:11, 052:15, 053:13, 054:11.
- **Carrière et traits collés aux valeurs** : 036:15.
- **Tables écrasées sur une ligne** : 022:17, 022:23, 023:9, 036:17.
- **Compétences coupées sur deux lignes** : 025:15-17.
- **Texte de règle soudé** : 024:43 (Fontaine de flammes après les Traits), 034:17 (après Possessions).
- **Titres cassés** : 005:11-13, 031:23-25 (encart « Incunab le » / « Réf lexions » inséré au milieu du récit), 057:3 (titre soudé au nom de Gausser), 069:3-5.
- **Titres qui sont du corps de texte** : 066:5 (phrase coupée avec 066:7), 067:13.
- **Titres vides** : 061:19-21.
- **Plan non exploitable** : 008:87-98.
- **Coquilles** : 021:59 (« en page 19 en page 18 »), 042:13 (« nave*t »), 046:11 (phrase incohérente), 067:39 (« ded'une »).
- **Valeur suspecte (SUPPOSÉ)** : 024:11, Sociabilité de Marsie = 3. Aucun PDF trouvé sous `Source/` pour trancher.
- **Colonnes des profils** : je n'ai repéré aucune valeur manquante ni colonne glissée.

### Comptes (63 entités)

| type | total | NEUF | PRÉSENT | DIVERGENT | CITÉ |
|---|---|---|---|---|---|
| créature/PNJ | 30 | 28 | 0 | 2 | 0 |
| variante de profil | 3 | 2 | 0 | 0 | 1 |
| trait | 4 | 2 | 2 | 0 | 0 |
| mutation | 1 | 1 | 0 | 0 | 0 |
| objet | 9 | 5 | 1 | 0 | 3 |
| maladie/poison | 3 | 1 | 0 | 0 | 2 |
| règle | 7 | 6 | 0 | 0 | 1 |
| table | 6 | 4 | 2 | 0 | 0 |
| **Total** | **63** | **49** | **5** | **2** | **7** |

Aucun sort, talent, compétence, carrière, qualité, état, activité ni race nouveau dans ces fichiers.

À signaler pour information : `src/data/books.json` est modifié et non commité dans le worktree (passage des deux livres en VF). Je ne l'ai pas touché.

## Compagnon, fichiers 070 à 129

### Inventaire EERC 070-129 (#7384), lecture seule

**Base.** Fichiers sous `Source/Warhammer v4 - 5.0 L'Empire en Ruine Compagnon/`. Données sous `src/data/`.
- **Lus en entier :** 070 à 126, 128, 129.
- **Lu en diagonale :** 127 (index).
- **Folios :** tous calculés (page PDF − 3), aucune ancre rencontrée. L'index confirme le décalage (Changelin 56, Sadikur 68, Erwin 73, Gerta 78, Ruprecht 79, Spectres invoqués 118). Sur les fichiers de plusieurs pages, c'est la plage.
- **Statut :** PRÉSENT signifie trouvé par libellé. Seules les entrées divergentes, le gor, l'ungor, le chien, la potion, la bombe et le zombie ont été relues dans leurs valeurs. L'équivalence des autres est SUPPOSÉE.
- **Absences :** « NEUF » veut dire aucun libellé trouvé dans `creatures`, `spells`, `traits`, `talents`, `trappings`, `maladies`, `etats`, `mutations`.

#### A. Créatures et PNJ à profil
| type | nom | réf | folio | statut | id / motif |
|---|---|---|---|---|---|
| créature | Changelin de Tzeentch | 072 l.11-17 | 56 | NEUF | |
| créature | Mourngul | 077 l.9-17 | 61 | NEUF | |
| créature | Ettin maudit | 078 l.17-31 | 62 | NEUF | facultatifs l.31 |
| créature | Squig colossal | 079 l.11-19 | 63 | NEUF | distinct de `squig-geant` et `squig-monstrueux` |
| créature | Colosse nécrofex | 080 l.15-27 | 64 | PRÉSENT DIVERGENT | `colosse-necrofex` (HCVM p.561), détail sous la table |
| PNJ | Gregor Smiesdorf, déserteur | 081 l.17 | 65-68 | NEUF | |
| PNJ | Sadikur le Vagabond | 083 l.11-13 | 68 | NEUF | |
| PNJ | Mentag l'Invaincu | 087 l.27-37 | 70-72 | NEUF | |
| PNJ | Toddy Traînesavate | 088 l.11-19 | 72 | NEUF | |
| PNJ | Erwin von Oberholtzer | 089 l.9 | 73 | NEUF | |
| PNJ | Gerta Faernmaus | 093 l.13 | 78 | NEUF | |
| PNJ | Ruprecht Etzburger | 094 l.7 | 79 | NEUF | |
| PNJ | Gardes (de Kenselheim) | 095 l.7-9 | 79 | NEUF | |
| PNJ | Sergent de la garde | 095 l.11-17 | 79 | NEUF | |
| PNJ | Crakatz (minotaure) | 099 l.13-17 | 84-85 | NEUF | face à `minotaure` : CC 55/45, F 54/44, E 55/45, B 36/30 |
| PNJ | Zurn la Couronne Sanglante | 099 l.21-27 | 84-85 | NEUF | guerrier du Chaos nommé |
| créature | Crânes volants | 123 l.7-9 | 118 | NEUF | |
| créature | Spectres invoqués | 124 l.7-11 | 118 | NEUF | distinct de `spectre-de-cairn` |
| créature | Terreur abyssale | 125 l.7-13 | 118 | NEUF | |

Colosse nécrofex, EERC contre `colosse-necrofex` :
- CC 55/70, E 60/70, I 10/20, Ag 20/30.
- Int 15 et FM 30 contre aucune valeur ; B 208/224.
- Arme +13 contre 9 (mains nues).
- La donnée ajoute Armure 2, Immunité psychologique, Insensible à la douleur et Instable.

#### B. Variantes de profil
| type | nom | réf | folio | statut | id / motif |
|---|---|---|---|---|---|
| variante | Sauvage le chien | 087 l.39-47 | 70-72 | NEUF | individu ; `chien` a CC 25, CT vide |
| variante | Ulfhednar le Destructeur | 099 l.7 | 84-85 | NEUF | absent des données ; allonge variable (le livre dit le profil modifié depuis Mort sur le Reik) |
| variante | Gors de la Couronne Rouge | 099 l.29-31 | 84-85 | PRÉSENT DIVERGENT | `gor` : caractéristiques égales ; Armure 2 contre 1 |
| variante | Ungors de la Couronne Rouge | 099 l.33-41 | 84-85 | PRÉSENT DIVERGENT | `ungor` : F 35 contre 30 ; Armure 1 et Arc (+6, 50) de base |
| variante | Etelka Herzen | 099 l.43-53 | 84-85 | NEUF | absente des données |
| variante | Ernst Heidlemann | 099 l.55-71 | 84-85 | NEUF | absent des données |
| variante | Hans Gräber | 122 l.11-15 | 117 | NEUF | absent des données |
| variante | Zombies du Seigneur des tombes | 126 l.7-9 | 118 | NEUF | face à `zombie` : CC 55/15, F 40/30, E 40/30, B 16/12 |

#### C. Sorts
| type | nom | réf | folio | statut | id / motif |
|---|---|---|---|---|---|
| sort | Pas fantomatiques | 122 l.9 | 117 | PRÉSENT DIVERGENT | `forme-spectrale` (`titreVO` Spirit Walk, source `guide-frenchy`, `livreVO` EERC) : NI 6/4 ; durée BFM/7 Rounds |
| sort | Don de la Bête | 099 l.53 | 84-85 | CITÉ SEULEMENT | absent de `spells.json` ; défini dans Mort sur le Reik Compagnon (MSRC), fichier 17 l.185 |
| sort | Force viciée | 099 l.53 | 84-85 | CITÉ SEULEMENT | idem, MSRC 17 l.230 |
| sort | Transformation de la Bête | 099 l.53 | 84-85 | CITÉ SEULEMENT | idem, MSRC 17 l.268 |

**Sorts cités, PRÉSENTS (30, id = libellé en kebab)**
- 099 l.49-71 : Alerte, Bruits, Drain, Éblouissant, Lumière, Putréfaction, Serrure ouverte, Tendre l'oreille, Choc, Flamme magique, Fléchette, Purification de l'eau, Armure aethyrique, Attaques en chaîne, Aura ordinaire, Enchevêtrement, Envol, Explosion, Téléportation, Vision dans l'obscurité, Trahison de Tzeentch, Tremblement.
- Ch.12 (112, 117-119) : Murmures, Crâne hurlant, Caresse de Laniph, Feux follets, Poussée, Perturbant, Terrifiant, Bénédiction de Droiture.

#### D. Traits, talents, qualités, mutations, états, maladies
| type | nom | réf | folio | statut | id / motif |
|---|---|---|---|---|---|
| trait | Horreur sans forme / « Horreur métamorphe » | 072 l.17, l.19 | 56 | NEUF | deux noms en VF, « Formless Horror » aux deux endroits en VO ; `metamorphose` est un autre trait |
| trait | Main massue | 078 l.29 | 62 | NEUF | |
| trait | Trépas dangereux | 079 l.23 | 63 | NEUF | |
| trait | Imprégné de mort | 080 l.25 | 64 | NEUF | |
| trait | Jardin de cadavres | 080 l.27 | 64 | NEUF | |
| mutation | Esprit de Rouge (contrôle mental) | 098 l.57-67 | 83 | NEUF | don du Chaos |
| mutation | Bras élastiques | 099 l.7 | 84 | PRÉSENT | `bras-elastiques` |
| mutation | Bec | 099 l.25 | 84 | PRÉSENT | `bec` |
| état | Paniqué | 098 l.67 | 83 | CITÉ SEULEMENT | absent d'`etats.json` ; défini dans le livre principal L'Empire en Ruine (EER), `…5.0 L'Empire en Ruine/084 - Lieux.md` l.72-74 (VO « Rattled ») |
| maladie | Fièvre du rongeur | 098 l.55, 103 l.43, 107 l.33 | 83, 92, 97 | PRÉSENT | `fievre-du-rongeur` ; 107 parle d'une « forme virulente » |
| poison | Purge de Taal | 090 l.37 | 73-77 | NEUF | |
| maladie | Maladie débilitante d'Ernst | 099 l.71 | 84-85 | NEUF | règle propre au PNJ |

**Références génériques PRÉSENTES**
- **Traits (46)** : Arme, Armure, Champion, Étreinte glaciale, Furtif, Immunité, Immunité psychologique, Infravision, Magique, Morsure, Protection, Taille, Terreur, Vampirique, Haine, Régénération, Bestial, Bond, Vision nocturne, Fabriqué, Mort-vivant, Perturbant, Corruption, Démoniaque, Instable, Lanceur de Sorts, Peur, À distance, Affamé, Belliqueux, Préjugé, Dressé, Nerveux, Cornes, Rage, Coriace, Intelligent, Mutation, Rapide, Arboricole, Insensible à la douleur, Éthéré, Vol, Infecté, Nuée, Hurlement fantomatique.
- **Talents (33)** : Destinée, Dur à cuire, Lire/Écrire, Coup puissant, Savoir-vivre, Maîtrise du combat, Fuite !, Guerrier né, Infatigable, Pas de côté, Menaçant, Assaut féroce, Combat déloyal, Attirant, Diction instinctive, Harmonisation aethyrique, Magie mineure, Perception de la magie, Seconde vue, Magie du Chaos, Perspicace, Sens aiguisé, Flairer les ennuis, Insignifiant, Magie des Arcanes, Obstiné, Sans peur, Savant, Sixième sens, Studieux, Volonté de fer, Haine, Haine sacrée.
- **Qualités (3)** : Dangereuse, À Explosion, Percutante.
- **États (3)** : Exténué, Empoisonné, Inconscient.
- **Créatures sans profil ici (9, ch.12)** : squelette, zombie, charognard, goule de crypte, spectre de cairn, fantôme, banshee, gor, ungor.
- **Compétences, carrières, activités, races** : aucune entité neuve repérée. Les spécialisations (Savoir Sheerargetru, Kenselheim, Khemri, Néhékhara ; Divertissement « Discours grandiloquents ») n'ont pas été confrontées à `skills.json`.

#### E. Objets
| type | nom | réf | folio | statut | id / motif |
|---|---|---|---|---|---|
| objet | Médaille magique (+1 DR Focalisation) | 075 l.11 | 57-59 | NEUF | |
| objet | Pierre à spirale (+1 Point de Chance) | 075 l.13 | 57-59 | NEUF | |
| objet | Fiole d'ichor démoniaque | 075 l.13, l.22 | 57-59 | NEUF | |
| arme | Flèches et carreaux à plumes bleues (rituels) | 075 l.15, l.24 | 57-59 | NEUF | |
| objet | Décoction de guérison | 075 l.13, 088 l.19 | 57-59, 72 | PRÉSENT | `potion-de-guerison` (10 pa, concorde avec 6 pour 3 CO) ; le libellé « décoction » est celui du Livre de base |
| arme | Bombe sifflante | 107 l.31 | 97-98 | PRÉSENT | `bombe` : +12, Dangereuse, Explosion 5, Percutante, identiques |
| objet | Antifantôme / huile sainte de Morr | 117 l.23 | 110-112 | NEUF | |
| objet | Amulette de scarabée de Néhékhara | 119 l.41 | 114-116 | NEUF | |
| armure | Armure du Chaos (non retirable) | 099 l.7, l.27 | 84-85 | NEUF | possession sans valeurs propres |

Écartés comme décor sans mécanique : scarabée aux rubis, chaîne de magistrat, herbier, masque peint, baguette d'onyx.

#### F. Tables et sous-systèmes
| type | nom | réf | folio | statut | id / motif |
|---|---|---|---|---|---|
| table | Objet présent / Puissance (invocation) | 075 l.19-24 | 57-59 | NEUF | |
| règle | Conseil : votes, influence par Charme ou Intimidation | 100 l.53-63 ; votes 102-105 | 86-95 | NEUF | |
| règle | Calendrier d'évènements et décisions (jours 1 à 6) | 100 l.65-97, 102-106 | 86-96 | NEUF | contenu de scénario |
| règle | Main-d'œuvre et travaux en travailleurs-jours | 102 l.9-17 ; 103 l.9, l.37 | 89-93 | NEUF | |
| règle | Popularité (protestations, indemnisations, émeutes, pillages, confinement) | 108 l.3-40 | 98-99 | NEUF | |
| table | Le piège (Test étendu, 4 Rounds, Points de Victoire) | 106 l.11-30 | 96 | NEUF | |
| règle | Option numérique du siège | 109 l.3 | 99-101 | NEUF | |
| table | Points de Victoire de la Couronne Rouge | 109 l.13 | 99-101 | NEUF | |
| table | Points de Victoire de Diesdorf | 109 l.37 | 99-101 | NEUF | |
| table | Résultat du siège | 109 l.58 | 99-101 | NEUF | |
| règle | Combat de masse | 118 l.23 | 112-113 | PRÉSENT | `mass-battle` (renvoi à Archives de l'Empire II, ADE II) |
| règle | Défendez les murailles (groupes débordés) | 118 l.25 | 112-113 | NEUF | |
| table | Morts-vivants aléatoires (d100) | 119 l.13-15 | 114-116 | NEUF | |
| règle (jeu) | Impératrice écarlate | 075 l.11 | 57-59 | CITÉ SEULEMENT | absent de `tavernGames.json` ; aucune définition cherchée ni trouvée ici (simples mentions dans d'autres livres) |

Non comptés comme entités : barème de PX (091, 120), paliers de rumeurs en DR (087, 090), étagères renversées (118 l.7), émeute de Kenselheim (090 l.47), option narrative (108 l.47).

#### G. Chapitre 11 : équivalents existants
Consultés : `docs/index-moteur.md` l.51-52, `docs/systemes.md` l.27 et l.47, grep dans `vocabulaire-mecanique.md` et `primitives.md`. Les chemins sont relatifs à ``.

| sous-système | équivalent |
|---|---|
| Bataille de masse | Oui, modèle ADE II (Puissance, pas somme de points) : `src/engine/massBattle.ts:124` `resolveClash`, `:253` `battleHazard` ; `src/noyau/massBattleFlow.ts:292` `amorcerLaBataille`, `:441` `battlePrepEntries` ; effet de scène `startMassBattle` |
| Portes, murs, armes de siège | `src/data/mass-battle.json:444` (porte de ville), `:468` (mur en pierre), `:511` (armes de siège) ; `src/engine/structures.ts:118` `siegeMultiplier`. Attention : « siège » dans `src/noyau` désigne surtout la place d'un joueur |
| Tenir une position (proche des murailles) | `src/engine/massBattle.ts:164` `BattleHold`, `:208` `resolveHoldRound` |
| Test étendu (piège, Ghal-Maraz) | `src/engine/tests.ts:765` `extendedTestStep` ; `src/noyau/pendings.ts:1401` `PendingExtendedTest` |
| Score par points de victoire (option numérique) | Aucun trouvé. La liste des effets de `src/data/schemas/defs-scenes/effets.ts` a `setFlag` (`:144`) et aucun compteur numérique repéré. Les Conditions n'ont pas été examinées : absence SUPPOSÉE |
| Popularité | Aucun libellé « popularité » dans les trois docs. Analogues partiels : activité `semer-dissension-emeute` (`activities.json:3971`), table `emeutes` (`tables.json:4406`), moral d'équipage à facteurs (`src/engine/crewMorale.ts:115-152`, `crew-morale.json`) |
| Votes d'un conseil | Aucun : le grep `vote\|conseil` sur moteur et noyau ne rend que le conseil de bord (paie, `crewMorale.ts`). Modélisation par dialogues possible : SUPPOSÉ |
| Main-d'œuvre en travailleurs-jours | Aucun repéré (SUPPOSÉ, pas de grep dédié) |

#### H. Défauts d'extraction ou de texte
**Données menacées**
- `109 l.15-35` : colonne Notes décalée d'une ligne dans le tableau Couronne Rouge (la note d'Ulfhednar tombe sur « L'armée du Chaos attaque ») ; la valeur 3 des Chevaliers Griffons est soudée au libellé.
- `109 l.39-56` : valeur 1 du théâtre Sinkel collée dans la colonne Notes.
- `109 l.58-70` : paliers de « Résultat du siège » désalignés. La VO (`Source/Empire In Ruins Companion/13 - CHAPTER 11 The Siege of Diesdorf.md` l.732-733) donne : 40+ = brèche, repoussée si une seule porte non scellée, sinon rasée, et Collège qui survit ; 50+ = Diesdorf rasée ; 60 = submergés.
- `075 l.23` : la valeur +1 de la spirale est restée dans la cellule du nom.
- `123 l.9` : « Taille » manque devant « (Très petite) ».
- `072 l.17` : « Peur 2* » sans note de bas de profil. La VO porte aussi l'astérisque.
- `072 l.15` : la VF donne Soc 65 et B 16, la VO Soc 20 et B 22. La VF se recalcule juste. La VO dit aussi « Dark Vision » là où la VF dit « Infravision ».

**Mise en page**
- Profil entassé en une ligne : `081:17`, `083:13`, `088:13`, `093:13`, `095:9`, `099:7`, `099:13`, `099:25`, `099:31`, `099:45`, `099:57`, `122:13`, `123:9`.
- `099:71` : « Maladie débilitante » soudée à la fin des sorts.
- `103:63-67` : titre et lettrine éclatés ; `103:75-79` : corps de texte balisé en titres.
- `110:37-39` et `120:7-11` : titres de partie coupés ; `120`, fin de la 4e partie : phrase désordonnée.
- `115` : puces de rumeurs entrelacées avec le texte « Gérer les rumeurs ».
- `098` et `128` : légende du plan en tables parasites ; `128` : document 3 dupliqué et tronqué.

Les profils B contrôlés par recalcul ne montrent pas de glissement de colonne. Contrôle fait de tête, sur la plupart des profils, pas sur tous.

#### Comptes
| type | NEUF | DIVERGENT | PRÉSENT | CITÉ | total |
|---|--:|--:|--:|--:|--:|
| créature/PNJ | 18 | 1 | 9 | 0 | 28 |
| variante de profil | 6 | 2 | 0 | 0 | 8 |
| sort | 0 | 1 | 30 | 3 | 34 |
| trait | 5 | 0 | 46 | 0 | 51 |
| talent | 0 | 0 | 33 | 0 | 33 |
| qualité | 0 | 0 | 3 | 0 | 3 |
| mutation | 1 | 0 | 2 | 0 | 3 |
| état | 0 | 0 | 3 | 1 | 4 |
| maladie/poison | 2 | 0 | 1 | 0 | 3 |
| objet/arme/armure | 7 | 0 | 2 | 0 | 9 |
| table | 6 | 0 | 0 | 0 | 6 |
| règle/sous-système | 6 | 0 | 1 | 1 | 8 |
| **total** | **51** | **4** | **130** | **5** | **190** |

**Non couvert.** Fichiers 001-069 (autre lecteur). Aucune comparaison des profils avec la VO hors Changelin. Valeurs des entrées « références génériques » non relues. `docs/primitives.md` non lu au-delà d'un grep.
