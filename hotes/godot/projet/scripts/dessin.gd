## Le dessin d'un élément (#3935, `Icone`, `Fond` et `Paysage` de `src/hote/elements.ts`) : celui que l'élément nomme par
## son id, ou ceux qu'il nomme en liste, ou celui
## que la scène nomme elle-même (`nomme`, le dé d'un jet), tracés l'un sur l'autre dans l'ordre (les couches d'un paysage),
## lu au catalogue des dessins (`CATALOGUE`, déposé à la construction, `hotes/godot/asset/dessins.ts`) : une pièce peinte
## telle quelle, un tracé nu d'icône (`traces`) peint de la peinture de sa famille à son épaisseur (`epaisseur`), tracé aux
## teintes de sa famille quand elle en porte (`teintes` : la couleur de chaque jeton `var(--<jeton>)`, #5626), puis aux
## couleurs du thème (`Dessin` : `encre` pour `currentColor`, puis la couleur du nom de chaque jeton `var(--<jeton>)`,
## ses tirets en soulignés) et posé en texture sur l'image qui le porte, son parent, à la finesse de sa taille
## (`MiseEnPage.echelle_de_dessin`), ou en icône du bouton qui le porte, à la taille de son icône (`icon_max_width`). Un dessin tracé à une taille ne se retrace pas. Le catalogue et les tracés servent
## aussi les cadres de panneau (`cadre.gd`).
class_name Dessin
extends Node

const CATALOGUE := "res://art/dessins.json"
const TYPE := &"Dessin"

static var _catalogue := {}
static var _traces := {}


## Le champ de l'élément qui nomme son dessin, et la famille du catalogue qui le tient : celui du nom de son type, ou
## `icone` pour un bouton ou un choix, dont l'icône est facultative (absente : sans dessin).
@export var champ := ""
## Le dessin de cette famille que la scène nomme, quel que soit l'élément ; vide : celui que l'élément nomme.
@export var nomme := ""
## L'épaisseur du trait d'un tracé nu d'icône, celle de la primitive des maquettes que la scène porte ; 0 : celle de la famille.
@export var epaisseur := 0.0


func poser(element: Dictionary) -> void:
	var cible := get_parent() as Control
	var type: String = champ if champ != "" else element.type
	var nommes: Variant = nomme if nomme != "" else element.get(type)
	var texture: ImageTexture = null
	if nommes != null:
		var famille := famille_du_catalogue(type)
		var cote := float(cible.get_theme_constant(&"icon_max_width"))
		var taille := cible.custom_minimum_size if cible is TextureRect else Vector2(cote, cote)
		var couches: Array = nommes if nommes is Array else [nommes]
		texture = trace(type, couches, MiseEnPage.echelle_de_dessin(taille.x, taille.y, famille.largeur, famille.hauteur), epaisseur)
	if cible is Button:
		(cible as Button).icon = texture
	else:
		(cible as TextureRect).texture = texture


## Les dessins `couches` de la famille `type` tracés l'un sur l'autre à `echelle`, un tracé nu à `epaisseur` (0 : celui
## de la famille), tracés une fois.
static func trace(type: String, couches: Array, echelle: float, epaisseur := 0.0) -> ImageTexture:
	var cle := "%s/%s@%s~%s" % [type, "+".join(couches), echelle, epaisseur]
	if not _traces.has(cle):
		var famille := famille_du_catalogue(type)
		_traces[cle] = tracer(famille, "".join(couches.map(func(couche: Variant) -> String: return fragment(famille, couche, epaisseur))), echelle)
	return _traces[cle]


## Le dessin `id` de la `famille` : sa pièce peinte telle quelle, ou son tracé nu (`traces`) enveloppé de la peinture de
## la famille à `epaisseur`, celle de la famille quand elle vaut 0 (`picto` de `hotes/kit/kit.ts`).
static func fragment(famille: Dictionary, id: Variant, epaisseur: float) -> String:
	var traces: Dictionary = famille.get("traces", {})
	if not traces.has(id):
		return str(famille.dessins[id])
	return '<g %s stroke-width="%s">%s</g>' % [famille.peinture, epaisseur if epaisseur else float(famille.trait), traces[id]]


## L'emblème `id` de la famille `embleme` du catalogue (un document SVG complet, couleurs comprises, à `viewBox`
## carré), rastérisé sur les pixels entiers qui couvrent `cote` (`MiseEnPage.pixels_du_trace`, `image_du_document`), une fois par taille ; `null` s'il ne se lit pas.
static func embleme(id: String, cote: float) -> ImageTexture:
	var pixels := MiseEnPage.pixels_du_trace(cote)
	var cle := "embleme/%s@%d" % [id, int(pixels)]
	if not _traces.has(cle):
		var image := Image.new()
		var lu := image_du_document(image, str(famille_du_catalogue("embleme").dessins[id]), pixels) == OK
		_traces[cle] = ImageTexture.create_from_image(image) if lu else null
	return _traces[cle]


## Le document SVG `svg` rastérisé dans `image`, `largeur` pixels de large : lu une fois à sa largeur intrinsèque, puis
## à l'échelle qui donne cette largeur (`MiseEnPage.echelle_d_image`) ; le code de la lecture, `OK` si elle réussit.
static func image_du_document(image: Image, svg: String, largeur: float) -> Error:
	var code := image.load_svg_from_string(svg)
	if code == OK:
		code = image.load_svg_from_string(svg, MiseEnPage.echelle_d_image(largeur, image.get_width()))
	return code if code != OK or not image.is_empty() else FAILED


## La famille `type` du catalogue des dessins (`icone`, `fond`, `paysage`, `cadre`, `motif`, `embleme`), lu une fois.
static func famille_du_catalogue(type: String) -> Dictionary:
	if _catalogue.is_empty():
		_catalogue = JSON.parse_string(FileAccess.get_file_as_string(CATALOGUE))
	return _catalogue[type]


## Le `dessin` d'une `famille` du catalogue tracé à `echelle`, aux `teintes` de la famille quand elle en porte, puis aux
## couleurs `Dessin` du thème du projet.
static func tracer(famille: Dictionary, dessin: String, echelle: float) -> ImageTexture:
	var teintes: Dictionary = famille.get("teintes", {})
	for jeton in teintes:
		dessin = dessin.replace("var(--%s)" % jeton, teintes[jeton])
	var theme := ThemeDB.get_project_theme()
	dessin = dessin.replace("currentColor", "#" + theme.get_color(&"encre", TYPE).to_html(false))
	for jeton in theme.get_color_list(TYPE):
		dessin = dessin.replace("var(--%s)" % jeton.replace("_", "-"), "#" + theme.get_color(jeton, TYPE).to_html(false))
	if dessin.contains("var(--"):
		push_error("dessin : un jeton sans teinte de sa famille ni couleur au thème (%s) dans %s" % [TYPE, dessin.substr(dessin.find("var(--"), 24)])
	var image := Image.new()
	image.load_svg_from_string('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d">%s</svg>' % [famille.largeur, famille.hauteur, dessin], echelle)
	return ImageTexture.create_from_image(image)
