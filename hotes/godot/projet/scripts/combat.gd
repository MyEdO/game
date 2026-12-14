## Le combat, hôte du noyau (`hotes/godot/pont/CONTRAT.md`), et le seul lecteur de la vue : il ouvre une partie au
## groupe (`ouvrir`, l'entrée `jouer` de `PontDuNoyau.entree`), que le joueur compose puis lance sur une campagne du jeu
## (`lancer`), charge une sauvegarde (`charger`, `PontDuNoyau.a_charger`), montre celles à charger (l'entrée
## `reprendre`) ou le panneau du salon (l'entrée `salon`, `PanneauDuSalon`), ou démarre la partie des paramètres
## `scenario` et `graine` (`PontDuNoyau.parametre`), la scène que l'éditeur a mise à l'essai (`PontDuNoyau.essai`), ou,
## sans paramètre `scenario`, le scénario que le joueur choisit au panneau des scénarios (`scenarios`), pose au plateau
## le monde de sa scène (son manifeste, `monde`, et les seuls morceaux dont l'empreinte a bougé, `morceaux`), à nouveau
## chaque fois que la partie change de scène (`vue.projection.scene`) ou que sa clé change (`plateau.cleDuMonde`), ce
## que le regard en retire (`retrait`), à nouveau chaque fois que l'empreinte du masque change (`plateau.cleDuRetrait`),
## ce que le groupe en connaît (`vision`, `VolumeDeScene.voir`), à nouveau chaque fois que sa clé change (`vue.vision`),
## la première vision d'une scène posée sans fondu depuis celle de la scène d'avant, et ses arêtes (`aretes`), à nouveau
## chaque fois que leur empreinte change (`plateau.cleDesAretes`), et applique chaque suite. La vue va au plateau, sa
## lumière (`vue.lumiere`) à la `Lumiere` du monde, sa musique (`vue.musique`) à la `Musique` ; la fenêtre prend la
## disposition que la vue nomme (`vue.disposition`, `Disposition`) ; chaque zone de l'écran (`Zone.racines`, scène
## `Ecran` sans script) reçoit les éléments de sa source qui lui reviennent (`Zone.montrer_toutes` : `vue.zones`, et ce
## que les suites ont ajouté depuis le début de la partie, `zones` : les lignes du journal, qu'une zone posée plus tard
## reçoit donc toutes) ; le journal va au plateau ; chaque jeton programmé est armé en minuteur après les parcours
## qu'il attend et repris à son échéance. Chaque geste du joueur part en intention : celle de l'élément pressé
## (`Zone.geste` ; la fiche d'un combattant, montrée ou fermée, par la méthode `fiche` ; la création d'un héros par la méthode `creation`), un clic du
## champ (`vue.champ` : le verbe du clic, sur la case et, en combat, la cible offerte que le plateau y peint ou son
## occupant à défaut ; `null`, le champ ne se clique pas), ou un clic droit, qui montre la fiche de l'occupant de la
## case, lu dans `vue.occupants`. Une recette pose
## la caméra sur un cadrage (`_cadrer`). Un refus se dit ; l'écran reste tel quel,
## saisies comprises. Avant la partie, il tire le listage des modèles et l'index du pont
## (`MontageDeComposition.indexer_les_modeles`), que chaque corps du plateau monte ; un échec se dit dans l'avis de
## panne (un listage illisible aussi à la console), et la partie ne s'ouvre pas : aucun corps ne se monte sans eux.
## Chaque vue montrée, chaque corps changé, chaque défilement, chaque onglet et chaque cadrage du monde, il publie ce
## que l'écran porte, une fois l'interface mise en page (`PublicationDeLEcran`), que la recette lit ; hors recette,
## rien. La bulle de l'aperçu (`combat.apercu`) se tient au-dessus de sa case. Le monde se cadre sur la scène
## (`Monde.cadre`), la part de la fenêtre que l'ossature de l'interface lui laisse, sur laquelle des panneaux se posent.
extends Node

