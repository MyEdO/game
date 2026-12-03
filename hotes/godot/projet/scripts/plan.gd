## Le plan d'un élément `plan` (#3534, `src/hote/elements.ts`) : chaque trait d'un point à l'autre et chaque point à sa
## position dans le contrôle (`MiseEnPage.point_du_plan`), sur un cadre 0..1 qui garde son `rapport` (centré dans le
## contrôle, `MiseEnPage.taille_du_cadre_du_plan`) ou, sans lui, remplit le contrôle hors de sa marge ; chacun à la
## couleur de son ton (`font_color` de la variation du thème qui porte ce nom), à l'épaisseur du thème (`epaisseur` de `Plan`) et au rayon de son ton (`rayon` de la
## variation du ton quand elle en porte un, sinon celui de `Plan`) ; un point qui nomme un `symbole` se trace par ce
## dessin de la famille `motif` (`Dessin.trace`), centré sur sa position et large de la fraction `symbole` du plan, bornée par le bas
## (`MiseEnPage.cote_du_symbole`), au lieu de son rond. Sous chaque point, sous son symbole s'il en a un, son composant
## (`point`), que la zone imbriquée du plan dessine, posé par `MiseEnPage.sous_le_point` ; celui d'un point à `bandeau`
## (le rang du cartouche de son nom, `ville` ou `capitale`) se nomme sur le ruban du thème de portée
## `art/bandeau_du_lieu.tres`, posé sur son `Nom` (ou sur lui, quand il est lui-même le nom). Sous les traits et les
## points, le `decor` de la carte (`DecorDuPlan`, `src/noyau/decorDeCarte.ts`, #5630), tel que le noyau le compose : ses
## fragments (aplats puis tracés) tracés ensemble au cadre de la famille `decor` (`Dessin.tracer`) sur le cadre 0..1 du
## plan, puis chaque pose, du haut vers le bas, au dessin de son `symbole` de la famille `motif` (`Dessin.trace`), centrée
## sur sa position, à la taille d'un symbole fois son `echelle`, en miroir à `miroir`. Sur le décor, à l'éditeur,
## l'élément sélectionné cerné (`surligne`, un fragment au même cadre, `Dessin.tracer`), et au-dessus des traits et des
## points, l'esquisse en cours (`esquisse`, `EsquisseDuPlan`) : ses points reliés dans l'ordre, chacun en rond, au
## jeton `or_eclat` de `Dessin`, sauf celui où l'appui la clôt (le premier d'une étendue, le dernier d'un tracé), au ton
## `alerte`. À l'éditeur, le calque de référence de la carte (`poser_le_calque`) : sa planche tendue sur ses quatre
## coins du cadre, à son opacité, sous le décor s'il passe dessous, par-dessus tout, composants compris, s'il passe dessus.
## `points`, `traits`, `symbole`, `decor`, `esquisse`, `surligne`, `unites` et `rapport` se posent par une `Liaison`.
class_name Plan
extends Container

## @contrat Éditeur
## Un plan dont le composant nomme un `pointeur` (`projet/scripts/plan.gd`, `pointeur = &"edition"` au composant
## `projet/composants/planDeLEditeur.tscn`, la forme du `Plan` de la zone `editeur.carte`) joue le bouton gauche sur
## son cadre, par sa zone imbriquée (`Zone.geste`) que la zone de l'écran relaie, en `{ <pointeur>: { geste: 'appui' |
## 'glisse' | 'relache', point: { case: { x, y }, f: { x, y } } } }` : `f`, le point `(u, v)` du cadre 0..1 du plan
## multiplié par les `unites` du `Plan` (`UNITES_DU_PLAN_DE_CARTE`), hors du cadre compris, `case`, sa partie entière ; l'appui au point
## appuyé, un glissé à chaque case nouvelle sous le bouton tenu, le relâché toujours, au point relâché, sur le plan ou
## hors de lui. Sans `pointeur`, le plan ne joue rien de son pointeur.

@export var points: Array = []:
	set(valeur):
		points = valeur
		queue_redraw()
		queue_sort()
@export var traits: Array = []:
	set(valeur):
		traits = valeur
		queue_redraw()
