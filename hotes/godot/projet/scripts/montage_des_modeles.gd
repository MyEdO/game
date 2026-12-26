## Les modèles posés dans le monde d'une scène à la place de surfaces de son volume (`hotes/godot/pont/CONTRAT.md`,
## section « Corps d'un combattant ») : chaque coque servie (`coques`, #3686, #4471) sous le modèle de son corps, et chaque
## pose de chaque décor servi (`decors`, #4335) sous le modèle de son élément, que le plateau du jeu (`vue.corps`),
## l'éditeur de carte (la réponse de `editer`) et l'atelier (la réponse de `echantillon`) posent tous trois ici. Chaque
## pose (`_poses_servies`) se monte comme un véhicule (`MontageDeVehicule`), à l'échelle métrique du plateau, le +Z de
## son repère tourné vers son cap (`MiseEnPage.lacet_de_proue`), son origine au point de la carte de la pose, à la
## hauteur de son pied (`_placer`) ; la lecture d'un même GLB sert toutes ses poses (`MontageDeComposition.scene_du_modele`).
## Ce que la pose porte fait le reste : coupée à la hauteur de coupe que le regard lui donne (`coupes`), entière sinon ;
## sa flottaison, si elle en porte une, bordée par ce que son modèle plonge sous la hauteur 0 (`flottaison`, `MontageDeVehicule.contour_sous`,
## `VolumeDeScene.border_la_mer`) ; rangée sur la couche des luminaires si elle éclaire (`luminaire`,
## `VolumeDeScene.COUCHE_DES_LUMINAIRES`), ce que son modèle porte sous `NOEUD_EMISSIF` luisant alors (`_allumer`) ;
## retirée quand le regard retire sa case ou lève la nappe de toit qui la porte (`case`, `nappe`, `_retirer`). Une
## pose dont seul le lieu change se repose sans se recharger, d'un coup ; celles qui ne sont plus servies se retirent.
## Une coque à flottaison déjà placée dont la pose change y glisse (`glissement`, en `Combattant.DUREE_DEPLACEMENT_S`), sa mer
## bordée à l'arrivée ; un décor que son navire emporte (`navire`, `PoseDeDecorServie`) suit ce glissement (`porter`). Chacune
## se voile par la vision du groupe que le volume tient (`VolumeDeScene.voile`, `MontageDeVehicule.voiler`), case
## par case.
## Un décor que la saison change (`palette`, `caches`) se remonte quand son corps change, ceux qu'elle ne change pas
## restent montés (`MontageDeVehicule.monter`).
## Le volume laisse les surfaces des décors servis à leurs modèles (`VolumeDeScene.peindre_sans`) et retrouve
## leurs recettes si un modèle est illisible (`VolumeDeScene.retablir_le_decor`). Il lit ses modèles d'arête par le
## chargeur des décors (`VolumeDeScene.chargeur`).
class_name MontageDesModeles
extends Node3D

## Le modèle d’une pose ou la recette d’un décor s’est posé.
signal pose

## Un décor se monte comme un véhicule nu : son élément, sa palette et ses nœuds cachés servis, sans poste, Amélioration
## ni clip.
const DECOR_NU := {postes = [], ameliorations = [], clips = {}}
## Le nom du nœud qui porte ce qui luit dans le modèle d'un décor (`scripts/personnage-3d/decor/gabarit.py`,
## `NOEUD_EMISSIF`).
const NOEUD_EMISSIF := "emet"

## Le volume de la scène, qui voile chaque modèle, borde la mer de chaque navire et retire chaque case.
@export var volume: VolumeDeScene
## Le montage qui tire les modèles (`MontageDeComposition.scene_du_modele`) et en recueille les erreurs.
@export var chargeur: MontageDeComposition