## @contrat L'écran de Godot
## Le routeur `projet/scripts/combat.gd` est le seul script qui lit la vue et le seul qui appelle le pont. L'écran est
## une scène sans script (`projet/scenes/Ecran.tscn`) : chaque zone y est un nœud `Zone` (`projet/scripts/zone.gd`) posé
## dans le conteneur qui la montre, sa `source` une clé de `vue.zones` ou des `zones` de la suite, qu'elle ajoute
## (`ajout`) au lieu de les remplacer. Une zone dessine chaque élément par le composant de son type
## (`projet/composants/<type>.tscn`, une scène sans script), ou par celui qu'elle donne à ce type à cet usage (`formes`,
## `<type>:<forme>` : `projet/composants/<forme>.tscn`), le réconcilie par type et par id, et le pose sur son composant
## : chaque `Liaison` y écrit un champ de l'élément dans une propriété du contrôle qui la porte (le ton en variation du
## thème, `art/theme.tres`), chaque `Geste` joue l'intention que l'élément porte par le signal `geste` de la zone (un
## bouton à bascule garde l'état que la vue lui donne ; le routeur envoie `{ fiche }` à `fiche`, `{ creation }` à
## `creation`, `{ roster }` à `roster`, `{ lancer }` à `lancer`, `{ coeur }` à `coeur`, `{ quitter }` à `quitter`, d'où il revient à l'accueil,
## `{ sauvegardes }` au panneau des sauvegardes (`sauvegardes`), `{ reglages }` au panneau des réglages (`reglages`,
## `projet/scripts/reglages.gd`), `{ sauvegarder }` à `sauvegarder`, `{ charger }` à `charger`, la partie ouverte
## quittée d'abord et le combat rechargé, `{ salon }` au panneau du salon (`salon`, `projet/scripts/salon.gd`),
## `{ compendium }` au panneau du Compendium (`compendium`, `projet/scripts/panneau_du_compendium.gd`), toute
## autre intention à `jouer`), chaque `Saisie` lit la valeur d'un formulaire, et une zone imbriquée y montre le champ
## que sa `source` nomme. L'icône (`icone`) et le fond (`fond`) ne portent que l'id de leur dessin : `Dessin`
## (`projet/scripts/dessin.gd`) le lit au catalogue que la construction dépose une fois dans le projet
## (`art/dessins.json`, `hotes/godot/asset/dessins.ts`) et le trace aux teintes de sa famille quand elle en porte, puis
## aux couleurs du thème. Le plan (`plan`) est le seul composant qui se dessine : son contrôle `Plan`
## (`projet/scripts/plan.gd`) trace chaque trait d'un point à l'autre et
## chaque point à sa place dans le contrôle, chacun à la couleur de son ton, et pose sous chaque point son composant
## (`point` : son nom, puis ses éléments). Le `detail` d'une puce ou d'une ligne se pose sur sa `Bulle`
## (`projet/scripts/bulle.gd`), qui couvre le composant et montre au survol la bulle du thème repliée au mot. Les héros
## du groupe se rangent en cartes au pied de l'écran hors combat (`projet/composants/heros.tscn` : le portrait, le nom,
## la carrière, les Blessures en trait, puis une ligne de ce que la carte porte d'autre), « Quitter la partie » et «
## Nouveau héros » au pied du journal ; avant le lancement, les pré-tirés à recruter et les campagnes à lancer se
## rangent en deux colonnes sur la scène ; la barre du combat (`combat.offres`) tient le meuble de l'actif, à droite de
## son portrait : l'Action (`economie/action`) en plaques larges sous son ruban (`plaques`), sous elles chaque autre
## choix en pastille (`pastilleDeChoix`), en colonnes, son libellé entier sous elle, qui ouvre
## au-dessus du meuble sa liste, son libellé en titre et ses
## valeurs en plaques en colonne, une seule liste ouverte dans l'écran, menu de la partie compris (`Ouvrante`), sauf la
## part du tour (`economie/aucun`), en bas à droite
## de la scène ; en combat, le panneau du journal se cache et ses lignes passent à la chronique : ses trois dernières
## s'écrivent sur la scène, en bas à droite au-dessus de la fin du tour (`Chronique`, `Zone.derniers`), et sa pastille
## (`journal.titre`, en `pictogramme`) l'ouvre entière, en défilement sur un parchemin
## (`Disposition.ouvrir_la_chronique`) ; le menu de la partie monte en haut à droite (`MenuDeLaPartie.ancrer`) ; une
## fenêtre de jet prend la place du meuble de l'actif, que la vue ne sert pas sous elle ; la victoire et la défaite
## (`victoire`, `defaite`, `projet/cadres/fin_du_combat.tscn`) se posent au centre sur un voile qui assombrit la
## scène ; la création ouverte se pose au centre, sa page titrée en tête, ses rubriques défilant dessous, ses gestes
## en rangée au pied ; la conversation se pose en bas au centre, son interlocuteur en titre, sa réplique, puis ses
## réponses l'une sous l'autre ; la fiche ouverte se pose à gauche de la scène, qu'elle rétrécit, en statbloc au
## thème `art/statbloc.tres` (papier, encre), chaque section en onglet, la possession choisie et ses gestes sous ses sections. Un clic droit sur une case
## occupée ouvre la fiche de son occupant (`case_inspectee`, `projet/scripts/plateau.gd`). Un refus se dit au-dessus de
## l'écran, qui reste tel quel, saisies comprises. Changer l'écran, c'est éditer ces scènes ; un type d'élément nouveau,
## c'est un composant.

