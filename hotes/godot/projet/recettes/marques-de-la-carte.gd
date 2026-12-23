## LES MARQUES ET LE ZOOM DE LA CARTE DU MONDE (#5638, #5985, #5708) : le plan de la carte du voyage sous son décor et
## ses armes, tel que la sonde le fige (`hotes/godot/recettes/ecran.ts`, sa vue `TITRE` sous `VUES`), posé par `Plan`
## (`projet/scripts/plan.gd`) à la taille du panneau de la carte : l'emblème de chaque lieu qui en porte un se trace
## (`Dessin.embleme`), la teinte du tenant de chaque lieu tenu est un jeton des teintes de la carte, l'écu de chaque pion
## tient dans le plan et dit au survol le nom de sa compagnie ; la flèche d'un point à `sortie` posé au bord, droite ou
## oblique (`_fleche_de_la_sortie`, #7024), a sa pointe sur ce point et son trait dans le plan ; la molette autour d'un point rapproche d'un niveau, la
## fenêtre réduite du facteur du niveau et le point pointé gardé sous le pointeur, les marques gardant leur taille à
## l'écran ; le glissé déplace la fenêtre de ce que le pointeur a parcouru ; éloigner au-delà du premier niveau rend
## l'emprise entière. Chaque geste passe par l'entrée du plan (`_gui_input`), sans `pointeur`.
extends SceneTree

const RECETTE_AUTONOME := true
const VUES := "res://recettes/vues/ecran.json"
const TITRE := "carte du monde sous son décor et ses armes"
const PLAN := "res://composants/plan.tscn"
## Le panneau de la carte à la vue `bureau` (`ECRAN_DE_LA_CARTE_DU_MONDE`).
const TAILLE := Vector2(793, 463)
## Les champs du `Plan` que ses liaisons posent, par propriété du contrôle.
const CHAMPS := {points = "points", traits = "traits", symbole = "symbole", decor = "decor", cotes_du_cadre = "cadre", emprise = "emprise", noms = "noms", niveaux = "niveaux", pions = "pions"}
const ECART := 0.001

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
		push_error("[marques-de-la-carte] %s : aucune vue « %s » qui porte carte/plan" % [VUES, TITRE])
		quit(2)
		return
	var plan: Plan = load(PLAN).instantiate()
	plan.set_meta(Zone.META, Zone.cle(element))
	root.add_child(plan)
	for propriete in CHAMPS:
		plan.set(propriete, element[CHAMPS[propriete]])
	(plan.get_node("Zone") as Zone).montrer(element.points)
	plan.size = TAILLE
	await process_frame
	_recetter_les_armes(element)
	_recetter_les_pions(plan, element)
	_recetter_les_sorties(plan)
	await _recetter_le_zoom(plan, element)
	plan.queue_free()
	await process_frame
	for faute in _fautes:
		push_error("[marques-de-la-carte] ", faute)
	quit(1 if not _fautes.is_empty() else 0)


func _recetter_les_armes(element: Dictionary) -> void:
	var teintes: Dictionary = Dessin.famille_du_catalogue("motif").teintes
	var armes := 0
	var tenus := 0
	for p in element.points:
		if p.has("embleme"):
			armes += 1
			var embleme := Dessin.embleme(p.embleme, 24.0)
			_verifier(embleme != null and embleme.get_width() == 24, "%s : l'emblème %s ne se trace pas à 24 px" % [p.id, p.embleme])
		if p.has("tenant"):
			tenus += 1
			_verifier(teintes.has(p.tenant) or p.tenant.is_valid_html_color(), "%s : la teinte de son tenant %s n'est ni une couleur ni une teinte de la carte" % [p.id, p.tenant])
	_verifier(armes > 0 and tenus > 0, "des armes et des lieux tenus : %d emblèmes, %d tenants" % [armes, tenus])
	print("[marques-de-la-carte] %d emblèmes de lieu, %d lieux tenus" % [armes, tenus])


func _recetter_les_pions(plan: Plan, element: Dictionary) -> void:
	_verifier(element.pions.size() > 0, "au moins le pion de la compagnie du groupe")
	var cadre := Rect2(Vector2.ZERO, plan.size)
	for pion in element.pions:
		var ecu := plan._ecu_du_pion(pion)
		_verifier(cadre.encloses(ecu), "le pion de %s %s hors du plan %s" % [pion.id, ecu, cadre])
		_verifier(plan._get_tooltip(ecu.get_center()) == pion.nom, "le survol du pion de %s ne dit pas « %s »" % [pion.id, pion.nom])
	print("[marques-de-la-carte] %d pions" % element.pions.size())


