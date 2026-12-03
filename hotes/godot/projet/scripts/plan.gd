## Le plan d'un élément `plan` (#3534, `src/hote/elements.ts`) : chaque trait d'un point à l'autre et chaque point à sa
## position dans le contrôle (`MiseEnPage.point_du_plan`), sur l'emprise du plan (`emprise`, une part de son cadre 0..1)
## centrée dans le contrôle à l'échelle uniforme de son `cadre` (`MiseEnPage.rapport_de_l_emprise`) ou, sans lui,
## remplissant le contrôle hors de sa marge ; chacun à la
## couleur de son ton (`font_color` de la variation du thème qui porte ce nom), à l'épaisseur du thème (`epaisseur` de `Plan`) et au rayon de son ton (`rayon` de la
## variation du ton quand elle en porte un, sinon celui de `Plan`) ; un point qui nomme un `symbole` se trace par ce
## dessin de la famille `motif` (`Dessin.trace`), centré sur sa position et large de la fraction `symbole` du cadre
## (`MiseEnPage.cote_du_symbole`) fois son `echelle` (1 sans elle), au lieu de son rond. Un point dont le noyau pose
## le nom (`etiquette`, sur un plan à `noms`, #5644) le montre au coin et au corps qu'il donne
## (`MiseEnPage.decalage_au_plan`, `corps_au_plan`), réduit pour tenir dans la largeur qu'il lui mesure
## (`corps_dans_la_place`), ses lignes sous lui, ou ne le montre pas
## (`etiquette` nulle) : le nom à la police de carte du thème de portée
## `art/noms_de_carte.tres` (`NomDeCarte`), sous son halo (`halo`, au `font_outline_color` de `Label`), les lignes à celle
## de leur genre (`tenant`, `compagnie`) ; celui d'un point à `bandeau` (le rang du cartouche de son nom, `ville` ou
## `capitale`) en capitales, centré sur le ruban de son rang (`ruban` de sa variation). Sous tout autre point, sous sa
## marque (son symbole à son échelle, ou son rond), son composant (`point`), que la zone imbriquée du plan dessine,
## posé par `MiseEnPage.sous_le_point`. Sous les traits et les
## points, le `decor` de la carte (`DecorDuPlan`, `src/noyau/decorDeCarte.ts`, #5630), tel que le noyau le compose : ses
## fragments (aplats puis tracés) tracés ensemble au cadre de la famille `decor` (`Dessin.tracer`) sur le cadre 0..1 du
## plan, puis chaque pose, du haut vers le bas, au dessin de son `symbole` de la famille `motif` (`Dessin.trace`), centrée
## sur sa position, à la taille d'un symbole fois son `echelle`, en miroir à `miroir`. Sur le décor, à l'éditeur,
## l'élément sélectionné cerné (`surligne`, un fragment au même cadre, `Dessin.tracer`), et au-dessus des traits et des
## points, l'esquisse en cours (`esquisse`, `EsquisseDuPlan`) : ses points reliés dans l'ordre, chacun en rond, au
## jeton `or_eclat` de `Dessin`, sauf celui où l'appui la clôt (le premier d'une étendue, le dernier d'un tracé), au ton
## `alerte`. À l'éditeur, le calque de référence de la carte (`poser_le_calque`) : sa planche tendue sur ses quatre
## coins du cadre, à son opacité, sous le décor s'il passe dessous, par-dessus tout, composants compris, s'il passe dessus.
## `points`, `traits`, `symbole`, `decor`, `esquisse`, `surligne`, `unites`, `cadre` (en `cotes_du_cadre`), `emprise`,
## `noms` et `ecran` se posent par une `Liaison`.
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
## Les côtés du cadre (champ `cadre` du `Plan`, `{ w, h }`), gardés à l'échelle uniforme ; `null` : l'emprise remplit
## le contrôle.
var cotes_du_cadre: Variant = null:
	set(valeur):
		cotes_du_cadre = valeur
		queue_redraw()
		queue_sort()
## La part du cadre que le plan montre (champ `emprise` du `Plan`) : `x`, `y`, `largeur`, `hauteur`, en fractions.
var emprise := {x = 0.0, y = 0.0, largeur = 1.0, hauteur = 1.0}:
	set(valeur):
		emprise = valeur
		queue_redraw()
		queue_sort()
## La typographie des noms que le noyau pose (champ `noms` du `Plan`) : `corps`, `interligne`, `halo` ; `null` sans eux.
var noms: Variant = null:
	set(valeur):
		noms = valeur
		queue_redraw()
		queue_sort()