## Par clé de pose (`_poses_servies`), le montage de son modèle, la dernière pose servie, le repère de la scène nue de
## son modèle et la pose où ce modèle est placé.
var _montes: Dictionary = {}
var _servis: Dictionary = {}
var _reperes: Dictionary = {}
var _places: Dictionary = {}
## Par clé de pose, le tween qui la fait glisser, coque ou décor emporté ; par clé de décor emporté, son porteur (`porter`).
var _tweens: Dictionary = {}
var _porteurs: Dictionary = {}
## Les décors revenus à leur recette, d'un index de `modeles` au suivant.
var _decors_retablis: Dictionary = {}
var _index_des_decors: Dictionary = MontageDeComposition.modeles
## L'échelle métrique du dernier plateau, en mètres par case.
var _metres_par_case := 1.0


func _ready() -> void:
	volume.retire.connect(_retirer_les_poses)
	volume.chargeur = chargeur


## Chaque pose de `coques` et de `decors` (`_poses_servies`) montée (`_monter`), coupée à la hauteur de coupe du plus
## bas des sols que le regard lui retire (`coupes`, en mètres, `MiseEnPage.hauteur_de_coupe`), entière sinon, sur un
## plateau de `metres_par_case` ; celles qu'ils ne servent plus, retirées. Le volume ne peint plus les surfaces des
## décors de `decors` (`VolumeDeScene.peindre_sans`), dès qu'ils sont servis.
func poser(coques: Dictionary, decors: Dictionary, coupes: Dictionary, metres_par_case: float) -> void:
	_metres_par_case = metres_par_case
	var index_change := not is_same(_index_des_decors, MontageDeComposition.modeles)
	if index_change:
		_index_des_decors = MontageDeComposition.modeles
		_decors_retablis.clear()
	var servis := decors.duplicate()
	for decor: String in _decors_retablis:
		servis.erase(decor)
	volume.peindre_sans(servis.keys())
	var poses := _poses_servies(coques, servis)
	for cle: String in _montes.keys():
		if not poses.has(cle) or (index_change and _servis[cle].has("decor")):
			_retirer_la_pose(cle)
	_servis = poses.duplicate()
	for cle: String in poses:
		if not _servis.has(cle):
			continue
		if not _montes.has(cle):
			var montage := MontageDeVehicule.new()
			add_child(montage)
			_montes[cle] = montage
			montage.voiler(volume.voile(cle))
		_montes[cle].couper(MiseEnPage.hauteur_de_coupe(coupes[cle], metres_par_case) if coupes.has(cle) else null)
		_monter(cle)


func _retirer_la_pose(cle: String) -> void:
	_arreter(cle)
	var montage: MontageDeVehicule = _montes.get(cle)
	if montage != null:
		remove_child(montage)
		montage.queue_free()
		volume.oublier_le_voile(cle)
	for table in [_montes, _servis, _reperes, _places]:
		table.erase(cle)


## Aucune pose : chaque modèle retiré, et le volume peint entier.
func vider() -> void:
	poser({}, {}, {}, _metres_par_case)


## Les poses de `coques` (`vue.corps.coques`) et de `decors` (`vue.corps.decors`), par clé : chaque coque sous l'id de
## son entité, son corps hors de son cap (un virage ne le remonte pas), son `centre` à la hauteur 0, au `cap` de son
## corps, sa `flottaison` si elle en porte une ; chaque pose d'un décor
## sous sa `cle` (`PoseDeDecor.cle`), son élément monté nu (`DECOR_NU`), peint de sa `palette` et ses `caches` cachés
## (`MontageDeVehicule.monter`), son `ancre` à son `piedM`, à son `cap` et son `biaisDeg`, à son `echelle`, sa `case`, `luminaire` s'il éclaire, la
## `nappe` qui la porte et le `navire` qui l'emporte.
static func _poses_servies(coques: Dictionary, decors: Dictionary) -> Dictionary:
	var poses := {}
	for id: String in coques:
		var coque: Dictionary = coques[id]
		var corps: Dictionary = coque.corps.duplicate()
		corps.erase("cap")
		poses[id] = {corps = corps, x = coque.centre.x, y = coque.centre.y, piedM = 0.0, cap = coque.corps.cap}
		if coque.has("flottaison"):
			poses[id].flottaison = coque.flottaison
	for prop: String in decors:
		var corps: Dictionary = DECOR_NU.merged({element = decors[prop].element, palette = decors[prop].palette, caches = decors[prop].caches})
		for p: Dictionary in decors[prop].poses:
			var servie := {corps = corps, decor = prop, x = p.ancre.x, y = p.ancre.y, piedM = p.piedM, cap = p.cap, case = p.case}
			if p.has("biaisDeg"):
				servie.biaisDeg = p.biaisDeg
			if p.has("echelle"):
				servie.echelle = p.echelle
			if p.has("luminaire"):
				servie.luminaire = true
			if p.has("nappe"):
				servie.nappe = p.nappe
			if p.has("navire"):
				servie.navire = p.navire
			poses[p.cle] = servie
	return poses


