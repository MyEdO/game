## Une zone de l'écran (#3328, `src/hote/elements.ts`) : les éléments d'une source dessinés dans le conteneur qui la
## porte, son parent, chacun par le composant de son type (`res://composants/<type>.tscn`, une scène sans script), ou
## par celui que la zone lui donne à cet usage (`formes`, #3935), à son ton s'il en a un.
## Les éléments se réconcilient par type et par id : un élément déjà dessiné garde son nœud tant que sa forme ne change
## pas (son ton peut la changer), un élément parti le quitte,
## l'ordre suit la source ; en `ajout` (un journal), un élément déjà dessiné reste tel quel et le nouveau s'ajoute au
## pied, montré par le défilement qui le contient, ou, en `derniers`, seuls les derniers montrés ; en `pied`, le dernier
## élément est montré par ce défilement à chaque pose (celui qui joue, au pied de l'ordre du tour).
## Chaque élément se pose sur son composant : chaque `Liaison`, `Geste`, `Saisie`, `Portrait` et `Dessin` le reçoit, et
## chaque zone imbriquée y lit le champ que sa `source` nomme, rangé comme une source
## de l'écran entre les zones du composant (`ids`), son `masque` caché quand elle n'a rien à montrer, son geste relayé.
## `masque` se cache quand aucune des zones qui le nomment n'a rien à montrer ; en `repli`, le conteneur de la zone se
## cache quand elle n'a rien à montrer, sans la place qu'il tiendrait vide dans celui qui le range. Sous un `TabContainer`, chaque élément
## est un onglet, titré de son nom (`nom`, sinon `libelle`), qui ne le redit pas (son `Nom` caché) ; une zone portée par
## une page d'un `TabContainer` en cache l'onglet quand elle n'a rien à montrer.
##
## La source d'une zone de l'écran est une clé de `vue.zones` (`hotes/godot/pont/CONTRAT.md`). Une zone qui nomme des
## `ids` n'en montre que les éléments de ces ids, dans l'ordre de la source, un id fini par `/` nommant chaque id qui
## commence par lui (une famille aux ids tirés de la donnée) ; une zone sans `ids` montre ceux qu'aucune autre zone de sa
## source ne nomme (`montrer_toutes`) : une disposition range les éléments d'une source sans en perdre aucun.
## Une source, un type ou un ton de `formes` que le noyau ne sert pas (`Noyau`) est une faute de la scène, dite à
## l'instanciation et dans le conteneur de la zone ; un élément qu'aucune zone de sa source ne montre, une faute dite
## à sa pose (#3328).
class_name Zone
extends Node

## L'intention d'un geste pressé sous la zone (`Jeu` de `src/hote/elements.ts`).
signal geste(jeu: Dictionary)

@export var source: String
@export var ajout := false
@export var masque: Control = null
@export var repli := false
## Le dernier élément montré par le défilement qui contient la zone à chaque pose, comme en `ajout`.
@export var pied := false
## Sans initialiseur : l'export Web de Godot 4.8 perd la valeur posée d'un `PackedStringArray` initialisé par `[]`.
@export var ids: PackedStringArray
## Dans les éléments retenus par ids, un seul à ce rang, en ordre de source. -1 les garde tous.
## Deux zones peuvent ainsi séparer les deux camps sans déduire le camp du joueur du rôle du jet.
@export var rang := -1
## La forme d'un type d'élément dans cette zone, `<type>:<forme>` : le composant `res://composants/<forme>.tscn` ;
## `<type>.<ton>:<forme>`, celle d'un élément de ce type à ce ton, qui prime.
@export var formes: PackedStringArray
## En `ajout`, le nombre d'éléments montrés, les derniers ; `0` : tous. Réglé sur une zone posée, il remontre ses
## éléments.
@export var derniers := 0:
	set(n):
		derniers = n
		if get_parent() != null:
			_garder_les_derniers()

const META := &"element"
## La clé d'un intertitre de groupe (`cle`) commence ainsi : dans un flux, il tient seul sa rangée.
const INTERTITRE := "ligne/groupe/"

var _pieds_attendus: Array[WeakRef] = []


func _ready() -> void:
	if get_parent() is HFlowContainer:
		(get_parent() as Control).resized.connect(_etendre_les_intertitres)
	var fautes := PackedStringArray()
	if not (Noyau.CHAMPS if _imbriquee() else Noyau.SOURCES).has(source):
		fautes.append("source inconnue « %s »" % source)
	for forme in formes:
		var type_et_ton := forme.get_slice(":", 0)
		if not Noyau.TYPES.has(type_et_ton.get_slice(".", 0)):
			fautes.append("forme « %s » au type inconnu" % forme)
		elif type_et_ton.contains(".") and not Noyau.TONS.has(type_et_ton.get_slice(".", 1)):
			fautes.append("forme « %s » au ton inconnu" % forme)
	for faute in fautes:
		var dite := "%s : zone %s, %s" % [_scene(), owner.get_path_to(self) if owner != null else name, faute]
		push_error(dite)
		var etiquette := Label.new()
		etiquette.text = dite
		etiquette.theme_type_variation = &"echec"
		get_parent().add_child.call_deferred(etiquette)