## Le décor de la carte (champ `decor` du `Plan`) : `fragments` et `poses`.
@export var decor: Dictionary = {}:
	set(valeur):
		decor = valeur
		queue_redraw()
## L'esquisse du décor en cours (champ `esquisse` du `Plan`) : `outil`, `motif` et `points` ; `null` sans esquisse.
var esquisse: Variant = null:
	set(valeur):
		esquisse = valeur
		queue_redraw()
## L'élément du décor sélectionné cerné (champ `surligne` du `Plan`), fragment au cadre de la famille `decor` ; vide sans
## sélection.
@export var surligne := "":
	set(valeur):
		surligne = valeur
		queue_redraw()
## La clé de l'intention que joue le pointeur sur le plan ; vide, il n'en joue aucune.
@export var pointeur: StringName = &""
## Ce que vaut le côté du cadre au pointeur (champ `unites` du `Plan`, `src/hote/elements.ts`).
@export var unites := 0.0
## La largeur sur la hauteur du cadre (champ `rapport` du `Plan`) ; `0`, son `null` : le cadre remplit le contrôle.
@export var rapport := 0.0:
	set(valeur):
		rapport = valeur
		queue_redraw()
		queue_sort()
## La largeur d'un symbole, en fraction de la largeur du cadre du plan (champ `symbole` du `Plan`).
@export var symbole := 0.0:
	set(valeur):
		symbole = valeur
		queue_redraw()
		queue_sort()

const FAMILLE_DES_SYMBOLES := "motif"
const FAMILLE_DU_DECOR := "decor"
const BANDEAU := preload("res://art/bandeau_du_lieu.tres")
## Le rang de dessin du calque passé dessus, après celui de tout composant du plan.
const APRES_LES_COMPOSANTS := 1048576

## La case du cadre sous le bouton tenu, `null` relâché.
var _tenu: Variant = null
## Le calque de référence posé (`poser_le_calque`), `null` sans lui, et sa planche.
var _calque: Variant = null
var _planche: Texture2D
## Le dessin du calque, enfant du plan : derrière lui (sous son décor) ou après ses composants (`APRES_LES_COMPOSANTS`).
var _dessin_du_calque := RID()
## Les tracés au cadre du plan (`_au_cadre`), par rôle (`fragments`, `surligne`) : le fragment, la taille du cadre et
## la texture de son dernier tracé.
var _traces_au_cadre := {}


func _notification(quoi: int) -> void:
	if quoi == NOTIFICATION_PREDELETE and _dessin_du_calque.is_valid():
		RenderingServer.free_rid(_dessin_du_calque)
	elif quoi == NOTIFICATION_SORT_CHILDREN:
		var composants := {}
		for enfant in get_children():
			if enfant.has_meta(Zone.META):
				composants[enfant.get_meta(Zone.META)] = enfant
		for p in points:
			var composant: Control = composants[Zone.cle(p)]
			if p.get("bandeau", "") != "":
				(composant if composant is Label else composant.find_child("Nom", true, false) as Control).theme = BANDEAU
			var taille := composant.get_combined_minimum_size()
			var centre := MiseEnPage.point_du_plan(size, float(p.x), float(p.y), rapport)
			var rayon := MiseEnPage.rayon_du_symbole(_cadre_du_plan().size.x, symbole, _famille().largeur, _famille().hauteur) if p.has("symbole") else float(_rayon(p.ton))
			fit_child_in_rect(composant, Rect2(MiseEnPage.sous_le_point(centre, rayon, taille.x, taille.y, size.x, size.y), taille))