@onready var _plateau: Plateau = $Plateau
@onready var _lumiere: Lumiere = $Plateau/Monde/Lumiere
@onready var _ecran: Node = $Ecran
@onready var _monde: Monde = $Plateau/Monde
@onready var _scene: Control = $Ecran/Interface/Ossature/Colonne/Milieu/Scene
@onready var _disposition: Disposition = $Ecran/Interface/Ossature/Colonne/Milieu/Scene/Disposition
@onready var _refus: Label = $Ecran/Interface/Avis/Refus
@onready var _panne: Label = $Ecran/Interface/Avis/Panne
@onready var _apercu: Control = $Ecran/Interface/Apercu
@onready var _scenarios: Control = $Scenarios/Cadre
@onready var _sauvegardes: Control = $Sauvegardes/Cadre
@onready var _reglages: PanneauDesReglages = $Reglages
@onready var _salon: PanneauDuSalon = $Salon
@onready var _compendium: PanneauDuCompendium = $Compendium
@onready var _pont: PontDuNoyau = get_node("/root/Pont")

var _vue: Dictionary = {}
var _musique := Musique.new()
## Les empreintes du dernier plan reçu, qui précède les suivants même si ses textures sont en lecture.
var _empreintes_lues := {monde = "", retrait = "", vision = "", aretes = ""}
var _scene_lue := ""
var _file_des_vues: Array[Dictionary] = []
var _pose_des_vues: RefCounted
var _zones: Array[Zone] = []
## Ce que les suites ont ajouté à l'écran depuis le début de la partie (`zones`), par source : une zone posée en
## cours de partie (`Disposition`) le reçoit en entier.
var _ajouts := {}
## La publication de l'écran, attendue jusqu'à ce que l'interface soit mise en page (`_publier_l_ecran`).
var _publication: PublicationDeLEcran
## Les attentes au pont en vol : le fichier du roster. Une reprise dont l'attente n'y est plus rend la main.
var _en_vol := {}