func _recetter_les_sorties(plan: Plan) -> void:
	var cadre := Rect2(Vector2.ZERO, plan.size).grow(ECART)
	var sorties := {
		droite = [Vector2(plan.size.x, plan.size.y / 2.0), {dx = 1.0, dy = 0.0}],
		oblique = [Vector2(plan.size.x * 0.3, plan.size.y), {dx = 0.6, dy = 0.8}],
	}
	for nom in sorties:
		var vers: Vector2 = sorties[nom][0]
		var fleche := plan._fleche_de_la_sortie({id = nom, ton = "", sortie = sorties[nom][1]}, vers)
		_verifier(fleche[0].distance_to(vers) < ECART, "la sortie %s : sa pointe %s n'est pas sur le point %s" % [nom, fleche[0], vers])
		_verifier(cadre.has_point(fleche[0]) and cadre.has_point(fleche[3]), "la sortie %s : son trait %s → %s hors du plan %s" % [nom, fleche[3], fleche[0], cadre])
		print("[marques-de-la-carte] sortie %s : pointe %s, trait depuis %s, ailes %s et %s %s" % [nom, fleche[0], fleche[3], fleche[1], fleche[2], "dans le plan" if cadre.has_point(fleche[1]) and cadre.has_point(fleche[2]) else "débordant du plan"])


func _recetter_le_zoom(plan: Plan, element: Dictionary) -> void:
	_verifier(element.niveaux.size() > 1, "la carte du monde se zoome : niveaux %s" % [element.niveaux])
	var milieu := plan.size / 2.0
	var avant := plan._fenetre()
	var pointe := milieu + Vector2(60, 40)
	var sous := plan._sous(pointe, 1.0)
	var symbole := _marque_entiere(plan, element)
	var pion := plan._largeur_du_pion(element.pions[0])
	plan._gui_input(_molette(pointe, MOUSE_BUTTON_WHEEL_UP))
	await process_frame
	var apres := plan._fenetre()
	var z := float(element.niveaux[1]) / float(element.niveaux[0])
	_verifier(plan.niveau == 1, "la molette rapproche d'un niveau : niveau %d" % plan.niveau)
	_verifier(absf(apres.largeur * z - avant.largeur) < ECART, "la fenêtre réduite du facteur du niveau : %.4f puis %.4f" % [avant.largeur, apres.largeur])
	_verifier(plan._sous(pointe, 1.0).distance_to(sous) < ECART, "le point pointé reste sous le pointeur : %s puis %s" % [sous, plan._sous(pointe, 1.0)])
	_verifier(absf(_marque_entiere(plan, element) - symbole) < 0.5, "le symbole garde sa taille à l'écran : %.1f puis %.1f" % [symbole, _marque_entiere(plan, element)])
	_verifier(absf(plan._largeur_du_pion(element.pions[0]) - pion) < 0.5, "le pion garde sa taille à l'écran : %.1f puis %.1f" % [pion, plan._largeur_du_pion(element.pions[0])])
	var depart := plan._fenetre()
	plan._gui_input(_bouton(milieu, true))
	plan._gui_input(_glisse(milieu + Vector2(-50, 0)))
	plan._gui_input(_bouton(milieu + Vector2(-50, 0), false))
	await process_frame
	var glissee := plan._fenetre()
	var bord: float = float(element.emprise.x) + float(element.emprise.largeur) - glissee.largeur
	var attendu := clampf(depart.x + 50.0 / plan._echelle().x, float(element.emprise.x), bord)
	_verifier(absf(glissee.x - attendu) < ECART, "le glissé déplace la fenêtre de ce que le pointeur a parcouru, bornée à l'emprise : %.4f, %.4f attendu" % [glissee.x, attendu])
	for _pas in element.niveaux.size():
		plan._gui_input(_molette(milieu, MOUSE_BUTTON_WHEEL_DOWN))
	await process_frame
	var entiere := plan._fenetre()
	_verifier(plan.niveau == 0 and absf(entiere.x - float(element.emprise.x)) < ECART and absf(entiere.largeur - float(element.emprise.largeur)) < ECART,
			"éloigner au-delà du premier niveau rend l'emprise entière : niveau %d, %s" % [plan.niveau, entiere])
	print("[marques-de-la-carte] zoom %s, fenêtre %.4f puis %.4f" % [element.niveaux, avant.largeur, apres.largeur])


## La largeur à l'écran du symbole du premier lieu montré entier aux deux premiers niveaux.
func _marque_entiere(plan: Plan, element: Dictionary) -> float:
	for p in element.points:
		if p.has("symbole") and p.auNiveau[0].echelle == 1.0 and p.auNiveau[1].echelle == 1.0:
			return plan._marque(p).size.x
	return 0.0


func _molette(ou: Vector2, bouton: MouseButton) -> InputEventMouseButton:
	var e := InputEventMouseButton.new()
	e.button_index = bouton
	e.pressed = true
	e.position = ou
	return e


func _bouton(ou: Vector2, presse: bool) -> InputEventMouseButton:
	var e := InputEventMouseButton.new()
	e.button_index = MOUSE_BUTTON_LEFT
	e.pressed = presse
	e.position = ou
	return e


func _glisse(ou: Vector2) -> InputEventMouseMotion:
	var e := InputEventMouseMotion.new()
	e.position = ou
	return e


func _verifier(vrai: bool, message: String) -> void:
	if not vrai:
		_fautes.append(message)