## Si la zone est imbriquée : sous un composant dessiné, elle lit un champ de son élément.
func _imbriquee() -> bool:
	var parent := get_parent()
	while parent != null:
		if parent.has_meta(META):
			return true
		parent = parent.get_parent()
	return false


## La scène qui pose la zone.
func _scene() -> String:
	return owner.scene_file_path if owner != null else scene_file_path


func montrer(elements: Array) -> void:
	var conteneur := get_parent()
	var dessines := {}
	for enfant in conteneur.get_children():
		if enfant.has_meta(META):
			dessines[enfant.get_meta(META)] = enfant
	var gardes := {}
	var dernier: Node = null
	for e in elements:
		var cle := Zone.cle(e)
		gardes[cle] = true
		var noeud: Node = dessines.get(cle)
		if noeud != null and ajout:
			continue
		var composant := "res://composants/%s.tscn" % _forme(e)
		if noeud != null and noeud.scene_file_path != composant:
			conteneur.remove_child(noeud)
			noeud.queue_free()
			noeud = null
		if noeud == null:
			noeud = load(composant).instantiate()
			noeud.set_meta(META, cle)
			conteneur.add_child(noeud)
		conteneur.move_child(noeud, -1)
		Zone.poser(noeud, e, self)
		if conteneur is TabContainer:
			var onglets := conteneur as TabContainer
			onglets.set_tab_title(onglets.get_tab_idx_from_control(noeud), str(e.nom if e.has("nom") else e.libelle))
			var nom := noeud.find_child("Nom", true, false) as Control
			if nom != null:
				nom.visible = false
		dernier = noeud
	_etendre_les_intertitres()
	if not ajout:
		for cle in dessines:
			if not gardes.has(cle):
				conteneur.remove_child(dessines[cle])
				dessines[cle].queue_free()
	if (ajout or pied) and dernier != null:
		_attendre_le_pied(dernier)
	if derniers:
		_garder_les_derniers()
	if repli:
		(conteneur as Control).visible = not gardes.is_empty()
	if conteneur.get_parent() is TabContainer:
		var pages := conteneur.get_parent() as TabContainer
		pages.set_tab_hidden(pages.get_tab_idx_from_control(conteneur as Control), not conteneur.get_children().any(func(n: Node) -> bool: return n.has_meta(META)))


## Chaque intertitre (`INTERTITRE`) d'un flux à la largeur de sa rangée (`MiseEnPage.largeur_d_intertitre`).
func _etendre_les_intertitres() -> void:
	var flux := get_parent() as HFlowContainer
	if flux == null:
		return
	for n in flux.get_children():
		if n.has_meta(META) and str(n.get_meta(META)).begins_with(INTERTITRE):
			(n as Control).custom_minimum_size.x = MiseEnPage.largeur_d_intertitre(flux.size.x)


## Les seuls `derniers` composants dessinés montrés, tous sans `derniers`, le dernier montré par le défilement qui les
## contient.
func _garder_les_derniers() -> void:
	var poses := get_parent().get_children().filter(func(n: Node) -> bool: return n.has_meta(META))
	var montres := poses.slice(int(MiseEnPage.premier_des_derniers(poses.size(), derniers)))
	for n in poses:
		(n as Control).visible = montres.has(n)
	if not poses.is_empty():
		_attendre_le_pied(poses[-1])


## Le composant de l'élément `e` dans cette zone : celui de `formes` à son type et à son ton, sinon à son type, sinon
## celui du nom de son type.
func _forme(e: Dictionary) -> String:
	for prefixe in ["%s.%s:" % [e.type, e.get("ton", "")], e.type + ":"]:
		for forme in formes:
			if forme.begins_with(prefixe):
				return forme.trim_prefix(prefixe)
	return e.type


## La clé de l'élément `e`, que porte son composant (`META`) : son type et son id.
static func cle(e: Dictionary) -> String:
	return "%s/%s" % [e.type, e.id]