func _ready() -> void:
	_musique.name = "Musique"
	add_child(_musique)
	_publication = PublicationDeLEcran.new(_pont, self, self, _ecran_publie)
	_plateau.case_cliquee.connect(_cliquer)
	_plateau.case_inspectee.connect(_inspecter)
	_plateau.habille.connect(_publier_l_ecran)
	_plateau.deplacement_fini.connect(_publier_l_ecran)
	_pont.suivre_les_listes(_ecran, _publier_l_ecran)
	_monde.cadrage_change.connect(_recadrer)
	_monde.volume.fondu_fini.connect(_publier_l_ecran)
	_monde.volume.aretes_posees.connect(_publier_l_ecran)
	_scene.resized.connect(func() -> void: _monde.cadre = _scene.get_global_rect())
	if not await _pont.rejoindre(func(texte: String) -> void: _refus.text = texte, func(texte: String) -> void: _panne.text = texte):
		return
	_pont.exposer("wfrpCadrer", _cadrer)
	if not await _indexer_les_modeles():
		return
	for zone in Zone.racines(_sauvegardes):
		zone.geste.connect(_jouer)
	_reglages.change.connect(_publier_l_ecran)
	_reglages.joue.connect(_jouer)
	_salon.change.connect(_publier_l_ecran)
	_salon.ferme.connect(_fermer_le_salon)
	_salon.suite.connect(_suivre)
	_salon.fini.connect(_finir_le_salon)
	_compendium.change.connect(_publier_l_ecran)
	var entree := {}
	var graine := _pont.parametre("graine")
	if graine.is_valid_int():
		entree.graine = graine.to_int()
	if _pont.a_charger != null:
		var reponse := _pont.appeler("charger", {charger = _pont.a_charger})
		_pont.a_charger = null
		_suivre(reponse)
		if reponse.get("ok") != true:
			_montrer_les_sauvegardes(_pont.appeler("sauvegardes"))
		return
	if _pont.entree == "reprendre":
		_montrer_les_sauvegardes(_pont.appeler("sauvegardes"))
		return
	if _pont.entree == "salon":
		_salon.ouvrir()
		return
	if _pont.entree == "jouer":
		_suivre(_pont.appeler("ouvrir", entree))
		return
	var scenario := _pont.parametre("scenario")
	if not _pont.essai and scenario == "":
		scenario = await _choisir_un_scenario()
	_suivre(_pont.appeler("demarrer", entree.merged({essai = true} if _pont.essai else {scenario = scenario})))


## Sorti de l'arbre (l'accueil revenu, `PontDuNoyau.revenir_a_l_accueil`), il n'y revient pas (#4195).
func _exit_tree() -> void:
	_en_vol.clear()
	_pose_des_vues = null
	_file_des_vues.clear()


## Le scénario que le joueur choisit au panneau des scénarios (`scenarios`, #3786) : l'id que porte le bouton pressé
## (`{ scenario }`), le panneau caché ensuite ; son défilement republie l'écran.
func _choisir_un_scenario() -> String:
	var zones := Zone.racines(_scenarios)
	Zone.montrer_toutes(zones, _pont.appeler("scenarios").get("zones", {}))
	var barre := (_scenarios.get_node("Defilement") as ScrollContainer).get_v_scroll_bar()
	barre.value_changed.connect(_republier)
	_scenarios.visible = true
	_publier_l_ecran()
	var jeu: Dictionary = await zones[0].geste
	barre.value_changed.disconnect(_republier)
	_scenarios.visible = false
	return str(jeu.scenario)


## Le listage du serveur et l'index du pont, retenu pour les corps du plateau (`MontageDeComposition.indexer_les_modeles`),
## `true` s'il l'est ; ses erreurs, les refus de l'index et celui du pont vont à l'avis de panne.
func _indexer_les_modeles() -> bool:
	var recueil: Array[String] = []
	var retenus := await MontageDeComposition.indexer_les_modeles(self, recueil)
	if not recueil.is_empty():
		_panne.text = "\n".join(PackedStringArray(recueil))
	return retenus


## L'intention d'un geste : la fiche que l'écran montre va à `fiche`, un geste de la création d'un héros à `creation`,
## un geste sur le roster de l'hôte à `roster` (`_jouer_le_roster`), la campagne à lancer à `lancer`, le cœur de
## règles sous lequel rouvrir la partie neuve à `coeur`, la partie à
## quitter à `quitter` (`_quitter`), le panneau des sauvegardes à ouvrir à `sauvegardes` ou à fermer
## (`_fermer_les_sauvegardes`), l'emplacement où écrire à `sauvegarder`, celui à charger à `_charger`, le panneau des
## réglages à ouvrir à `PanneauDesReglages.ouvrir`, le panneau du salon à ouvrir à `PanneauDuSalon.ouvrir`, le renvoi d'un terme
## de la fiche à `PanneauDuCompendium.ouvrir`, toute autre à `jouer`. Pendant la préparation d'une vue, les commandes
## qui agissent sur la partie attendent qu'elle soit affichée ; les panneaux, la sortie et le chargement restent accessibles.
func _jouer(jeu: Dictionary) -> void:
	if jeu.has("quitter"):
		_quitter()
		return
	if jeu.has("sauvegardes"):
		if jeu.sauvegardes:
			_montrer_les_sauvegardes(_pont.appeler("sauvegardes"))
		else:
			_fermer_les_sauvegardes()
		return
	if jeu.has("reglages"):
		_reglages.ouvrir()
		return
	if jeu.has("charger"):
		_charger(jeu.charger)
		return
	if jeu.has("salon"):
		_salon.ouvrir()
		return
	if jeu.has("compendium"):
		_compendium.ouvrir(jeu.compendium)
		return
	if _pose_des_vues != null:
		return
	if jeu.has("sauvegarder"):
		_montrer_les_sauvegardes(_pont.appeler("sauvegarder", jeu))
		return
	if jeu.has("roster"):
		_jouer_le_roster(jeu)
		return
	_suivre(_pont.appeler("fiche" if jeu.has("fiche") else "creation" if jeu.has("creation") else "lancer" if jeu.has("lancer") else "coeur" if jeu.has("coeur") else "jouer", jeu))