## La boîte en pixels où le noyau mesure le corps des noms (champ `ecran` du `Plan`) : `largeur`, `hauteur`, la taille
## minimale du plan (`MiseEnPage.taille_de_l_ecran_du_plan`) ; `null` : celle de sa scène.
var ecran: Variant = null:
	set(valeur):
		ecran = valeur
		if valeur != null:
			custom_minimum_size = MiseEnPage.taille_de_l_ecran_du_plan(float(valeur.largeur), float(valeur.hauteur))
## La largeur d'un symbole, en fraction de la largeur du cadre du plan (champ `symbole` du `Plan`).
@export var symbole := 0.0:
	set(valeur):
		symbole = valeur
		queue_redraw()
		queue_sort()

const FAMILLE_DES_SYMBOLES := "motif"
const FAMILLE_DU_DECOR := "decor"
const NOMS := preload("res://art/noms_de_carte.tres")
## La part de la largeur d'un nom où le noyau l'ancre (`Etiquette.ancre`).
const PART_DE_L_ANCRE := {debut = 0.0, milieu = 0.5, fin = 1.0}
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
			composant.visible = not p.has("etiquette")
			if not composant.visible:
				continue
			var taille := composant.get_combined_minimum_size()
			var centre := _place(p)
			var rayon := MiseEnPage.rayon_de_la_marque(_marque(p).size.y)
			fit_child_in_rect(composant, Rect2(MiseEnPage.sous_le_point(centre, rayon, taille.x, taille.y, size.x, size.y), taille))


func _draw() -> void:
	var places := {}
	for p in points:
		places[p.id] = _place(p)
	_dessiner_le_calque()
	_dessiner_le_decor()
	if surligne != "":
		draw_texture_rect(_au_cadre("surligne", surligne), _cadre_du_plan(), false)
	for t in traits:
		draw_line(places[t.de], places[t.vers], _couleur(t.ton), get_theme_constant(&"epaisseur", &"Plan"), true)
	for p in points:
		if p.has("symbole"):
			var famille := _famille()
			var rect := _marque(p)
			draw_texture_rect(Dessin.trace(FAMILLE_DES_SYMBOLES, [p.symbole], MiseEnPage.echelle_de_dessin(rect.size.x, rect.size.y, famille.largeur, famille.hauteur)), rect, false)
		else:
			draw_circle(places[p.id], _rayon(p.ton), _couleur(p.ton), true, -1.0, true)
	for nom in _noms_poses():
		if nom.ruban != null:
			draw_style_box(nom.style, nom.ruban)
		for texte in nom.textes:
			if texte.halo != 0:
				draw_string_outline(texte.police, texte.origine, texte.texte, HORIZONTAL_ALIGNMENT_LEFT, -1, texte.corps, texte.halo, texte.contour)
			draw_string(texte.police, texte.origine, texte.texte, HORIZONTAL_ALIGNMENT_LEFT, -1, texte.corps, texte.couleur)
	if esquisse != null:
		_dessiner_l_esquisse()


## La marque du point `p` dans le contrôle : son symbole (`MiseEnPage.cote_du_symbole`) à son `echelle` (1 sans elle,
## `MiseEnPage.taille_du_symbole`), sinon le carré de son rond.
func _marque(p: Dictionary) -> Rect2:
	var cote := MiseEnPage.cote_du_rond(float(_rayon(p.ton))) if not p.has("symbole") else MiseEnPage.taille_du_symbole(MiseEnPage.cote_du_symbole(_echelle().x, symbole, _famille().largeur, _famille().hauteur), float(p.get("echelle", 1.0)))
	return Rect2(MiseEnPage.coin_du_centre(_place(p), cote.x, cote.y), cote)


## Au survol de la marque d'un point dont le noyau pose le nom (`etiquette`), ce nom, qu'il soit montré ou masqué.
func _get_tooltip(ou: Vector2) -> String:
	for p in points:
		if p.has("etiquette") and p.nom != "" and _marque(p).has_point(ou):
			return p.nom
	return ""


## Les noms que le plan montre ou dit au survol de leur marque (`_get_tooltip`) : ceux des points dont le noyau pose le
## nom.
func noms_lisibles() -> Array:
	var lisibles := []
	for p in points:
		if p.has("etiquette") and p.nom != "":
			lisibles.append(p.nom)
	return lisibles


## Le rectangle de chaque nom que le plan pose au coin que le noyau donne (`_noms_poses`) : son ruban ou son texte, et
## ses lignes.
func rectangles_des_noms() -> Array[Rect2]:
	var rectangles: Array[Rect2] = []
	for nom in _noms_poses():
		rectangles.append(nom.bloc)
	return rectangles


