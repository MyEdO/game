## La corde tendue d'une ligne de grappin (#6616, MSRC 14 l.159-161) : de la boucle de son modèle aux mains de celui qui
## la tient (`Combattant.tenir_la_ligne`), un fil rond et droit dans la matière de cette boucle.
class_name CordeTendue
extends MeshInstance3D

## Le nœud de corde du modèle du grappin, dont la boucle est au bout le plus haut et le plus en avant.
const NOEUD_DE_LA_BOUCLE := "corde"
## Le rayon (m) de la corde.
const RAYON_M := 0.022
const COTES := 6
## Du centre de son cylindre, haut d'une unité, à ses deux bouts : la boucle et les mains.
const A_LA_BOUCLE := Vector3(0.0, -0.5, 0.0)
const AUX_MAINS := Vector3(0.0, 0.5, 0.0)


## Le fil vit au repère du monde : ses bouts sont donnés là, quel que soit le cap du modèle qui le porte.
func _init() -> void:
	top_level = true
	var fil := CylinderMesh.new()
	fil.height = 1.0
	fil.top_radius = 1.0
	fil.bottom_radius = 1.0
	fil.radial_segments = COTES
	fil.rings = 0
	mesh = fil


## Tendue de `de` à `a` (repère du monde) sur un plateau de `metres_par_case`, dans la matière et sur la couche de
## `boucle`.
func tendre(de: Vector3, a: Vector3, metres_par_case: float, boucle: MeshInstance3D) -> void:
	material_override = boucle.get_active_material(0)
	layers = boucle.layers
	global_transform = Transform3D(Basis.IDENTITY, de)
	var bout := to_local(a)
	var vers := Basis(Quaternion(Vector3.UP, bout.normalized()))
	var etendue := MiseEnPage.etendue_de_la_corde(bout, MiseEnPage.hauteur_au_plateau(RAYON_M, metres_par_case))
	global_transform = Transform3D(vers, de).scaled_local(etendue).translated_local(AUX_MAINS)