## Un geste sur le roster de l'hôte (`roster`), sa suite suivie : le fichier qu'elle porte (`fichier`) est remis au
## joueur ; le choix qu'elle demande (`choix`) est fait par le joueur, et le texte du fichier choisi revient au pont
## (`{ importe }`, `null` s'il renonce).
func _jouer_le_roster(jeu: Dictionary) -> void:
	var reponse := _pont.appeler("roster", jeu)
	_suivre(reponse)
	if reponse.has("fichier"):
		_pont.enregistrer_un_fichier(PontDuNoyau.HEROS, reponse.fichier.nom, reponse.fichier.texte)
	if reponse.has("choix"):
		var jeton := RefCounted.new()
		_en_vol[jeton] = true
		var choisi := await _pont.choisir_un_fichier(PontDuNoyau.HEROS)
		if not _en_vol.erase(jeton):
			return
		_suivre(_pont.appeler("roster", {roster = {importe = choisi.octets.get_string_from_utf8() if choisi.has("octets") else null}}))


## La partie quittée (`quitter`) : l'accueil revient, d'où une autre s'ouvre ; un refus laisse l'écran tel quel.
func _quitter() -> void:
	if _pont.appeler("quitter").get("ok") != true:
		return
	_pont.revenir_a_l_accueil()


## Le panneau des sauvegardes montre les zones de `reponse` (`sauvegardes`, `sauvegarder`) ; une réponse refusée le
## laisse tel quel, le refus dit à l'avis.
func _montrer_les_sauvegardes(reponse: Dictionary) -> void:
	if reponse.get("ok") != true:
		return
	Zone.montrer_toutes(Zone.racines(_sauvegardes), reponse.zones)
	_sauvegardes.visible = true
	_publier_l_ecran()


## Le panneau des sauvegardes fermé : sur la partie ouverte, ou, sans partie, sur l'accueil.
func _fermer_les_sauvegardes() -> void:
	if not _partie_ouverte():
		_pont.revenir_a_l_accueil()
		return
	_sauvegardes.visible = false
	_publier_l_ecran()


## La sauvegarde de l'emplacement `emplacement` à charger : la partie ouverte quittée (`quitter`, son point de reprise
## gardé), le combat se recharge et l'ouvre (`PontDuNoyau.a_charger`), son monde reposé de zéro.
func _charger(emplacement: Variant) -> void:
	if _partie_ouverte() and _pont.appeler("quitter").get("ok") != true:
		return
	_pont.a_charger = emplacement
	_recharger_sur("")


## Le panneau du salon fermé (`PanneauDuSalon.ferme`) : sur la partie ouverte, ou, sans partie, sur l'accueil.
func _fermer_le_salon() -> void:
	if not _partie_ouverte():
		_pont.revenir_a_l_accueil()


## Une session du salon finie (`PanneauDuSalon.fini`) pendant une partie montrée : ses lignes posées
## (`PontDuNoyau.fin_du_salon`), le combat se recharge sur le panneau du salon, sans partie ; sans partie, le panneau
## les montre lui-même.
func _finir_le_salon(lignes: Array) -> void:
	if not _partie_ouverte():
		return
	_pont.fin_du_salon = lignes
	_recharger_sur("salon")