## Sorti de l'arbre avec son plateau, son éditeur ou son atelier, qui n'y reviennent pas (#4195) : ses poses sont
## oubliées, et le montage en vol de chacune ne poursuit rien (`_montes`, `_monter`).
func _exit_tree() -> void:
	_montes.clear()


## Le tween qui fait glisser la coque `cle` (`_glisser`), `null` posée.
func glissement(cle: String) -> Tween:
	return _tweens.get(cle)


## La scène du modèle posé de la coque `cle`.
func coque(cle: String) -> Node3D:
	return _montes[cle].scene


## Le porteur de `mobile` sur la scène `scene` d'une coque : un `RemoteTransform3D` enfant d'elle, posé où `mobile` se
## tient, qui lui pousse sa place et son orientation tant qu'il vit, jamais son échelle ; `lacher` le libère.
static func porter(scene: Node3D, mobile: Node3D) -> RemoteTransform3D:
	var porteur := RemoteTransform3D.new()
	porteur.update_scale = false
	scene.add_child(porteur)
	porteur.global_transform = mobile.global_transform
	porteur.remote_path = porteur.get_path_to(mobile)
	return porteur


## Le porteur `porteur` (`porter`) libéré, s'il vit encore : la scène de sa coque retirée l'a libéré avec elle.
static func lacher(porteur: Variant) -> void:
	if is_instance_valid(porteur):
		porteur.free()


## Les clés des poses dont le modèle est posé.
func poses() -> Array:
	return _montes.keys().filter(func(cle: String) -> bool: return _montes[cle].scene != null)


## Les clés des coques dont le modèle est posé (`poses`, hors des poses d'un décor).
func coques() -> Array:
	return poses().filter(func(cle: String) -> bool: return not _servis[cle].has("decor"))


## Le corps de la pose `cle` monté (`MontageDeVehicule.monter`), sa scène nue placée (`_placer`) ; son corps inchangé,
## sa scène replacée si sa pose a changé, en glissant si elle glisse (`_glisser`) ; montée ou replacée, sa couche posée et
## sa case retirée (`_ranger`), sa flottaison bordée, à l'arrivée d'un glissement, et `pose` émis.
func _monter(cle: String) -> void:
	var montage: MontageDeVehicule = _montes[cle]
	var index := _index_des_decors
	var monte: bool = await montage.monter(_servis[cle].corps, chargeur, func(scene: Node3D) -> void:
		_reperes[cle] = scene.transform
		_placer(cle, scene))
	if _montes.get(cle) != montage:
		return
	var decor: String = _servis[cle].get("decor", "")
	if not decor.is_empty() and not is_same(index, MontageDeComposition.modeles):
		return
	if montage.scene == null:
		if not monte or decor.is_empty():
			return
		if await volume.retablir_le_decor(decor):
			if _montes.get(cle) != montage or _servis[cle].get("decor") != decor or not is_same(index, MontageDeComposition.modeles):
				return
			_decors_retablis[decor] = true
			for autre: String in _servis.keys():
				if _servis[autre].get("decor") == decor:
					_retirer_la_pose(autre)
			pose.emit()
		return
	var glisse := false
	if not monte:
		if _places.get(cle) == _servis[cle]:
			return
		glisse = _glisser(cle, montage.scene)
		if not glisse:
			_placer(cle, montage.scene)
	_ranger(cle)
	if _servis[cle].has("flottaison") and not glisse:
		_border(cle)
	pose.emit()