## Chaque nom posé par le noyau (`etiquette` non nulle d'un point) : son ruban (`ruban`, `null` sans cartouche) et le
## style de son rang (`style`), chacun de ses textes (le nom, puis ses lignes : `texte`, `police`, `corps`, `origine`,
## `couleur`, `halo`, `contour`) et le rectangle qui les tient (`bloc`).
func _noms_poses() -> Array:
	var poses := []
	if noms == null:
		return poses
	var echelle := _echelle()
	for p in points:
		var e: Variant = p.get("etiquette")
		if e == null:
			continue
		var centre := _place(p)
		var rang: String = p.get("bandeau", "")
		var corps_du_nom := int(MiseEnPage.corps_au_plan(float(e.corps), echelle.x))
		var corps := int(MiseEnPage.corps_au_plan(float(noms.corps), echelle.x))
		var police := NOMS.get_font(&"font", StringName(rang) if rang != "" else &"NomDeCarte")
		var texte: String = p.nom.to_upper() if rang != "" else p.nom
		var largeur := police.get_string_size(texte, HORIZONTAL_ALIGNMENT_LEFT, -1, corps_du_nom).x
		corps_du_nom = int(MiseEnPage.corps_dans_la_place(float(corps_du_nom), largeur, float(e.largeur), echelle.x))
		largeur = police.get_string_size(texte, HORIZONTAL_ALIGNMENT_LEFT, -1, corps_du_nom).x
		var haut_du_nom := MiseEnPage.decalage_au_plan(centre, float(e.dx), float(e.dy), echelle.x, echelle.y)
		var pose := {ruban = null, style = null, textes = []}
		var sous := MiseEnPage.interligne_au_corps(float(noms.interligne), float(corps_du_nom))
		var coin: Vector2
		if rang != "":
			var c: Dictionary = e.cartouche
			pose.ruban = Rect2(MiseEnPage.decalage_au_plan(centre, float(c.dx), float(c.dy), echelle.x, echelle.y), MiseEnPage.decalage_au_plan(Vector2.ZERO, float(c.largeur), float(c.hauteur), echelle.x, echelle.y))
			pose.style = NOMS.get_stylebox(&"ruban", StringName(rang))
			coin = MiseEnPage.coin_du_texte(MiseEnPage.ancre_dans_le_ruban(pose.ruban.position.x, pose.ruban.size.x, haut_du_nom.y), largeur, PART_DE_L_ANCRE.milieu)
			sous = MiseEnPage.sous_le_ruban(float(c.dy), float(c.hauteur), float(e.dy), echelle.y)
			pose.textes.append(_texte(texte, police, corps_du_nom, coin, NOMS.get_color(&"font_color", StringName(rang)), 0.0))
			pose.bloc = pose.ruban
		else:
			coin = MiseEnPage.coin_du_texte(haut_du_nom, largeur, PART_DE_L_ANCRE[e.ancre])
			pose.textes.append(_texte(texte, police, corps_du_nom, coin, _couleur(p.ton), float(noms.halo)))
			pose.bloc = Rect2(coin, Vector2(largeur, police.get_height(corps_du_nom)))
		var lignes: Array = p.get("lignes", [])
		for rang_de_ligne in lignes.size():
			var ligne: Dictionary = lignes[rang_de_ligne]
			var police_de_ligne := NOMS.get_font(&"font", StringName(ligne.genre))
			var largeur_de_ligne := police_de_ligne.get_string_size(ligne.nom, HORIZONTAL_ALIGNMENT_LEFT, -1, corps).x
			var haut := MiseEnPage.haut_de_la_ligne(haut_du_nom.y, sous, float(rang_de_ligne), float(corps), float(noms.interligne))
			var coin_de_ligne := MiseEnPage.coin_du_texte(Vector2(haut_du_nom.x, haut), largeur_de_ligne, PART_DE_L_ANCRE[e.ancre])
			pose.textes.append(_texte(ligne.nom, police_de_ligne, corps, coin_de_ligne, _couleur(p.ton), float(noms.halo)))
			pose.bloc = pose.bloc.merge(Rect2(coin_de_ligne, Vector2(largeur_de_ligne, police_de_ligne.get_height(corps))))
		poses.append(pose)
	return poses