## Le combat rechargé, son monde reposé de zéro, sur l'entrée de l'accueil `entree` (`PontDuNoyau.entree`), hors de
## l'essai de l'éditeur.
func _recharger_sur(entree: String) -> void:
	_pont.entree = entree
	_pont.essai = false
	get_tree().reload_current_scene()


func _reprendre(jeton: int) -> void:
	if is_inside_tree():
		_suivre(_pont.appeler("reprendre", {jeton = jeton}))


## Une première vue en préparation appartient déjà à la partie ouverte.
func _partie_ouverte() -> bool:
	return not _vue.is_empty() or not _file_des_vues.is_empty()


## Chaque suite est lue avec les réponses qui dépendent encore de l'état courant du pont, puis posée dans l'ordre.
func _suivre(reponse: Dictionary) -> void:
	if reponse.get("ok") != true:
		return
	_file_des_vues.append(_lire_la_vue(reponse))
	if _pose_des_vues != null:
		return
	var pose := RefCounted.new()
	_pose_des_vues = pose
	while not _file_des_vues.is_empty():
		var plan: Dictionary = _file_des_vues.front()
		var chemins := VolumeDeScene.textures_des_morceaux(plan.get("recus", {}))
		var lumiere: Variant = plan.suite.vue.lumiere
		if lumiere != null and lumiere.horsCarte.sol != null:
			chemins.append_array(VolumeDeScene.textures_de_la_matiere(lumiere.horsCarte.sol.matiere))
		var _textures_gardees := await TexturesDeMatiere.preparer_les_chemins(self, chemins)
		if pose != _pose_des_vues:
			return
		_file_des_vues.pop_front()
		_poser_la_suite(plan)
	_pose_des_vues = null


## Les réponses de scène encore associées à cette suite. Si une autre pose est en cours, les morceaux sont demandés
## en entier : un morceau égal au présent posé peut différer de celui du plan qui précède dans la file.
func _lire_la_vue(reponse: Dictionary) -> Dictionary:
	var vue: Dictionary = reponse.vue
	var scene: Variant = vue.projection.scene
	var id_de_scene: String = "" if scene == null else scene.id
	var plateau: Variant = vue.plateau
	var plan := {suite = reponse, nouvelle_scene = id_de_scene != _scene_lue}
	_scene_lue = id_de_scene
	var monde := _lire_si_change("monde", id_de_scene, null if plateau == null else plateau.cleDuMonde)
	if not monde.is_empty() and monde.monde != null:
		var manquants := _monde.volume.manquants(monde) if _pose_des_vues == null else {
			volume = monde.monde.morceaux.map(_cle_du_morceau),
			toits = monde.toits.map(_cle_du_morceau),
			couronnes = monde.couronnes.map(_cle_du_morceau),
		}
		var recus := {volume = [], toits = [], couronnes = []}
		if not manquants.values().all(func(cles: Array) -> bool: return cles.is_empty()):
			recus = _pont.appeler("morceaux", manquants.merged({source = "partie"}))
		if recus.get("ok", true) == true:
			var zone: Dictionary = plateau.zoneJouable
			plan.monde = monde
			plan.recus = recus
			plan.zone = Rect2i(int(zone.x), int(zone.y), int(zone.w), int(zone.h))
	plan.retrait = _lire_si_change("retrait", id_de_scene, null if plateau == null else plateau.cleDuRetrait)
	plan.vision = _lire_la_vision(id_de_scene, vue.vision)
	plan.aretes = _lire_si_change("aretes", id_de_scene, null if plateau == null else plateau.cleDesAretes)
	return plan


static func _cle_du_morceau(morceau: Dictionary) -> String:
	return morceau.cle


## La réponse du pont si l'empreinte de la méthode a changé dans la scène.
func _lire_si_change(methode: String, scene: String, empreinte: Variant) -> Dictionary:
	var cle := "" if scene.is_empty() or empreinte == null else "%s|%s" % [scene, empreinte]
	var avant: String = _empreintes_lues[methode]
	_empreintes_lues[methode] = cle
	if cle.is_empty() or cle == avant:
		return {}
	var reponse := _pont.appeler(methode)
	return reponse if reponse.get("ok") == true else {}


