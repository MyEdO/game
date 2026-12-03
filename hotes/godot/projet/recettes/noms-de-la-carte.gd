## LES NOMS DE LA CARTE DU MONDE (#5644) : le plan de la carte de `commerce-fluvial` (27 lieux), tel que la sonde le
## fige (`hotes/godot/recettes/ecran.ts`, sa vue `TITRE` sous `VUES`), posé par `Plan` (`projet/scripts/plan.gd`) à
## chaque taille de `TAILLES`, sa zone montrant les points : chaque nom au coin que le noyau donne, et aucun rectangle
## de nom posé (`Plan.rectangles_des_noms`, son ruban ou son texte et ses lignes, mesurés sur la police rendue) n'en
## coupe un autre ni la marque d'un lieu nommé (`Plan._marque`, son symbole ou son rond ; le symbole réduit d'un lieu
## sans nom passe sous les noms, #5728), et aucun nom en cartouche ne
## dépasse son ruban (`Plan._noms_poses`, le texte mesuré à son corps) ; la boîte que le plan porte (`ecran`) posée, elle
## est sa taille minimale.
extends SceneTree

const RECETTE_AUTONOME := true
const VUES := "res://recettes/vues/ecran.json"
const TITRE := "carte du monde de commerce-fluvial, chaque nom au coin que le noyau pose"
const PLAN := "res://composants/plan.tscn"
## Les tailles du plan essayées : un panneau, le panneau de la carte à la vue `bureau`, petite fenêtre, grand écran.
const TAILLES := [Vector2(380, 264), Vector2(793, 463), Vector2(800, 500), Vector2(1900, 1000)]
## Les champs du `Plan` que ses liaisons posent, par propriété du contrôle.
const CHAMPS := {points = "points", traits = "traits", symbole = "symbole", decor = "decor", cotes_du_cadre = "cadre", emprise = "emprise", noms = "noms"}

var _fautes: Array[String] = []


func _initialize() -> void:
	_recetter.call_deferred()


func _recetter() -> void:
	var vues: Variant = JSON.parse_string(FileAccess.get_file_as_string(VUES))
	var element: Variant = null
	for vue in vues if vues is Array else []:
		if vue.nom == TITRE:
			for e in vue.zones["fenetre.corps"]:
				if e.id == "carte/plan":
					element = e
	if element == null:
		push_error("[noms-de-la-carte] %s : aucune vue « %s » qui porte carte/plan" % [VUES, TITRE])
		quit(2)
		return
	var nommes := 0
	for p in element.points:
		if p.get("etiquette") != null:
			nommes += 1
	_verifier(nommes > 0, "des noms posés : %d sur %d lieux" % [nommes, element.points.size()])
	var plan: Plan = load(PLAN).instantiate()
	plan.set_meta(Zone.META, Zone.cle(element))
	root.add_child(plan)
	for propriete in CHAMPS:
		plan.set(propriete, element[CHAMPS[propriete]])
	(plan.get_node("Zone") as Zone).montrer(element.points)
	for taille in TAILLES:
		plan.size = taille
		await process_frame
		var rectangles := plan.rectangles_des_noms()
		_verifier(rectangles.size() == nommes, "%s : %d noms posés, %d attendus" % [taille, rectangles.size(), nommes])
		var coupes := 0
		for i in rectangles.size():
			for j in i:
				if rectangles[i].intersects(rectangles[j]):
					coupes += 1
					_fautes.append("%s : le nom %s coupe le nom %s" % [taille, rectangles[i], rectangles[j]])
		var sur_une_marque := 0
		for p in element.points:
			if p.get("etiquette") == null:
				continue
			var marque: Rect2 = plan._marque(p)
			for rectangle in rectangles:
				if rectangle.intersects(marque):
					sur_une_marque += 1
					_fautes.append("%s : un nom %s coupe la marque de %s %s" % [taille, rectangle, p.id, marque])
		var hors_du_ruban := 0
		for pose in plan._noms_poses():
			if pose.ruban == null:
				continue
			var nom: Dictionary = pose.textes[0]
			var debut: float = nom.origine.x
			var fin: float = debut + nom.police.get_string_size(nom.texte, HORIZONTAL_ALIGNMENT_LEFT, -1, nom.corps).x
			if debut < pose.ruban.position.x or fin > pose.ruban.end.x:
				hors_du_ruban += 1
				_fautes.append("%s : « %s » (%.1f à %.1f) dépasse son ruban %s" % [taille, nom.texte, debut, fin, pose.ruban])
		print("[noms-de-la-carte] %s : %d noms, %d paires qui se coupent, %d sur une marque, %d hors de son ruban" % [taille, rectangles.size(), coupes, sur_une_marque, hors_du_ruban])
	plan.ecran = element.ecran
	_verifier(plan.custom_minimum_size == Vector2(element.ecran.largeur, element.ecran.hauteur), "la taille minimale du plan %s n'est pas sa boîte %s" % [plan.custom_minimum_size, element.ecran])
	plan.queue_free()
	await process_frame
	for faute in _fautes:
		push_error("[noms-de-la-carte] ", faute)
	quit(1 if not _fautes.is_empty() else 0)


func _verifier(vrai: bool, message: String) -> void:
	if not vrai:
		_fautes.append(message)
