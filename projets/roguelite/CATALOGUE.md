# Catalogue du roguelite

> Ce fichier est généré par `npx tsx projets/roguelite/catalogue.ts`. Modifiez les tables du jeu puis relancez cette commande.

## Lustrie

### Carrières et rôles au relais

Le groupe de départ comprend une recrue par poste. Au relais, choisissez le poste à pourvoir. L’origine est tirée parmi celles qui donnent accès à ce poste, puis la carrière est tirée selon le poids indiqué dans la colonne de cette origine. Un tiret exclut la carrière du tirage.

| Poste | Carrière | Humain | Nordique | Nain | Halfling | Haut Elfe | Elfe Sylvain | Complément de départ |
|---|---|---|---|---|---|---|---|---|
| Ligne de front | Garde (garde) | 1 | – | 2 | 1 | 2 | 2 | – |
| Ligne de front | Soldat (soldat) | 4 | 8 | 3 | 3 | 3 | 5 | Bouclier (Targe) (bouclier-targe) |
| Ligne de front | Tueur (tueur) | – | – | 5 | – | – | – | – |
| Tireur | Chasseur (chasseur) | 2 | 4 | 2 | 2 | 3 | 9 | – |
| Tireur | Chasseur de primes (chasseur-de-primes) | 1 | – | 3 | 1 | 2 | 2 | Arbalète (arbalete), 12 × Carreau (carreau) |
| Soigneur | Médecin (medecin) | 1 | – | 1 | 2 | 2 | – | – |
| Soigneur | Herboriste (herboriste) | 1 | 3 | – | 3 | 2 | 6 | – |
| Soigneur | Nonne (nonne) | 1 | 1 | – | – | – | – | – |
| Éclaireur | Éclaireur (eclaireur) | 1 | 3 | 1 | 1 | 6 | 11 | – |
| Éclaireur | Voleur (voleur) | 2 | 4 | 2 | 4 | – | – | – |
| Éclaireur | Ratier (ratier) | 2 | 1 | 1 | 3 | – | – | – |

Les poids proviennent des colonnes de Lustria 82, lignes 39 à 114. La compagnie fournit les compléments de départ manquants et quatre rations par recrue.

### Sites et maîtres

La piste inconnue révèle sa découverte à la première visite. Les autres sites ont une découverte fixe. Le combat contre le maître est facultatif. Les défenses et les fouilles suivent la table de Lustria 84, lignes 44 à 51.

| Découverte | Site connu | Maître facultatif |
|---|---|---|
| Rien ne subsiste (rien-ne-subsiste) | – | – |
| Cité ensevelie (cite-ensevelie) | Pyramides des Lianes | – |
| Cité engloutie (cite-engloutie) | Bassins de Jade | Kroxigor |
| Cité profanée (cite-profanee) | Terres des Cendres | Vermine de choc |
| Cité pillée (cite-pillee) | Terrasses vides | Brigand |
| Cité abandonnée (cite-abandonnee) | Arche des Fougères | Razordon |
| Cité en ruine (cite-en-ruine) | Tours brisées | Saurus |
| Cité vivante (cite-vivante) | Sanctuaire du Soleil | Garde du temple saurus |

## Grisefosse (historique)

### Carrières