## La vision à poser avec le plan, première si elle ouvre une scène.
func _lire_la_vision(scene: String, empreinte: Variant) -> Dictionary:
	var avant: String = _empreintes_lues.vision
	return {reponse = _lire_si_change("vision", scene, empreinte), neuve = not avant.begins_with("%s|" % scene)}


## La première vision d'une scène se pose sans fondu depuis celle d'avant.
func _poser_la_vision_de(vision: Dictionary) -> void:
	if vision.reponse.is_empty():
		return
	if vision.neuve:
		_monde.volume.voir(null)
	_monde.volume.voir(vision.reponse)


## La vue du plan montrée avec ses textures prêtes, puis ses effets, sa musique, son journal et ses jetons.
func _poser_la_suite(plan: Dictionary) -> void:
	var reponse: Dictionary = plan.suite
	_vue = reponse.vue
	_refus.text = ""
	if plan.nouvelle_scene:
		_monde.volume.oublier_les_aretes()
	if plan.has("monde"):
		_plateau.poser_le_monde(plan.monde, plan.recus, plan.zone)
	if not plan.retrait.is_empty():
		_monde.volume.retirer(plan.retrait)
	_poser_la_vision_de(plan.vision)
	if not plan.aretes.is_empty():
		_monde.volume.poser_les_aretes(plan.aretes.aretes, plan.aretes.cotesDeMarches, plan.aretes.piecesDeToit)
	_plateau.montrer(_vue)
	var trajets := _plateau.jouer_les_effets(reponse.effets)
	if _vue.lumiere != null:
		_lumiere.eclairer(_vue.lumiere, _vue.plateau)
	_musique.jouer(_vue.musique)
	if _disposition.disposer(_vue.disposition, _vue.projection.combat != null):
		_relier()
	Portrait.corps = _vue.corps.combattants
	for source in reponse.zones:
		_ajouts.get_or_add(source, []).append_array(reponse.zones[source])
	Zone.montrer_toutes(_zones, _vue.zones.merged(_ajouts))
	for programme in reponse.programmes:
		_armer_la_reprise(programme, trajets)
	_salon.relire()
	_publier_l_ecran()


## Arme le délai de tenue d’un jeton après ses parcours joués, y compris quand un parcours est écourté ou remplacé.
func _armer_la_reprise(programme: Dictionary, trajets: Dictionary[String, Tween]) -> void:
	var attendus: Array[Tween] = []
	for qui: String in programme.get("apresDeplacement", []):
		if trajets.has(qui):
			attendus.append(trajets[qui])
	while is_inside_tree() and attendus.any(func(t: Tween) -> bool: return t.is_valid() and t.is_running()):
		await get_tree().process_frame
	if is_inside_tree():
		get_tree().create_timer(MiseEnPage.secondes(programme.delai)).timeout.connect(_reprendre.bind(int(programme.id)))


## La bulle de l'aperçu suit sa case à l'écran, la caméra tournée ou zoomée.
func _process(_delta: float) -> void:
	var point: Variant = _plateau.point_de_l_apercu()
	if _apercu.visible and point != null:
		_apercu.position = MiseEnPage.bulle_au_dessus(point, _apercu.size.x, _apercu.size.y)


## Les zones de l'écran, la disposition posée : chacune relie son geste au jeu ; chaque onglet changé republie l'écran.
func _relier() -> void:
	_zones = Zone.racines(_ecran)
	for zone in _zones:
		if not zone.geste.is_connected(_jouer):
			zone.geste.connect(_jouer)
	for onglets in _ecran.find_children("*", "TabContainer", true, false):
		if not (onglets as TabContainer).tab_changed.is_connected(_republier):
			(onglets as TabContainer).tab_changed.connect(_republier)


## Le monde recadré : l'écran republié, une fois la partie montrée.
func _recadrer() -> void:
	if not _vue.is_empty():
		_publier_l_ecran()


## L'écran republié quand ce qu'il montre change sans vue : un défilement, un onglet.
func _republier(_valeur: Variant) -> void:
	_publier_l_ecran()


## L'écran publié à la recette (`_ecran_publie`), une fois l'interface mise en page (`PublicationDeLEcran`) ; rien si
## le combat a quitté l'arbre entre-temps (la partie quittée, une sauvegarde chargée).
func _publier_l_ecran() -> void:
	_publication.demander()