## La mer de la coque `cle` bordée par son modèle posé (`VolumeDeScene.border_la_mer`).
func _border(cle: String) -> void:
	volume.border_la_mer(_servis[cle].flottaison, _montes[cle].contour_sous(MiseEnPage.hauteur_au_plateau(0.0, _metres_par_case)))


## La scène `scene` de la pose `cle` posée d'un coup à sa pose servie (`_transformee`), son glissement arrêté.
func _placer(cle: String, scene: Node3D) -> void:
	_arreter(cle)
	scene.transform = _transformee(cle, _servis[cle])
	_places[cle] = _servis[cle]


## La transformée de la scène de la pose `cle` à la pose `servie` : depuis le repère de sa scène nue, à l'échelle
## métrique du plateau, le +Z de son repère tourné vers son cap et son biais (`PoseDeDecor.biaisDeg`), agrandie de son `echelle`, son origine au point de la carte de la pose, à la
## hauteur de son pied.
func _transformee(cle: String, servie: Dictionary) -> Transform3D:
	var taille: float = servie.get("echelle", 1.0)
	return _repere_a_l_echelle(cle).scaled(Vector3(taille, taille, taille)).rotated(Vector3.UP, MiseEnPage.lacet_de_la_pose(MiseEnPage.LACETS_DES_CAPS[servie.cap], servie.get("biaisDeg", 0.0))).translated(_origine(servie))


## Le repère de la scène nue de la pose `cle`, à l'échelle métrique du plateau.
func _repere_a_l_echelle(cle: String) -> Transform3D:
	var echelle := MiseEnPage.echelle_metrique(_metres_par_case)
	return (_reperes[cle] as Transform3D).scaled(Vector3(echelle, echelle, echelle))


## Le point de la carte de la pose `servie`, à la hauteur de son pied.
func _origine(servie: Dictionary) -> Vector3:
	return MiseEnPage.point_de_la_carte(servie.x, servie.y, MiseEnPage.hauteur_au_plateau(servie.piedM, _metres_par_case))


## Si la scène `scene` de la pose `cle`, déjà placée, glisse vers sa pose servie : une coque à flottaison, de là où elle
## est (son glissement en cours repris) jusqu'à elle, en `Combattant.DUREE_DEPLACEMENT_S`, par le tween de sa transformée
## (rotation au plus court), sa mer bordée à l'arrivée ; un décor que son navire emporte (`navire`), porté par sa coque
## (`porter`) le temps qui reste à son glissement (`MiseEnPage.duree_restante`), puis posé à sa pose servie. Toute autre
## pose se place d'un coup.
func _glisser(cle: String, scene: Node3D) -> bool:
	var servie: Dictionary = _servis[cle]
	if not _places.has(cle):
		return false
	if servie.has("flottaison"):
		_arreter(cle)
		_places[cle] = servie
		var tween := create_tween()
		tween.tween_property(scene, "transform", _transformee(cle, servie), Combattant.DUREE_DEPLACEMENT_S)
		tween.tween_callback(_arriver.bind(cle, tween))
		_tweens[cle] = tween
		return true
	var navire: Tween = glissement(servie.get("navire", ""))
	if navire == null:
		return false
	_arreter(cle)
	_places[cle] = servie
	_porteurs[cle] = porter(coque(servie.navire), scene)
	var tween := create_tween()
	tween.tween_interval(MiseEnPage.duree_restante(Combattant.DUREE_DEPLACEMENT_S, navire.get_total_elapsed_time()))
	tween.tween_callback(_decor_arrive.bind(cle, scene, _transformee(cle, servie), tween))
	_tweens[cle] = tween
	return true


