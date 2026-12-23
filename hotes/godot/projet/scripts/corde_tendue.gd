## La corde tendue d'une ligne de grappin (#6616, MSRC 14 l.159-161) : de la boucle de son modèle aux mains de celui qui
## la tient (`Combattant.tenir_la_ligne`), un tube rond qui fléchit à peine, dans la matière de cette boucle.
class_name CordeTendue
extends MeshInstance3D

## Le nœud de corde du modèle du grappin, dont la boucle est au bout le plus haut et le plus en avant.
const NOEUD_DE_LA_BOUCLE := "corde"
## Le rayon (m) de la corde, et ce dont les mains du lanceur sont devant lui (m).
const RAYON_M := 0.022
const DEVANT_LES_MAINS_M := 0.3
## Ce dont fléchit la corde en son milieu, en part de sa longueur.
const FLECHE := 0.02
const TRONCONS := 16
const COTES := 6

var _de := Vector3.INF
var _a := Vector3.INF


## Le tube vit au repère du monde : ses bouts sont donnés là, quel que soit le cap du modèle qui le porte.
func _init() -> void:
	top_level = true


## Tendue de `de` à `a` (repère du monde) sur un plateau de `metres_par_case`, dans la matière et sur la couche de
## `boucle` ; refaite seulement quand un bout a bougé.
func tendre(de: Vector3, a: Vector3, metres_par_case: float, boucle: MeshInstance3D) -> void:
	material_override = boucle.get_active_material(0)
	layers = boucle.layers
	if de.is_equal_approx(_de) and a.is_equal_approx(_a):
		return
	_de = de
	_a = a
	global_transform = Transform3D(Basis.IDENTITY, de)
	mesh = _tube(a - de, MiseEnPage.hauteur_au_plateau(RAYON_M, metres_par_case))


## Le point de la corde à la part `t` de sa longueur, d'un bout à l'autre à `jusqua` du premier : une parabole.
static func point(jusqua: Vector3, t: float) -> Vector3:
	return jusqua * t + Vector3.DOWN * (jusqua.length() * FLECHE * 4.0 * t * (1.0 - t))


static func _tube(jusqua: Vector3, rayon: float) -> ArrayMesh:
	var travers := jusqua.cross(Vector3.UP).normalized() if absf(jusqua.normalized().y) < 0.99 else Vector3.RIGHT
	var sommets := PackedVector3Array()
	var normales := PackedVector3Array()
	var uvs := PackedVector2Array()
	var indices := PackedInt32Array()
	for i in range(TRONCONS + 1):
		var t := float(i) / TRONCONS
		var long := (point(jusqua, minf(t + 0.01, 1.0)) - point(jusqua, maxf(t - 0.01, 0.0))).normalized()
		var dessus := travers.cross(long)
		for j in range(COTES + 1):
			var angle := TAU * j / COTES
			var dehors := travers * cos(angle) + dessus * sin(angle)
			sommets.append(point(jusqua, t) + dehors * rayon)
			normales.append(dehors)
			uvs.append(Vector2(float(j) / COTES, t * jusqua.length()))
	for i in range(TRONCONS):
		for j in range(COTES):
			var k := i * (COTES + 1) + j
			indices.append_array([k, k + 1, k + COTES + 1, k + 1, k + COTES + 2, k + COTES + 1])
	var tableaux := []
	tableaux.resize(Mesh.ARRAY_MAX)
	tableaux[Mesh.ARRAY_VERTEX] = sommets
	tableaux[Mesh.ARRAY_NORMAL] = normales
	tableaux[Mesh.ARRAY_TEX_UV] = uvs
	tableaux[Mesh.ARRAY_INDEX] = indices
	var tube := ArrayMesh.new()
	tube.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, tableaux)
	return tube
