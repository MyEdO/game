## LES NOMS DE LA CARTE DU MONDE (#5644, #5708) : le plan de la carte de `commerce-fluvial` (27 lieux) et celui de la
## carte sous son décor et ses armes, tels que la sonde les fige (`hotes/godot/recettes/ecran.ts`, leurs vues `TITRES`
## sous `VUES`), chacun posé par `Plan` (`projet/scripts/plan.gd`) à
## chaque taille de `TAILLES` et à chacun de ses niveaux de zoom (`Plan.niveaux`, `Plan.niveau`), sa zone montrant les
## points : chaque nom au coin que le noyau donne à ce niveau, et aucun rectangle de nom posé
## (`Plan.rectangles_des_noms`, son ruban ou son texte, mesurés sur la police rendue) n'en coupe un autre, ni la marque
## d'un lieu nommé (`Plan._marque`, son symbole ou son rond, et ses armes, `Plan._armes` ; le symbole réduit d'un lieu
## sans nom passe sous les noms, #5728), ni un tronçon du tracé d'une route (`Plan.traits`, `Plan._trace`, #7300), et aucun nom en cartouche ne dépasse son ruban (`Plan._noms_poses`,
## le texte mesuré à son corps) ; la boîte que le plan porte (`ecran`) posée, elle est sa taille minimale.
extends SceneTree

const RECETTE_AUTONOME := true
const VUES := "res://recettes/vues/ecran.json"
const TITRES := ["carte du monde de commerce-fluvial, chaque nom au coin que le noyau pose", "carte du monde sous son décor et ses armes"]
const PLAN := "res://composants/plan.tscn"
## Les tailles du plan essayées : un panneau, le panneau de la carte à la vue `bureau`, petite fenêtre, grand écran.
const TAILLES := [Vector2(380, 264), Vector2(793, 463), Vector2(800, 500), Vector2(1900, 1000)]
## Les champs du `Plan` que ses liaisons posent, par propriété du contrôle.
const CHAMPS := {points = "points", traits = "traits", symbole = "symbole", decor = "decor", cotes_du_cadre = "cadre", emprise = "emprise", noms = "noms", niveaux = "niveaux", pions = "pions"}

## L'écart, en pixels, que l'arrondi du nom rendu laisse entre lui et une marque que le noyau lui fait toucher.
const ARRONDI := 0.5

var _fautes: Array[String] = []


func _initialize() -> void:
	_recetter.call_deferred()


func _recetter() -> void:
	var vues: Variant = JSON.parse_string(FileAccess.get_file_as_string(VUES))
	for titre in TITRES:
		var element: Variant = null
		for vue in vues if vues is Array else []:
			if vue.nom == titre:
				for e in vue.zones["fenetre.corps"]:
					if e.id == "carte/plan":
						element = e
		if element == null:
			push_error("[noms-de-la-carte] %s : aucune vue « %s » qui porte carte/plan" % [VUES, titre])
			quit(2)
			return
		await _recetter_le_plan(element)
	for faute in _fautes:
		push_error("[noms-de-la-carte] ", faute)
	quit(1 if not _fautes.is_empty() else 0)


## Le plan de l'élément `element` à chaque taille de `TAILLES` et à chacun de ses niveaux.
func _recetter_le_plan(element: Dictionary) -> void:
	_verifier(element.niveaux.size() > 1, "la carte du monde se zoome : niveaux %s" % [element.niveaux])
	var plan: Plan = load(PLAN).instantiate()
	plan.set_meta(Zone.META, Zone.cle(element))
	root.add_child(plan)
	for propriete in CHAMPS:
		plan.set(propriete, element[CHAMPS[propriete]])
	(plan.get_node("Zone") as Zone).montrer(element.points)
	for taille in TAILLES:
		for niveau in element.niveaux.size():
			plan.size = taille
			plan.niveau = niveau
			await process_frame
			_recetter_le_niveau(plan, element, "%s z=%s" % [taille, element.niveaux[niveau]])
	plan.ecran = element.ecran
	_verifier(plan.custom_minimum_size == Vector2(element.ecran.largeur, element.ecran.hauteur), "la taille minimale du plan %s n'est pas sa boîte %s" % [plan.custom_minimum_size, element.ecran])
	plan.queue_free()
	await process_frame


## Les noms du plan `plan` au niveau qu'il montre, `taille` le nommant aux fautes.
func _recetter_le_niveau(plan: Plan, element: Dictionary, taille: String) -> void:
	var nommes := 0
	for p in element.points:
		if p.auNiveau[plan.niveau].etiquette != null:
			nommes += 1
	_verifier(nommes > 0, "%s : des noms posés : %d sur %d lieux" % [taille, nommes, element.points.size()])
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
		if p.auNiveau[plan.niveau].etiquette == null:
			continue
		var marques: Array = [plan._marque(p)]
		marques.append_array(plan._armes(p).values())
		for marque in marques:
			for rectangle in rectangles:
				if rectangle.grow(-ARRONDI).intersects(marque):
					sur_une_marque += 1
					_fautes.append("%s : un nom %s coupe la marque de %s %s" % [taille, rectangle, p.id, marque])
	var hors_du_ruban := 0
	for pose in plan._noms_poses():
		if pose.ruban == null:
			continue
		var nom: Dictionary = pose.texte
		var debut: float = nom.origine.x
		var fin: float = debut + nom.police.get_string_size(nom.texte, HORIZONTAL_ALIGNMENT_LEFT, -1, nom.corps).x
		if debut < pose.ruban.position.x or fin > pose.ruban.end.x:
			hors_du_ruban += 1
			_fautes.append("%s : « %s » (%.1f à %.1f) dépasse son ruban %s" % [taille, nom.texte, debut, fin, pose.ruban])
	var sur_une_route := 0
	for t in element.traits:
		var sommets: PackedVector2Array = plan._trace(t)
		for rectangle in rectangles:
			for i in sommets.size() - 1:
				if _coupe_le_trait(rectangle, sommets[i], sommets[i + 1]):
					sur_une_route += 1
					_fautes.append("%s : un nom %s coupe la route %s" % [taille, rectangle, t.id])
					break
	print("[noms-de-la-carte] %s : %d noms, %d paires qui se coupent, %d sur une marque, %d sur une route, %d hors de son ruban" % [taille, rectangles.size(), coupes, sur_une_marque, sur_une_route, hors_du_ruban])


## Le rectangle `r` et le trait de `a` à `b` se coupent-ils : un bout dans le rectangle, ou le trait qui croise l'un de
## ses côtés.
static func _coupe_le_trait(r: Rect2, a: Vector2, b: Vector2) -> bool:
	if r.has_point(a) or r.has_point(b):
		return true
	var coins := [r.position, Vector2(r.end.x, r.position.y), r.end, Vector2(r.position.x, r.end.y)]
	for i in 4:
		if Geometry2D.segment_intersects_segment(a, b, coins[i], coins[(i + 1) % 4]) != null:
			return true
	return false


func _verifier(vrai: bool, message: String) -> void:
	if not vrai:
		_fautes.append(message)