| Carrière | Relais | Niveau | Rôle | Identité | Possessions de carrière | Désignations | Voie |
|---|---|---|---|---|---|---|---|
| Soldat (soldat) | 0 | 1 | Ligne de front | Guerrier né (guerrier-ne) |  | niv. 2 : Corps à corps (Armes d'hast) (corps-a-corps:armes-d-hast), niv. 2 : Projectiles (Arc) (projectiles:arc) |  |
| Chasseur (chasseur) | 0 | 1 | Tireur | Dur à cuire (dur-a-cuire) |  |  |  |
| Ratier (ratier) | 0 | 1 | Éclaireur | Coup puissant (coup-puissant) |  | niv. 1 : Discrétion (Souterrains) (discretion:souterrains) |  |
| Nonne (nonne) | 0 | 1 | Soigneur | Béni (Shallya) (beni:shallya) |  | niv. 2 : Corps à corps (Base) (corps-a-corps:base) | Invocation (Shallya) |
| Pyromancien (pyromancien) | 0 | 1 | Lanceur de sorts | Magie mineure (magie-mineure) |  |  | Magie des Arcanes (Feu) |
| Hiérophante (hierophante) | 0 | 1 | Lanceur de sorts | Magie mineure (magie-mineure) |  |  | Magie des Arcanes (Lumière) |
| Tueur (tueur) | 1 | 1 | Ligne de front | Tueur (tueur) |  |  |  |
| Répurgateur (repurgateur) | 1 | 2 | Tireur | Déterminé (determine) | niv. 2 | niv. 2 : Projectiles (Poudre noire) (projectiles:poudre-noire) |  |
| Médecin (medecin) | 1 | 2 | Soigneur | Pansement de fortune (pansement-de-fortune) | niv. 2 |  |  |
| Voleur (voleur) | 1 | 2 | Éclaireur | Chat de gouttière (chat-de-gouttiere) | niv. 2 |  |  |
| Druide (druide) | 1 | 1 | Lanceur de sorts | Magie mineure (magie-mineure) |  |  | Magie des Arcanes (Vie) |
| Chamane (chamane) | 1 | 1 | Lanceur de sorts | Magie mineure (magie-mineure) |  |  | Magie des Arcanes (Bête) |
| Joueur d'épée (joueur-d-epee) | 2 | 1 | Ligne de front | Guerrier né (guerrier-ne) |  | niv. 2 : Corps à corps (Parade) (corps-a-corps:parade) |  |
| Duelliste (duelliste) | 2 | 2 | Ligne de front | Battement (battement) | niv. 2 | niv. 1 : Corps à corps (Escrime) (corps-a-corps:escrime), niv. 4 : Corps à corps (Deux-mains) (corps-a-corps:deux-mains) |  |
| Chasseur de primes (chasseur-de-primes) | 2 | 2 | Tireur | Frappe assommante (frappe-assommante) | niv. 2 |  |  |
| Ingénieur (ingenieur) | 2 | 2 | Tireur | Artilleur (artilleur) | niv. 2 |  |  |
| Prêtre guerrier (pretre-guerrier) | 2 | 2 | Ligne de front | Béni (beni) | niv. 2 | niv. 1 : Corps à corps (Base) (corps-a-corps:base), niv. 2 : Corps à corps (Deux-mains) (corps-a-corps:deux-mains), niv. 2 : Projectiles (Arbalète) (projectiles:arbalete) | Invocation, dieu tiré : sigmar, ulric, myrmidia |
| Alchimiste (alchimiste) | 2 | 1 | Lanceur de sorts | Magie mineure (magie-mineure) |  |  | Magie des Arcanes (Métal) |
| Spirite (spirite) | 2 | 1 | Lanceur de sorts | Magie mineure (magie-mineure) |  |  | Magie des Arcanes (Mort) |

### Voies et sorts

| Carrière | Voie | Sorts du plan de carrière, par niveau |
|---|---|---|
| Nonne (nonne) | Invocation (Shallya) (invocation:shallya) | niv. 2 : Amère catharsis (amere-catharsis), Baume pour un esprit blessé (baume-pour-un-esprit-blesse), Endurance de l'anachorète (endurance-de-l-anachorete), Innocence immaculée (innocence-immaculee), Larmes de Shallya (larmes-de-shallya), Martyr (martyr) |
| Pyromancien (pyromancien) | Magie des Arcanes (Feu) (magie-des-arcanes:feu) | niv. 2 : Embrasement (embrasement), Flamme fascinante (flamme-fascinante) |
| Hiérophante (hierophante) | Magie des Arcanes (Lumière) (magie-des-arcanes:lumiere) | niv. 2 : Carreau (carreau) |
| Druide (druide) | Magie des Arcanes (Vie) (magie-des-arcanes:vie) | niv. 2 : Carreau (carreau) |
| Chamane (chamane) | Magie des Arcanes (Bête) (magie-des-arcanes:bete) | niv. 2 : Carreau (carreau), Ver frétillant (ver-fretillant) |
| Prêtre guerrier (pretre-guerrier) | Invocation (Sigmar) (invocation:sigmar) | niv. 2 : Comète à Deux Queues (comete-a-deux-queues), Feu de l'âme (feu-de-l-ame), Flambeau de Vertu (flambeau-de-vertu), Marteau ardent de Sigmar (marteau-ardent-de-sigmar), N'écoutez point la Sorcière (n-ecoutez-point-la-sorciere), Vaincre les impies (vaincre-les-impies) |
| Prêtre guerrier (pretre-guerrier) | Invocation (Ulric) (invocation:ulric) | niv. 2 : Frisson du givre (frisson-du-givre), Fureur d'Ulric (fureur-d-ulric), Hurlement du loup (hurlement-du-loup), Jugement du Roi de la neige (jugement-du-roi-de-la-neige), Morsure de l'hiver (morsure-de-l-hiver), Peau de loup d'hiver (peau-de-loup-d-hiver) |
| Prêtre guerrier (pretre-guerrier) | Invocation (Myrmidia) (invocation:myrmidia) | niv. 2 : Appel à la Fureur (appel-a-la-fureur), Bouclier de Myrmidia (bouclier-de-myrmidia), Inspirant (inspirant), Lance de Myrmidia (lance-de-myrmidia), Soleil flamboyant (soleil-flamboyant), Terrifier l'Ennemi (terrifier-l-ennemi), Dévotion de la Vierge Guerrière (devotion-de-la-vierge-guerriere), Prouesses Martiales (prouesses-martiales) |
| Alchimiste (alchimiste) | Magie des Arcanes (Métal) (magie-des-arcanes:metal) | niv. 2 : Carreau (carreau) |
| Spirite (spirite) | Magie des Arcanes (Mort) (magie-des-arcanes:mort) | niv. 2 : Carreau (carreau) |

Sorts mineurs d’un lanceur de Collège : Fléchette (flechette), Choc (choc), Éblouissant (eblouissant). Prière entre deux salles : Bénédiction de Guérison (benediction-de-guerison).

### Compétences utiles

Corps à corps (corps-a-corps), Projectiles (projectiles), Esquive (esquive), Calme (calme), Résistance (resistance), Focalisation (focalisation), Prière (priere), Athlétisme (athletisme), Intimidation (intimidation), Langue (Magick) (langue:magick), Perception (perception), Piégeage (piegeage), Crochetage (crochetage), Guérison (guerison), Charme (charme), Escalade (escalade), Discrétion (discretion), Pistage (pistage), Survie en extérieur (survie-en-exterieur)

### Talents de carrière écartés de la salle d’armes

Affable (affable), Studieux (studieux), Voyageur aguerri (voyageur-aguerri), Fuite ! (fuite), Sprinter (sprinter), Pansement de fortune (pansement-de-fortune)

### Forge

| Groupe | Armes |
|---|---|
| Base (base) | Arme simple (arme-simple), Bouclier (bouclier), Pique d'armes (pique-d-armes) |
| Escrime (escrime) | Rapière (rapiere) |
| Parade (parade) | Main Gauche (main-gauche) |
| Deux-mains (deux-mains) | Épée bâtarde (epee-batarde) |
| Armes d'hast (armes-d-hast) | Hallebarde (hallebarde) |
| Fléau (fleau) | Fléau (fleau) |
| Arc (arc) | Arc (arc), Arc long (arc-long), Arc elfique (arc-elfique) |
| Arbalète (arbalete), sans Compétence | Arbalète (arbalete) |
| Fronde (fronde) | Fronde (fronde) |
| Poudre noire (poudre-noire) | Arquebuse (arquebuse), Pistolet (pistolet), Long fusil d'Hochland (long-fusil-d-hochland) |
| Ingénierie (ingenierie) | Pistolet à répétition (pistolet-a-repetition), Arquebus à répétition (arquebus-a-repetition) |
| Lancer (lancer) | Hache de lancer (hache-de-lancer) |
| Entraves (entraves) | Fouet (fouet) |

Armures : Armure légère (armure-legere), Armure moyenne (armure-moyenne), Armure lourde (armure-lourde).

### Auberge relais

Les personnes restées au hameau sont nourries et logées gratuitement.

| Palier | Chambre |
|---|---|
| 0 | pietre |
| 1 | normale |
| 2 | grande |

### Hospice

| Acte | Palier 1 | Palier 2 | Palier 3 |
|---|---|---|---|
| blessures | 6 CO | 3 CO | gratuit |
| hemorragie | 6 CO | 3 CO | gratuit |
| munition | 6 CO | 3 CO | gratuit |
| traumatisme | 20 CO | 20 CO | 10 CO |
| chirurgie | – | 60 CO | 30 CO |
| Larmes de Shallya | – | 40 CO | 20 CO |

Cataplasme de guérison (cataplasme-de-guerison), Soude commune (soude-commune), Potion de guérison (potion-de-guerison), Potion de vitalité (potion-de-vitalite), Racine des tombes (racine-des-tombes), Faxtoryll (faxtoryll)

### Départ

Vivres pour la route : Vivres, 1 jour (ration), 1 CO.

### Destinations et adversaires

| Destination | Palier | Salles | Meutes | Élites | Maître |
|---|---|---|---|---|---|
| Lisière du Reikwald (reikwald) | 0 | 4 | Gobelin (gobelin) + Gobelin (gobelin) ; Loup (loup) ; Rat géant (rat-geant) + Rat géant (rat-geant) ; Brigand (brigand) ; Snotling (snotling) + Snotling (snotling) + Gobelin (gobelin) | Orc (orc) ; Brigand (brigand) + Loup (loup) | Loup funeste (loup-funeste) |
| Tertres de Grisefosse (tertres) | 1 | 5 | Squelette (squelette) + Zombie (zombie) ; Zombie (zombie) + Zombie (zombie) + Zombie (zombie) ; Goule de crypte (goule-de-crypte) + Zombie (zombie) | Squelette (squelette) + Squelette (squelette) + Goule de crypte (goule-de-crypte) ; Chevalier Mort-Vivant (Revenant) (chevalier-mort-vivant-revenant) | Nécromancien (necromancien) + Squelette (squelette) + Squelette (squelette) |
| Clairière des hardes (hardes) | 2 | 5 | Ungor (ungor) + Ungor (ungor) ; Gor (gor) + Ungor (ungor) ; Ungor (ungor) + Ungor (ungor) + Ungor (ungor) | Gor (gor) + Gor (gor) + Ungor (ungor) ; Gor Combattant (gor-combattant) + Ungor (ungor) | Minotaure (minotaure) + Ungor (ungor) |
| Autel du Chaos (autel) | 3 | 6 | Cultiste (cultiste) + Cultiste (cultiste) ; Mutant (mutant) + Cultiste (cultiste) ; Cultiste (cultiste) + Cultiste (cultiste) + Mutant (mutant) | Guerrier du Chaos (guerrier-du-chaos) + Cultiste (cultiste) ; Mutant (mutant) + Mutant (mutant) + Cultiste (cultiste) | Guerrier du Chaos (guerrier-du-chaos) + Troll (troll) |