func _draw() -> void:
	var places := {}
	for p in points:
		places[p.id] = MiseEnPage.point_du_plan(size, float(p.x), float(p.y), rapport)
	_dessiner_le_calque()
	_dessiner_le_decor()
	if surligne != "":
		draw_texture_rect(_au_cadre("surligne", surligne), _cadre_du_plan(), false)
	for t in traits:
		draw_line(places[t.de], places[t.vers], _couleur(t.ton), get_theme_constant(&"epaisseur", &"Plan"), true)
	for p in points:
		if p.has("symbole"):
			var famille := _famille()
			var cote := MiseEnPage.cote_du_symbole(_cadre_du_plan().size.x, symbole, famille.largeur, famille.hauteur)
			var rect := Rect2(MiseEnPage.coin_du_centre(places[p.id], cote.x, cote.y), cote)
			draw_texture_rect(Dessin.trace(FAMILLE_DES_SYMBOLES, [p.symbole], MiseEnPage.echelle_de_dessin(cote.x, cote.y, famille.largeur, famille.hauteur)), rect, false)
		else:
			draw_circle(places[p.id], _rayon(p.ton), _couleur(p.ton), true, -1.0, true)
	if esquisse != null:
		_dessiner_l_esquisse()


## L'esquisse en cours : ses points reliés dans l'ordre, puis chacun en rond, celui qui la clôt au ton `alerte`.
func _dessiner_l_esquisse() -> void:
	var les_points := PackedVector2Array()
	for p in esquisse.points:
		les_points.append(MiseEnPage.point_du_plan(size, float(p.x), float(p.y), rapport))
	var couleur := get_theme_color(&"or_eclat", Dessin.TYPE)
	var precedent: Variant = null
	for point in les_points:
		if precedent != null:
			draw_line(precedent, point, couleur, get_theme_constant(&"epaisseur", &"Plan"), true)
		precedent = point
	var clot: Vector2 = les_points[0] if esquisse.outil == "etendue" else les_points[-1]
	for point in les_points:
		draw_circle(point, _rayon("neutre"), _couleur("alerte") if point == clot else couleur, true, -1.0, true)


## Le décor sous les traits : ses fragments sur le cadre 0..1 du plan, puis ses poses.
func _dessiner_le_decor() -> void:
	if decor.is_empty():
		return
	var fragments: Array = decor.fragments
	if not fragments.is_empty():
		draw_texture_rect(_au_cadre("fragments", "".join(fragments)), _cadre_du_plan(), false)
	var symboles := _famille()
	var cote := MiseEnPage.cote_du_symbole(_cadre_du_plan().size.x, symbole, symboles.largeur, symboles.hauteur)
	var echelle := MiseEnPage.echelle_de_dessin(cote.x, cote.y, symboles.largeur, symboles.hauteur)
	for pose in decor.poses:
		var taille := MiseEnPage.taille_de_la_pose(cote, float(pose.echelle))
		var rect := Rect2(MiseEnPage.coin_du_centre(MiseEnPage.point_du_plan(size, float(pose.x), float(pose.y), rapport), taille.x, taille.y), taille)
		if pose.miroir:
			rect = Rect2(rect.end.x, rect.position.y, -rect.size.x, rect.size.y)
		draw_texture_rect(Dessin.trace(FAMILLE_DES_SYMBOLES, [pose.symbole], echelle), rect, false)


## Le cadre 0..1 du plan dans le contrôle.
func _cadre_du_plan() -> Rect2:
	return Rect2(MiseEnPage.coin_du_cadre_du_plan(size, rapport), MiseEnPage.taille_du_cadre_du_plan(size, rapport))


## Le fragment `svg` de la famille `decor` tracé (`Dessin.tracer`) à la taille du cadre du plan, retracé seulement quand
## le fragment ou la taille du rôle `role` change.
func _au_cadre(role: String, svg: String) -> ImageTexture:
	var cadre_du_plan := _cadre_du_plan()
	var trace: Array = _traces_au_cadre.get(role, ["", Vector2.ZERO, null])
	if trace[0] != svg or trace[1] != cadre_du_plan.size:
		var famille := Dessin.famille_du_catalogue(FAMILLE_DU_DECOR)
		trace = [svg, cadre_du_plan.size, Dessin.tracer(famille, svg, MiseEnPage.echelle_de_dessin(cadre_du_plan.size.x, cadre_du_plan.size.y, famille.largeur, famille.hauteur))]
		_traces_au_cadre[role] = trace
	return trace[2]


## La famille des dessins des symboles, au catalogue (`Dessin.famille_du_catalogue`).
func _famille() -> Dictionary:
	return Dessin.famille_du_catalogue(FAMILLE_DES_SYMBOLES)


