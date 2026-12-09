extends SceneTree

## Le navire en route (#6523, `hotes/godot/pont/CONTRAT.md`, sections « Effets », `deplacement.emportePar`, et « Corps
## d'un combattant », `PoseDeDecorServie.navire`) : des modèles posés (`MontageDesModeles`) sur un volume neuf, le figé
## des échantillons servi (`ARETE.servir_le_fige`), une coque à flottaison et un décor qu'elle emporte, tous deux sous la
## base du figé, et un combattant à bord. Reposée ailleurs et virée d'un quart de tour, la coque glisse de sa pose de
## départ T0 à sa pose d'arrivée T1 (`MontageDesModeles.glissement`) : à mi-glissement, elle est entre les deux, à
## T(t), l'interpolée de T0 à T1 ; le combattant emporté (`Combattant.suivre`) et le décor emporté y sont à T(t) · T0⁻¹
## appliquée à leur départ (l'arc du virage, pas la corde), sa mer n'est pas rebordée ; suivre une seconde fois le même
## glissement ne relance pas le trajet du combattant. À l'arrivée, la coque est à T1, le combattant sur sa case, son
## nœud sans tour et son modèle tourné du virage une seule fois, le décor à sa pose servie, et la mer est rebordée
## (`VolumeDeScene.border_la_mer`).
##
## Rendu réel, sous chacun des deux rendus : `node hotes/godot/construire.mjs --rendus`.

const RECETTE_AUTONOME := true
const RECETTE_RENDUE := true
const ARETE := preload("res://recettes/arete-au-pied.gd")
const METRES_PAR_CASE := 2.0
const BASE := "humanoide"
const NAVIRE := "navire"
const DECOR := "entite/navire-caisse"
const PONT_M := 0.8
## Le bord de mer témoin, qu'aucune coque ne borde : il reste tant que la mer n'est pas rebordée.
const TEMOIN := [Vector2(-1.0, -1.0)]
## Les images au plus qu'attend la pose d'un modèle ou la fin d'un glissement.
const IMAGES_D_ATTENTE := 600
const EPSILON := 0.001
var _fautes: Array[String] = []


func _initialize() -> void:
	_recetter.call_deferred()


func _recetter() -> void:
	print("[navire-en-route] version=", Engine.get_version_info().string, " rendu=", RenderingServer.get_current_rendering_method())
	if ARETE.servir_le_fige(self, "navire-en-route").is_empty():
		return
	var scene := Node3D.new()
	root.add_child(scene)
	current_scene = scene
	var volume: VolumeDeScene = (load("res://scenes/VolumeDeScene.tscn") as PackedScene).instantiate()
	scene.add_child(volume)
	volume.metres_par_case = METRES_PAR_CASE
	var modeles := ARETE.modeles_poses(volume, scene)
	await _en_route(volume, modeles, scene)
	for faute in _fautes:
		push_error("[navire-en-route] " + faute)
	print("[navire-en-route] erreurs=", _fautes.size())
	quit(0 if _fautes.is_empty() else 1)


## La coque posée au centre (`x`, `y`) au cap `cap`, et le décor qu'elle emporte, à son centre sur son pont, au cap
## `cap_du_decor`.
func _poser(modeles: MontageDesModeles, x: float, y: float, cap: String, cap_du_decor: String) -> void:
	var corps := {element = BASE, postes = [], ameliorations = [], palette = {}, clips = {}, caches = [], empreinte = 1, taille = "reelle", cap = cap}
	var pose := {cle = DECOR, prop = "caisse", ancre = {x = x, y = y}, cap = cap_du_decor, piedM = PONT_M, case = {x = int(x), y = int(y), z = 1}, navire = NAVIRE}
	modeles.poser({NAVIRE: {corps = corps, centre = {x = x, y = y}, flottaison = NAVIRE}}, {caisse = {element = BASE, palette = {}, caches = [], poses = [pose]}}, {}, METRES_PAR_CASE)


