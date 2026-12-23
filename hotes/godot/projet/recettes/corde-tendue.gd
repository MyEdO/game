extends SceneTree

## La corde d'une ligne de grappin (#6616, MSRC 14 l.159-161) : le combattant qui a le corps du grappin (son GLB au
## projet), tenu par un lanceur (`Combattant.tenir_la_ligne`), le regarde, son +Z vers lui, et la corde va de la boucle du
## modèle aux mains du lanceur (`Combattant.mains_vers`), de la matière de cette boucle ; le lanceur déplacé, elle le suit ;
## lâchée, ou son lanceur parti, elle se cache.

const RECETTE_AUTONOME := true
const GLB := "res://modeles/decor--grappin.glb"
const METRES_PAR_CASE := 2.0
const TOLERANCE := 0.05
var _fautes: Array[String] = []


func _initialize() -> void:
	_recetter.call_deferred()


func _recetter() -> void:
	print("[corde-tendue] version=", Engine.get_version_info().string)
	var ligne := _combattant(Vector3(4.5, 1.0, 6.5))
	var lanceur := _combattant(Vector3(2.5, 0.5, 2.5))
	var vehicule: MontageDeVehicule = ligne.get_node("Vehicule")
	var document := GLTFDocument.new()
	var etat := GLTFState.new()
	if document.append_from_file(GLB, etat) != OK:
		_fautes.append("%s illisible" % GLB)
		_finir()
		return
	var scene: Node3D = document.generate_scene(etat)
	vehicule.add_child(scene)
	vehicule.scene = scene
	Combattant.poser_sur_l_empreinte(scene, 1, MiseEnPage.echelle_metrique(METRES_PAR_CASE))
	ligne.tenir_la_ligne(lanceur, METRES_PAR_CASE)
	await _images()
	_tendue(ligne, lanceur, "posée")
	lanceur.position = Vector3(9.5, 0.5, 5.5)
	await _images()
	_tendue(ligne, lanceur, "lanceur déplacé")
	ligne.tenir_la_ligne(null, METRES_PAR_CASE)
	await _images()
	if _corde(ligne).visible:
		_fautes.append("lâchée : la corde se voit encore")
	ligne.tenir_la_ligne(lanceur, METRES_PAR_CASE)
	await _images()
	_tendue(ligne, lanceur, "reprise")
	lanceur.queue_free()
	await _images()
	if _corde(ligne).visible:
		_fautes.append("lanceur parti : la corde se voit encore")
	_finir()


func _finir() -> void:
	for faute in _fautes:
		push_error("[corde-tendue] " + faute)
	print("[corde-tendue] erreurs=", _fautes.size())
	quit(0 if _fautes.is_empty() else 1)


func _images() -> void:
	for _i in range(3):
		await process_frame


func _combattant(lieu: Vector3) -> Combattant:
	var combattant: Combattant = (load("res://scenes/Combattant.tscn") as PackedScene).instantiate()
	combattant.position = lieu
	root.add_child(combattant)
	return combattant


func _corde(ligne: Combattant) -> CordeTendue:
	return ligne.get_node("Corde")


## La corde de `ligne` se voit, le modèle regarde `lanceur`, et les bouts du tube sont à la boucle et à ses mains.
func _tendue(ligne: Combattant, lanceur: Combattant, cas: String) -> void:
	var corde := _corde(ligne)
	if not corde.visible or corde.mesh == null:
		_fautes.append("%s : aucune corde en vue" % cas)
		return
	var vehicule: MontageDeVehicule = ligne.get_node("Vehicule")
	var vers := ((lanceur.position - ligne.position) * Vector3(1, 0, 1)).normalized()
	if vehicule.global_basis.z.normalized().dot(vers) < 0.999:
		_fautes.append("%s : le grappin regarde %s, attendu %s" % [cas, vehicule.global_basis.z, vers])
	var boucle := vehicule.scene.find_child(CordeTendue.NOEUD_DE_LA_BOUCLE, true, false) as MeshInstance3D
	if corde.material_override != boucle.get_active_material(0):
		_fautes.append("%s : la corde n'a pas la matière de la boucle" % cas)
	var tube := corde.global_transform * corde.mesh.get_aabb()
	var mains := lanceur.mains_vers(corde.global_position, METRES_PAR_CASE)
	for bout: Vector3 in [corde.global_position, mains]:
		if not tube.grow(TOLERANCE).has_point(bout):
			_fautes.append("%s : le tube %s ne passe pas par %s" % [cas, tube, bout])
	var boite := vehicule.global_transform * (MontageDeVehicule.boite(boucle, vehicule) as AABB)
	if not boite.grow(TOLERANCE).has_point(corde.global_position):
		_fautes.append("%s : la corde part de %s, hors de la boucle %s" % [cas, corde.global_position, boite])