## Le décor `cle` emporté par `tween` arrivé : s'il est toujours le sien, lâché par sa coque et posé à `arrivee`.
func _decor_arrive(cle: String, scene: Node3D, arrivee: Transform3D, tween: Tween) -> void:
	if _tweens.get(cle) != tween:
		return
	_arreter(cle)
	scene.transform = arrivee


## Le glissement `tween` de la coque `cle` arrivé : s'il est toujours le sien, sa mer bordée.
func _arriver(cle: String, tween: Tween) -> void:
	if _tweens.get(cle) != tween:
		return
	_tweens.erase(cle)
	_border(cle)


## Le glissement de la pose `cle` arrêté là où il est.
func _arreter(cle: String) -> void:
	var tween: Tween = _tweens.get(cle)
	if tween != null:
		tween.kill()
	_tweens.erase(cle)
	lacher(_porteurs.get(cle))
	_porteurs.erase(cle)


## Chaque mesh du modèle de la pose `cle` sur la couche des luminaires si elle éclaire (`luminaire`), que la lampe d'un
## foyer exclut de son ombre (`Foyer`), sur la couche du monde sinon ; ce qui luit allumé ou éteint (`_allumer`) ; puis
## sa case retirée (`_retirer`).
func _ranger(cle: String) -> void:
	var couche := VolumeDeScene.COUCHE_DES_LUMINAIRES if _servis[cle].has("luminaire") else VolumeDeScene.COUCHE_DU_MONDE
	for piece: MeshInstance3D in _montes[cle].scene.find_children("*", "MeshInstance3D", true, false):
		piece.layers = couche
	_allumer(cle)
	_retirer(cle)


## Chaque surface de chaque mesh qui luit du modèle de la pose `cle` (`emissives`) : si la pose éclaire (`luminaire`),
## son matériau propre (`MontageDeVehicule.materiau_propre`) émet sa couleur d'albédo, texture comprise ; sinon le
## matériau propre qu'elle porte déjà n'émet pas.
func _allumer(cle: String) -> void:
	var eclaire: bool = _servis[cle].has("luminaire")
	var montage: MontageDeVehicule = _montes[cle]
	for piece: MeshInstance3D in emissives(montage.scene):
		for rang in piece.mesh.get_surface_count():
			if not eclaire:
				var portee := piece.get_surface_override_material(rang) as BaseMaterial3D
				if portee != null:
					portee.emission_enabled = false
				continue
			var matiere := montage.materiau_propre(piece, rang)
			if matiere == null:
				continue
			matiere.emission_enabled = true
			matiere.emission = matiere.albedo_color
			matiere.emission_texture = matiere.albedo_texture


## Les meshes de la scène `scene` qui luisent : chaque nœud `NOEUD_EMISSIF` qui en est un, et ceux qu'il porte.
static func emissives(scene: Node3D) -> Array:
	var pieces := []
	for noeud in scene.find_children(NOEUD_EMISSIF, "Node3D", true, false):
		if noeud is MeshInstance3D:
			pieces.append(noeud)
		pieces.append_array(noeud.find_children("*", "MeshInstance3D", true, false))
	return pieces


## Le modèle de chaque pose posée retiré ou montré selon ce que le volume retire (`_retirer`).
func _retirer_les_poses() -> void:
	for cle: String in poses():
		_retirer(cle)


## Le modèle de la pose `cle`, si elle porte une `case` : quand le regard la retire (sa case ou sa nappe,
## `VolumeDeScene.pose_retiree`), aucun de ses meshes ne se voit, chacun portant son ombre (`SHADOWS_ONLY`), comme
## ce que le volume retire ; montré sinon.
func _retirer(cle: String) -> void:
	if not _servis[cle].has("case"):
		return
	var ombre := GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	if volume.pose_retiree(_servis[cle]):
		ombre = GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY
	for piece: MeshInstance3D in _montes[cle].scene.find_children("*", "MeshInstance3D", true, false):
		piece.cast_shadow = ombre