func _en_route(volume: VolumeDeScene, modeles: MontageDesModeles, scene: Node3D) -> void:
	_poser(modeles, 8.0, 6.0, "O", "S")
	if not await _attendre(func() -> bool: return modeles.poses().has(NAVIRE) and modeles.poses().has(DECOR), "la coque et le décor posés"):
		return
	var montes: Dictionary = modeles.get("_montes")
	var coque: Node3D = montes[NAVIRE].scene
	var decor: Node3D = montes[DECOR].scene
	var bordee := PackedVector2Array(TEMOIN)
	volume.get("_coques")[NAVIRE] = bordee
	var combattant: Combattant = (load("res://scenes/Combattant.tscn") as PackedScene).instantiate()
	var depart := MiseEnPage.point_de_la_carte(9.0, 7.0, MiseEnPage.hauteur_au_plateau(PONT_M, METRES_PAR_CASE))
	combattant.position = depart
	scene.add_child(combattant)
	var c := {id = "matelot", nom = "Matelot", pb = [10, 10], horsCombat = false, horsDAction = false, sorti = false}
	combattant.montrer(c, depart, false, null, null, METRES_PAR_CASE)
	var t0 := coque.transform
	var d0 := decor.transform

	_poser(modeles, 6.0, 6.0, "N", "O")
	var g := modeles.glissement(NAVIRE)
	_verifier(g != null, "la coque reposée ailleurs glisse")
	if g == null:
		return
	_verifier(coque.transform.is_equal_approx(t0), "le glissement part de la pose placée T0")
	_verifier(montes[NAVIRE].scene == coque and modeles.coque(NAVIRE) == coque, "le virage ne remonte pas la coque")
	var t1: Transform3D = modeles.call("_transformee", NAVIRE, modeles.get("_servis")[NAVIRE])
	var porte := t1 * t0.affine_inverse()
	var arrivee := porte * depart
	combattant.montrer(c, arrivee, false, null, null, METRES_PAR_CASE)
	var tenue: Basis = (combattant.get("_montage") as Node3D).global_basis
	combattant.suivre(coque, g)
	var trajet := combattant.trajet_en_cours()
	combattant.suivre(coque, g)
	_verifier(trajet != null and combattant.trajet_en_cours() == trajet, "un second effet du même porteur pendant le même glissement ne relance rien")

	if not await _attendre(func() -> bool: return g.get_total_elapsed_time() >= 0.4 * Combattant.DUREE_DEPLACEMENT_S, "la mi-course du glissement"):
		return
	var w := g.get_total_elapsed_time() / Combattant.DUREE_DEPLACEMENT_S
	var a_mi := coque.transform
	_verifier(w < 1.0 and a_mi.is_equal_approx(t0.interpolate_with(t1, w)), "à mi-glissement (%.2f) la coque est à T(t) : %s, attendu %s" % [w, a_mi, t0.interpolate_with(t1, w)])
	_verifier(a_mi.origin.distance_to(t0.origin) > EPSILON and a_mi.origin.distance_to(t1.origin) > EPSILON, "à mi-glissement la coque est entre T0 et T1")
	var mi := a_mi * t0.affine_inverse()
	_verifier(combattant.position.distance_to(mi * depart) < EPSILON, "le combattant emporté à T(t)·T0⁻¹·départ : %s, attendu %s" % [combattant.position, mi * depart])
	_verifier(decor.transform.origin.distance_to((mi * d0).origin) < EPSILON, "le décor emporté à T(t)·T0⁻¹·départ : %s, attendu %s" % [decor.transform.origin, (mi * d0).origin])
	_verifier(volume.get("_coques")[NAVIRE] == bordee, "pendant le glissement, la mer garde son bord")

	if not await _attendre(func() -> bool: return (modeles.get("_tweens") as Dictionary).is_empty() and not combattant.se_deplace(), "la fin du glissement"):
		return
	_verifier(coque.transform.is_equal_approx(t1), "à l'arrivée la coque est à T1")
	_verifier(combattant.position.distance_to(arrivee) < EPSILON, "à l'arrivée le combattant est sur sa case : %s, attendu %s" % [combattant.position, arrivee])
	var tourne := porte.basis.orthonormalized() * tenue
	_verifier(combattant.basis.is_equal_approx(Basis.IDENTITY) and (combattant.get("_montage") as Node3D).global_basis.is_equal_approx(tourne), "à l'arrivée le combattant n'a de tour que celui de son modèle, du virage une fois : %s, attendu %s" % [(combattant.get("_montage") as Node3D).global_basis, tourne])
	_verifier(decor.transform.origin.distance_to((porte * d0).origin) < EPSILON, "à l'arrivée le décor est à sa pose servie : %s, attendu %s" % [decor.transform.origin, (porte * d0).origin])
	_verifier(coque.get_children().all(func(n: Node) -> bool: return not n is RemoteTransform3D), "à l'arrivée la coque ne porte plus rien")
	_verifier(volume.get("_coques")[NAVIRE] != bordee, "à l'arrivée la mer est rebordée par la coque")
	print("[navire-en-route] mi-glissement à %.2f, coque de %s à %s" % [w, t0.origin, t1.origin])


## `pret` attendu au plus `IMAGES_D_ATTENTE` images ; rend s'il l'est, la faute `quoi` dite sinon.
func _attendre(pret: Callable, quoi: String) -> bool:
	for i in IMAGES_D_ATTENTE:
		if pret.call():
			return true
		await process_frame
	_verifier(pret.call(), "%s attendu en vain" % quoi)
	return pret.call()


func _verifier(vrai: bool, faute: String) -> void:
	if not vrai:
		_fautes.append(faute)