## La couleur du ton `ton` : celle du texte de sa variation du thème.
func _couleur(ton: String) -> Color:
	return get_theme_color(&"font_color", StringName(ton) if ton != "neutre" else &"Label")


## Le rayon d'un point de ton `ton` : celui de la variation du thème qui porte ce nom, sinon celui de `Plan`.
func _rayon(ton: String) -> int:
	return get_theme_constant(&"rayon", StringName(ton)) if has_theme_constant(&"rayon", StringName(ton)) else get_theme_constant(&"rayon", &"Plan")


func _gui_input(event: InputEvent) -> void:
	if pointeur == &"":
		return
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		if event.pressed:
			_tenu = point_sous(event.position).case
			_jouer("appui", event.position)
		elif _tenu != null:
			_tenu = null
			_jouer("relache", event.position)
		else:
			return
	elif event is InputEventMouseMotion and _tenu != null:
		var point := point_sous(event.position)
		if point.case == _tenu:
			return
		_tenu = point.case
		_jouer("glisse", event.position)
	else:
		return
	accept_event()


## Le geste `geste` du pointeur au point `ou` du contrôle, joué par la zone imbriquée du plan.
func _jouer(geste: String, ou: Vector2) -> void:
	($Zone as Zone).geste.emit({String(pointeur): {geste = geste, point = point_sous(ou)}})


## Le point du cadre sous le point `ou` du contrôle (`MiseEnPage.point_sous_le_plan`), en `unites` : `f`, et `case`,
## sa partie entière (`MiseEnPage.case_du_point`).
func point_sous(ou: Vector2) -> Dictionary:
	var f := MiseEnPage.point_sous_le_plan(size.x, size.y, ou, unites, rapport)
	var c := MiseEnPage.case_du_point(f)
	return {case = {x = c.x, y = c.y}, f = {x = f.x, y = f.y}}


## Le cadre 0..1 du plan à l'écran : centré dans le contrôle (`MiseEnPage.coin_du_cadre_du_plan`), autant de place de
## chaque côté.
func cadre() -> Rect2:
	var coin := MiseEnPage.coin_du_cadre_du_plan(size, rapport)
	return get_global_rect().grow_individual(-coin.x, -coin.y, -coin.x, -coin.y)


## Le calque de référence `calque` (`CalqueAffiche` de sorte `carte`, `CONTRAT.md`, section « Éditeur ») sous la texture
## `planche`, aucun si `calque` est `null` ou sa planche absente.
func poser_le_calque(calque: Variant, planche: Texture2D) -> void:
	_calque = calque if planche != null else null
	_planche = planche
	queue_redraw()


## Si le calque de référence est posé sur le plan.
func calque_pose() -> bool:
	return _calque != null


## Le calque posé, sa planche tendue sur ses quatre coins (`MiseEnPage.point_du_plan`, UV 0..1 de l'image) à son
## opacité, dans son dessin : derrière le plan s'il passe dessous, après tous ses composants sinon ; le dessin vidé
## sans calque.
func _dessiner_le_calque() -> void:
	if _calque == null and not _dessin_du_calque.is_valid():
		return
	if not _dessin_du_calque.is_valid():
		_dessin_du_calque = RenderingServer.canvas_item_create()
		RenderingServer.canvas_item_set_parent(_dessin_du_calque, get_canvas_item())
		RenderingServer.canvas_item_set_draw_index(_dessin_du_calque, APRES_LES_COMPOSANTS)
	RenderingServer.canvas_item_clear(_dessin_du_calque)
	if _calque == null:
		return
	var sommets := PackedVector2Array()
	for c in _calque.coins:
		sommets.append(MiseEnPage.point_du_plan(size, float(c.x), float(c.y), rapport))
	RenderingServer.canvas_item_set_draw_behind_parent(_dessin_du_calque, not _calque.dessus)
	RenderingServer.canvas_item_add_polygon(_dessin_du_calque, sommets, PackedColorArray([Color(1, 1, 1, _calque.opacite)]), PackedVector2Array([Vector2(0, 0), Vector2(1, 0), Vector2(1, 1), Vector2(0, 1)]), _planche.get_rid())

