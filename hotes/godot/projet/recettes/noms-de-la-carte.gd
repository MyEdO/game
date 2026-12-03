## LES NOMS DE LA CARTE DU MONDE (#5644) : le plan de la carte de `commerce-fluvial` (27 lieux), tel que la sonde le
## fige (`hotes/godot/recettes/ecran.ts`, sa vue `TITRE` sous `VUES`), posé par `Plan` (`projet/scripts/plan.gd`) à
## chaque taille de `TAILLES`, sa zone montrant les points : chaque nom au coin que le noyau donne, et aucun rectangle
## de nom posé (`Plan.rectangles_des_noms`, son ruban ou son texte et ses lignes, mesurés sur la police rendue) n'en
## coupe un autre ni la marque d'un lieu (`Plan._marque`, son symbole ou son rond).
extends SceneTree

const RECETTE_AUTONOME := true
const VUES := "res://recettes/vues/ecran.json"
const TITRE := "carte du monde de commerce-fluvial, chaque nom au coin que le noyau pose"
const PLAN := "res://composants/plan.tscn"
## Les tailles du plan essayées : petite fenêtre, le corps de la fenêtre de référence, grand écran.
const TAILLES := [Vector2(800, 500), Vector2(1230, 520), Vector2(1900, 1000)]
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
			var marque: Rect2 = plan._marque(p)
			for rectangle in rectangles:
				if rectangle.intersects(marque):
					sur_une_marque += 1
					_fautes.append("%s : un nom %s coupe la marque de %s %s" % [taille, rectangle, p.id, marque])
		print("[noms-de-la-carte] %s : %d noms, %d paires qui se coupent, %d sur une marque" % [taille, rectangles.size(), coupes, sur_une_marque])
	plan.queue_free()
	await process_frame
	for faute in _fautes:
		push_error("[noms-de-la-carte] ", faute)
	quit(1 if not _fautes.is_empty() else 0)


func _verifier(vrai: bool, message: String) -> void:
	if not vrai:
		_fautes.append(message)