## Ce que l'écran porte : ses boutons et ceux des panneaux (`PontDuNoyau.boutons_a_l_ecran`), les curseurs du panneau des réglages
## (`PontDuNoyau.curseurs_a_l_ecran`), le point de chaque case du plateau, si la caméra glisse (`Monde.glisse`), si la
## vision se fond encore (`VolumeDeScene.part_du_fondu`), si un combattant dessiné se déplace (`Plateau.marche`), la part
## de la fenêtre que l'ossature laisse à la scène (`Monde.cadre`), l'emprise de ses panneaux (`PontDuNoyau.panneaux_a_l_ecran`), ce que porte le corps de chaque
## combattant dessiné (`Plateau.corps`), les coques posées (`Plateau.coques`) et si les arêtes sont toutes posées
## (`VolumeDeScene.aretes_en_lecture`).
func _ecran_publie() -> Dictionary:
	var cadre := _monde.cadre
	var racines := [_ecran, _scenarios, _sauvegardes, _reglages.racine(), _salon.racine(), _compendium.racine()]
	return {
		boutons = PontDuNoyau.boutons_a_l_ecran(racines), curseurs = PontDuNoyau.curseurs_a_l_ecran([_reglages.racine()]),
		panneaux = PontDuNoyau.panneaux_a_l_ecran(racines), cases = _plateau.points(), glisse = _monde.glisse(),
		fondu = _monde.volume.part_du_fondu() != 1.0, marche = _plateau.marche(),
		cadre = [cadre.position.x, cadre.position.y, cadre.size.x, cadre.size.y], corps = _plateau.corps(), coques = _plateau.coques(),
		aretes_lues = not _monde.volume.aretes_en_lecture(),
		compendium = {zones = _compendium.vues()},
	}


## Le cadrage d'une recette (`globalThis.wfrpCadrer(entree, rendre)`, `CONTRAT.md`, section « Écran publié ») : `entree`,
## un cadrage en JSON, sous le regard de la partie (`Plateau.cadrer`) ; la caméra posée et deux images dessinées, `rendre`
## reçoit la réponse en JSON : `{ ok: true, camera }` (`Plateau.camera`), ou
## `{ ok: false, erreur: { categorie: "validation", message } }`.
func _cadrer(entree: String, rendre: Callable) -> void:
	var cadrage: Variant = JSON.parse_string(entree)
	var refus := _plateau.cadrer(cadrage) if cadrage is Dictionary else "cadrage illisible : %s" % entree
	var reponse := {ok = refus == ""}
	if refus == "":
		await RenderingServer.frame_post_draw
		await RenderingServer.frame_post_draw
		reponse.camera = _plateau.camera()
	else:
		reponse.erreur = {categorie = "validation", message = refus}
	rendre.call(JSON.stringify(reponse))


## La touche du regard (`changer_de_regard`) passe au regard suivant (`regarder`, `plateau.regardSuivant`).
func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("changer_de_regard") and _vue.get("plateau") != null:
		get_viewport().set_input_as_handled()
		if _pose_des_vues == null:
			_suivre(_pont.appeler("regarder", {regard = _vue.plateau.regardSuivant}))


## Un clic du champ sur `case` passe en combat avec la cible offerte à cette case, ou son occupant à défaut.
func _cliquer(case: Vector3i) -> void:
	var champ: Variant = _vue.get("champ")
	if champ == null:
		return
	var args: Array = [{x = case.x, y = case.y} if case.z == 0 else {x = case.x, y = case.y, z = case.z}]
	if _vue.projection.combat != null:
		var cible: Variant = _plateau.cible_offerte_en(case)
		if cible == null:
			cible = _vue.occupants.get("%d,%d,%d" % [case.x, case.y, case.z])
		if cible != null:
			args.append(cible)
	_jouer({type = champ, args = args})


## Un clic droit sur `case` : la fiche de l'occupant qui s'y tient, s'il y en a un.
func _inspecter(case: Vector3i) -> void:
	var occupant: Variant = _vue.occupants.get("%d,%d,%d" % [case.x, case.y, case.z])
	if occupant != null:
		_jouer({fiche = {porteur = occupant}})