## Chaque zone de `zones` montre les éléments de sa source dans `sources` qui lui reviennent (`ids`).
## Un `masque` se montre quand l'une des zones qui le nomment a quelque chose à montrer.
static func montrer_toutes(zones: Array[Zone], sources: Dictionary) -> void:
	var masques := {}
	var montres := {}
	for zone in zones:
		var elements := Zone.elements_de(zones, zone, sources)
		(montres.get_or_add(zone.source, []) as Array).append_array(elements.map(Zone.cle))
		zone.montrer(elements)
		if zone.masque != null:
			masques[zone.masque] = masques.get(zone.masque, false) or zone.get_parent().get_children().any(func(n: Node) -> bool: return n.has_meta(META))
	for masque in masques:
		masque.visible = masques[masque]
	for zone in zones:
		if montres.has(zone.source):
			for e in sources.get(zone.source, []):
				if not montres[zone.source].has(Zone.cle(e)):
					push_error("%s : %s n'a aucune zone de la source %s" % [zone._scene(), Zone.cle(e), zone.source])
			montres.erase(zone.source)


## Les éléments de la source de `zone` dans `sources` qui lui reviennent parmi `zones` : ceux de ses `ids`, ou, sans
## `ids`, ceux qu'aucune zone de sa source ne nomme. Une source qui est une entité (`page`) vaut ses éléments.
static func elements_de(zones: Array[Zone], zone: Zone, sources: Dictionary) -> Array:
	var lu: Variant = sources.get(zone.source, [])
	var elements: Array = lu.elements if lu is Dictionary else lu
	if not zone.ids.is_empty():
		var retenus := elements.filter(func(e: Dictionary) -> bool: return Zone._nomme(zone.ids, e.id))
		var bornes := MiseEnPage.bornes_du_rang(retenus.size(), zone.rang)
		return retenus.slice(bornes.x, bornes.y)
	var nommes := PackedStringArray()
	for autre in zones:
		if autre.source == zone.source:
			nommes.append_array(autre.ids)
	return elements.filter(func(e: Dictionary) -> bool: return not Zone._nomme(nommes, e.id))


## Si `ids` nomme `id` : tel quel, ou par une famille (un id de `ids` fini par `/` dont `id` commence).
static func _nomme(ids: PackedStringArray, id: String) -> bool:
	return ids.has(id) or Array(ids).any(func(i: String) -> bool: return i.ends_with("/") and id.begins_with(i))


## `element` posé sur le composant `racine` et ses descendants, hors des composants d'une zone imbriquée.
static func poser(racine: Node, element: Dictionary, zone: Zone) -> void:
	for enfant in racine.get_children():
		if enfant.has_meta(META):
			continue
		if enfant is Liaison:
			enfant.poser(element)
		elif enfant is Geste or enfant is Saisie:
			enfant.poser(element, zone)
		elif enfant is Portrait or enfant is Dessin:
			enfant.poser(element)
		elif enfant is Zone:
			if not enfant.geste.is_connected(zone.geste.emit):
				enfant.geste.connect(zone.geste.emit)
			var composant := enfant.get_parent()
			while not composant.has_meta(META):
				composant = composant.get_parent()
			enfant.montrer(Zone.elements_de(Zone.racines(composant), enfant, element))
			if enfant.masque != null:
				enfant.masque.visible = enfant.get_parent().get_children().any(func(n: Node) -> bool: return n.has_meta(META))
		else:
			Zone.poser(enfant, element, zone)


## Les zones de l'écran sous `ecran` : celles que ses scènes posent, hors des zones imbriquées d'un composant dessiné.
static func racines(ecran: Node) -> Array[Zone]:
	var zones: Array[Zone] = []
	for n in ecran.find_children("*", "", true, false):
		if n is Zone and not Zone._dans_un_composant(n, ecran):
			zones.append(n)
	return zones


## Si `noeud` est sous un composant dessiné, sous `ecran`.
static func _dans_un_composant(noeud: Node, ecran: Node) -> bool:
	var parent := noeud.get_parent()
	while parent != ecran:
		if parent.has_meta(META):
			return true
		parent = parent.get_parent()
	return false


## `noeud` montré par le défilement qui le contient, une image plus tard : le défilement a pris sa taille.
func _attendre_le_pied(noeud: Control) -> void:
	if _pieds_attendus.is_empty():
		get_tree().process_frame.connect(_montrer_les_pieds_attendus, CONNECT_ONE_SHOT)
	_pieds_attendus.append(weakref(noeud))


func _exit_tree() -> void:
	var image := get_tree().process_frame
	if image.is_connected(_montrer_les_pieds_attendus):
		image.disconnect(_montrer_les_pieds_attendus)
	_pieds_attendus.clear()


func _montrer_les_pieds_attendus() -> void:
	var pieds := _pieds_attendus
	_pieds_attendus = []
	for pied_attendu in pieds:
		_montrer_le_pied(pied_attendu.get_ref() as Control)


func _montrer_le_pied(noeud: Control) -> void:
	if noeud == null or not noeud.is_inside_tree():
		return
	var parent := noeud.get_parent()
	while parent != null and not parent is ScrollContainer:
		parent = parent.get_parent()
	if parent != null:
		(parent as ScrollContainer).ensure_control_visible(noeud)
