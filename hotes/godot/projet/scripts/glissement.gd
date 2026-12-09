## Le glissement d'une coque d'une pose à une autre (`MontageDesModeles`, #6523) : la transformée de sa scène, depuis le
## repère de sa scène nue à l'échelle du plateau (`repere`), tournée d'un lacet et posée à une origine (`poser`), l'un et
## l'autre menés de leur départ à leur arrivée à l'`avance` du glissement (0 au départ, 1 à l'arrivée). Ce qui est à bord
## suit le même mouvement (`porter`) : un corps emporté (`Combattant.suivre`), un décor emporté.
class_name Glissement
extends RefCounted

## L'avance du glissement, de 0 à 1, que son tween tient.
var avance := 0.0

var _repere: Transform3D
var _lacets: Vector2
var _origines: Array[Vector3]


func _init(repere: Transform3D, lacet_de_depart: float, origine_de_depart: Vector3, lacet_d_arrivee: float, origine_d_arrivee: Vector3) -> void:
	_repere = repere
	_lacets = Vector2(lacet_de_depart, lacet_d_arrivee)
	_origines = [origine_de_depart, origine_d_arrivee]


## `repere` tourné du lacet `lacet` autour de la verticale, puis posé à `origine`.
static func poser(repere: Transform3D, lacet: float, origine: Vector3) -> Transform3D:
	return repere.rotated(Vector3.UP, lacet).translated(origine)


## Le lacet à l'avance `w`, par le plus court.
func lacet(w: float) -> float:
	return lerp_angle(_lacets.x, _lacets.y, w)


## L'origine à l'avance `w`.
func origine(w: float) -> Vector3:
	return _origines[0].lerp(_origines[1], w)


## La transformée de la coque à l'avance `w`.
func au(w: float) -> Transform3D:
	return poser(_repere, lacet(w), origine(w))


## La transformée `place`, prise à l'avance `depuis`, portée par la coque à l'avance `w` (T(w) · T(depuis)⁻¹ · place),
## son origine menée, en proportion du chemin fait depuis `depuis`, jusqu'à celle de `arrivee`, où elle se tient à
## l'arrivée.
func porter(w: float, depuis: float, place: Transform3D, arrivee: Transform3D) -> Transform3D:
	var inverse := au(depuis).affine_inverse()
	var portee := au(w) * inverse * place
	var part := 1.0 if depuis >= 1.0 else (w - depuis) / (1.0 - depuis)
	portee.origin += (arrivee.origin - (au(1.0) * inverse * place).origin) * part
	return portee