## Un texte posé de `police` au `corps`, son coin haut-gauche à `coin`, à la `couleur`, sous un halo de `halo` corps.
func _texte(texte: String, police: Font, corps: int, coin: Vector2, couleur: Color, halo: float) -> Dictionary:
	return {
		texte = texte, police = police, corps = corps, couleur = couleur,
		origine = MiseEnPage.origine_du_texte(coin, police.get_ascent(corps)),
		halo = int(MiseEnPage.corps_au_plan(halo, float(corps))) if halo != 0.0 else 0,
		contour = get_theme_color(&"font_outline_color", &"Label"),
	}


## L'esquisse en cours : ses points reliés dans l'ordre, puis chacun en rond, celui qui la clôt au ton `alerte`.
func _dessiner_l_esquisse() -> void:
	var les_points := PackedVector2Array()
	for p in esquisse.points:
		les_points.append(_au_plan(float(p.x), float(p.y)))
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
	var cote := MiseEnPage.cote_du_symbole(_echelle().x, symbole, symboles.largeur, symboles.hauteur)
	var echelle := MiseEnPage.echelle_de_dessin(cote.x, cote.y, symboles.largeur, symboles.hauteur)
	for pose in decor.poses:
		var taille := MiseEnPage.taille_du_symbole(cote, float(pose.echelle))
		var rect := Rect2(MiseEnPage.coin_du_centre(_au_plan(float(pose.x), float(pose.y)), taille.x, taille.y), taille)
		if pose.miroir:
			rect = Rect2(rect.end.x, rect.position.y, -rect.size.x, rect.size.y)
		draw_texture_rect(Dessin.trace(FAMILLE_DES_SYMBOLES, [pose.symbole], echelle), rect, false)


## La largeur sur la hauteur de l'emprise à l'écran (`MiseEnPage.rapport_de_l_emprise`) ; `0` sans `cadre` : elle
## remplit le contrôle.
func _rapport() -> float:
	return 0.0 if cotes_du_cadre == null else MiseEnPage.rapport_de_l_emprise(float(cotes_du_cadre.w), float(cotes_du_cadre.h), float(emprise.largeur), float(emprise.hauteur))


## La marge de l'emprise au bord du contrôle : aucune quand le noyau la mesure (`noms`), qui la borde de la sienne,
## `MiseEnPage.MARGE_DU_PLAN` sinon.
func _marge() -> float:
	return MiseEnPage.MARGE_DU_PLAN if noms == null else 0.0


## Le point du contrôle où se pose le point (`x`, `y`) du cadre 0..1 (`MiseEnPage.point_du_plan`).
func _au_plan(x: float, y: float) -> Vector2:
	return MiseEnPage.point_du_plan(size, x, y, _rapport(), _marge(), float(emprise.x), float(emprise.y), float(emprise.largeur), float(emprise.hauteur))


## La place du point `p` dans le contrôle.
func _place(p: Dictionary) -> Vector2:
	return _au_plan(float(p.x), float(p.y))


## Les pixels d'une fraction de la largeur et de la hauteur du cadre (`MiseEnPage.echelle_du_plan`).
func _echelle() -> Vector2:
	return MiseEnPage.echelle_du_plan(size, _rapport(), _marge(), float(emprise.largeur), float(emprise.hauteur))


## Le cadre 0..1 du plan dans le contrôle, qui déborde l'emprise montrée.
func _cadre_du_plan() -> Rect2:
	return Rect2(_au_plan(0.0, 0.0), _echelle())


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
	var f := MiseEnPage.point_sous_le_plan(size.x, size.y, ou, unites, _rapport(), _marge(), float(emprise.x), float(emprise.y), float(emprise.largeur), float(emprise.hauteur))
	var c := MiseEnPage.case_du_point(f)
	return {case = {x = c.x, y = c.y}, f = {x = f.x, y = f.y}}


## Le cadre 0..1 du plan à l'écran, de son coin (0, 0) à son coin (1, 1) (`_au_plan`).
func cadre() -> Rect2:
	var coin := _au_plan(0.0, 0.0)
	return Rect2(MiseEnPage.au_global(get_global_rect().position, coin.x, coin.y), _echelle())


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
		sommets.append(_au_plan(float(c.x), float(c.y)))
	RenderingServer.canvas_item_set_draw_behind_parent(_dessin_du_calque, not _calque.dessus)
	RenderingServer.canvas_item_add_polygon(_dessin_du_calque, sommets, PackedColorArray([Color(1, 1, 1, _calque.opacite)]), PackedVector2Array([Vector2(0, 0), Vector2(1, 0), Vector2(1, 1), Vector2(0, 1)]), _planche.get_rid())

