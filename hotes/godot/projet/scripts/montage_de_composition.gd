## Une base composée (#3253) : le nœud qui porte le modèle d'une base, tiré de `modeles/` (`hotes/godot/pont/CONTRAT.md`,
## « Atelier 3D »), et la composition que `composer` y monte (« Composition d'un personnage ») : chaque élément à sa ligne
## ou à son point, rigide, tenu, rangé ou skinné (#3086 D4, #3319), habillé de la palette de la composition et de son
## emblème (#3111), le gabarit (`GabaritDuSquelette`) et les morphes posés. L'atelier (`atelier.gd`) et chaque combattant
## du plateau (`combattant.gd`) en sont deux porteurs : l'un l'offre au joueur, l'autre le monte d'après la vue.
## La réponse de `modeles` retenue (`retenir_les_modeles`) est commune à tous les montages : chaque modèle s'y télécharge
## et s'y lit une fois, sous la forme que sert le listage (`forme`), et chaque emblème s'y rastérise une fois, d'un
## chargement des modèles au suivant.
class_name MontageDeComposition
extends Node3D

## L'id d'un élément ou d'un emblème absent : aucun.
const VIDE := "vide"
const ORIGINE := [0.0, 0.0, 0.0]
## La largeur en pixels à laquelle le SVG d'un emblème se rastérise (#3111).
const LARGEUR_D_EMBLEME := 512.0
## La métadonnée de la scène d'un GLB (`scene_lue`) qui porte, par nom, chacun de ses matériaux.
const MATERIAUX := &"materiaux"
## La priorité de rendu d'une matière qui laisse voir ce qui est derrière elle (`scene_lue`) : dessinée avant les
## autres surfaces en mélange, le voile de son mesh compris (`art/voile.gdshader`), qui la voile avec ce qu'elle montre.
const PRIORITE_DE_CE_QUI_LAISSE_VOIR := -1
## La `forme` d'un listage dont chaque modèle se sert en scène fabriquée de son GLB (`FabriqueDeModeles`), que Godot
## charge telle quelle ; sous `glb`, il se sert en GLB, lu à l'exécution (`hotes/godot/pont/CONTRAT.md`, « Atelier 3D »).
const FORME_SCENE := "scene"
## La droite du personnage dans le squelette de la base, son avant sur +Z (glTF), le sol à y = 0.
const DROITE_DU_PERSONNAGE := Vector3(-1.0, 0.0, 0.0)
## Les corrections du tour d'un objet rangé à côté d'un autre, chacune sur ses sommets posés (`_ranger`).
const PASSES_DE_TOUR := 2
## La métadonnée d'un mesh dont les shape keys sont cuites (`cuire_les_formes`) : son mesh à shape keys.
const FORMES := &"formes"
## La métadonnée d'un mesh dont les shape keys sont cuites : le poids cuit de chacune, par nom de clé.
const POIDS := &"poids_des_formes"
## La métadonnée du mesh d'une pièce skinnée : par surface, son maillage de la demande de pile (`_maillage`).
const MAILLAGES := &"maillages_de_pile"
## Le rang de la couche `peau` dans `couches` de `modeles` (`COUCHES`, `asset/couches.ts`) : ses éléments montés qui
## couvrent une zone sont de la peau de la tenue (`_empiler`, #3842).
const RANG_DE_LA_PEAU := 0
## La métadonnée d'une pièce skinnée dont le skin est une copie aux liaisons compensées (`refondre`) : le skin du GLB.
const SKIN := &"skin_de_l_auteur"
## La métadonnée d'une pièce skinnée : par face de son mesh, sa liaison dominante (`_liaisons_dominantes`).
const LIAISONS_DOMINANTES := &"liaisons_dominantes"
## Le calque des corps, la troisième couche de rendu (`VisualInstance3D.layers`) : celui d'une pièce dessinée seule et
## de la fusion ; une pièce fondue (`refondre`) n'est sur aucun. La lampe d'une source portée l'exclut de son ombre
## (`Foyer`).
const CALQUE := 4
## Les poids d'un sommet d'une pièce rigide fondue : tout sur son os.
const POIDS_RIGIDE := [1.0, 0.0, 0.0, 0.0]
## Les canaux libres d'un mesh (`Mesh.ARRAY_CUSTOM0` à `3`), qu'aucun `BaseMaterial3D` ne lit : une pièce fondue les
## laisse.
const CANAUX_LIBRES := [Mesh.ARRAY_CUSTOM0, Mesh.ARRAY_CUSTOM1, Mesh.ARRAY_CUSTOM2, Mesh.ARRAY_CUSTOM3]
## L'angle de fusion des normales en degrés de la génération des niveaux de détail (`poser_les_niveaux`) : celui de
## l'import de scène de l'éditeur, `lods/normal_merge_angle` à son défaut (`editor/import/3d/resource_importer_scene.cpp`
## l.2273, Godot 4.7-stable).
const ANGLE_DE_FUSION_DES_NORMALES := 20.0

## La fusion porte la pile des couches reçue (`recevoir_la_pile`).
signal empilee


## Le modèle d'un fichier de `modeles/`, en vol jusqu'à `lue`, puis lu en scène empaquetée (`paquet`) ou en échec
## (`erreurs`).
class Lecture extends RefCounted:
	signal lue
	var en_vol := true
	var paquet: PackedScene = null
	var erreurs: Array[String] = []


## L'instance détachée, libérée si son montage disparaît pendant la préparation de ses textures.
class InstanceEnPreparation extends RefCounted:
	var scene: Node3D

	func _notification(quoi: int) -> void:
		if quoi == NOTIFICATION_PREDELETE and scene != null:
			scene.free()


## Les textures de matière d'un maillage pendant son utilisation.
class TexturesDuMaillage extends RefCounted:
	var _textures: Dictionary

	func _init(textures: Dictionary) -> void:
		_textures = textures


## La réponse de `modeles` retenue.
static var modeles: Dictionary = {}
## La `forme` du listage retenu : celui des fichiers de chaque modèle (`modeles.fichiers`) qui se demande.
static var forme := ""
## Par fichier de `modeles/`, sa `Lecture`, d'un chargement des modèles au suivant.
static var _lectures: Dictionary = {}
## Par emblème, sa texture rastérisée (`texture_de_l_embleme`), d'un chargement des modèles au suivant.
static var _textures: Dictionary = {}

## La base posée, `{}` sans base.
var base: Dictionary = {}
## Par nom, chaque matériau du GLB de la base posée, ceux qu'aucune primitive ne porte compris : une variante qu'une
## surface nomme par sexe (#3188).
var materiaux_de_la_base: Dictionary = {}
var modele: Node3D = null
var squelette: Skeleton3D = null
var lecteur: AnimationPlayer = null
## Le modificateur du squelette de la base qui pose le gabarit de la composition.
var gabarit: GabaritDuSquelette = null
## Les modificateurs du squelette de la base qui posent la main libre sur la seconde prise de l'objet tenu (`SecondePrise`).
var seconde_prise: Array[Node] = []
## La réponse de `composer` retenue, `{}` sans composition : sa `palette`, son `gabarit`, ses `morphes`.
var composee: Dictionary = {}
## Où vont les erreurs de la pose, de l'habillage et des emblèmes.
var erreurs: Array[String] = []
## Par id d'emplacement de montage (l'id d'un point, `ligne/<ligne>` d'une ligne), l'élément monté.
var montes: Dictionary = {}
## Par id d'emplacement monté dont l'élément porte une surface `blason`, l'emblème posé (#3111).
var emblemes: Dictionary = {}
## Par id d'emplacement monté, ses meshes montés.
var pieces: Dictionary = {}
## Par id d'emplacement monté dont l'élément porte une surface `blason`, l'emblème demandé, posé ou non.
var _emblemes_demandes: Dictionary = {}
## Par id d'emplacement monté, les nœuds qui portent ses meshes dans la scène.
var _noeuds: Dictionary = {}
## Par id d'emplacement, le montage en vol (`monter`) : celui d'une autre demande, ou démonté, est jeté.
var _demandes: Dictionary = {}
## La durée de vie des lectures du montage, jusqu'à sa sortie de l'arbre.
var _vie := RefCounted.new()
## Les meshes de la base posée, relevés avant tout montage.
var _pieces_de_la_base: Array[MeshInstance3D] = []
## Les matières locales de ses pièces (`materiau_local`), qu'il tient au-delà de leur vie.
var _locaux: Dictionary = {}
## Par id d'emplacement d'un objet rangé, ses meshes rangés : `{ noeud, piece }`, le nœud `Range_<point>` qui porte le
## mesh et le mesh (`_ranger`).
var _rangements: Dictionary = {}
## Par point offert dont l'attache suit des `poids` (#3844) : par os de ces poids, le repère au repos de l'os du point
## porté par cet os depuis son propre repos (`chaines`, chacune sous le `BoneAttachment3D` de `attaches`), leurs `poids`, et
## les `Portage` des objets rangés au point (`_suivre_les_poids`).
var _suivis: Dictionary = {}
## Le mesh fondu des pièces du modèle (`refondre`), `null` sans lui.
var fusion: MeshInstance3D = null
## Une refonte est-elle demandée pour la fin de l'image (`_demander_la_refonte`) ?
var _refonte_demandee := false
## La pile des couches résolue (`recevoir_la_pile`) : la `signature` de sa demande, son `bilan` et, par maillage de la
## demande, ses tableaux (`maillages`), vides pour une réponse en échec ; `{}` sans elle.
var pile: Dictionary = {}
## La signature de la demande de pile de ce qui est fondu (`_empiler`), `""` sans pile à résoudre.
var _pile_fondue := ""
## La signature de la demande de pile en vol, `""` sans elle.
var _pile_demandee := ""
## Par os du squelette de la base posée, le membre qui le porte (`_membres_des_os_de_la_base`), vide avant qu'un objet
## se range.
var _membres_des_os := PackedInt32Array()
## Par id de prise montée dont l'élément se range à un emplacement de la base, ses nœuds tenus (`tenus`), ceux de sa
## copie rangée (`ranges`) et la ligne `<emplacement>#<prise>` de cette copie dans `_rangements` (`rangement`) : le clip
## joué montre l'un ou l'autre (`poser_le_clip`, #3806).
var _tenus_ranges: Dictionary = {}


## La réponse `reponse` de `modeles` au listage `listage` retenue, avec la `forme` de ce listage : les modèles lus et
## les emblèmes rastérisés sous la précédente sont oubliés.
static func retenir_les_modeles(reponse: Dictionary, listage: Dictionary) -> void:
	modeles = reponse
	forme = listage.get("forme", "")
	_lectures = {}
	_textures = {}


## Le listage des modèles (`GET modeles/listage.json`, `hotes/godot/pont/CONTRAT.md`, « Atelier 3D »), par le pont que `hote`
## rejoint (`PontDuNoyau.requeter`) ; ses erreurs à `recueil`, vide s'il ne se lit pas, panne dite aussi à la console.
static func lister(hote: Node, recueil: Array[String]) -> Dictionary:
	var octets := await (hote.get_node("/root/Pont") as PontDuNoyau).requeter("modeles/listage.json", recueil)
	var listage: Variant = JSON.parse_string(octets.get_string_from_utf8()) if not octets.is_empty() else null
	if not listage is Dictionary:
		recueil.append("listage-illisible : modeles/listage.json")
		push_error("[modeles] %s" % " ; ".join(PackedStringArray(recueil)))
		return {}
	for erreur in listage.get("erreurs", []):
		recueil.append(str(erreur))
	return listage


## La réponse de `pont` à `modeles` sur le listage `listage` (`lister`), `ok` vrai ou faux, `{}` en panne, dont celle
## d'un listage qui ne s'est pas lu (vide), jamais indexé.
static func indexer(pont: PontDuNoyau, listage: Dictionary) -> Dictionary:
	if listage.is_empty():
		return {}
	return pont.appeler("modeles", {manifestes = listage.get("manifestes", {}), osDesRigides = listage.get("osDesRigides", {})})


## Le listage des modèles (`lister`) indexé par le pont que `hote` rejoint (`indexer`) et retenu (`retenir_les_modeles`) :
## `true` une fois retenu ; les erreurs du listage, les refus de l'index et celui du pont à `recueil`, que l'hôte dit en
## panne. Non retenu, aucun corps ne se monte : l'hôte n'entre pas en partie.
static func indexer_les_modeles(hote: Node, recueil: Array[String]) -> bool:
	var listage := await lister(hote, recueil)
	var reponse := indexer(hote.get_node("/root/Pont") as PontDuNoyau, listage)
	if reponse.get("ok") == true:
		retenir_les_modeles(reponse, listage)
		for refus in reponse.refus:
			recueil.append(str(refus))
		return true
	if reponse.get("ok") == false:
		recueil.append(str(reponse.erreur.message))
	return false


## Le premier `Skeleton3D` sous `noeud`, `null` s'il n'en porte aucun.
static func squelette_de(noeud: Node) -> Skeleton3D:
	for candidat in noeud.find_children("*", "Skeleton3D", true, false):
		return candidat as Skeleton3D
	return null


## Le `Portage` d'un point d'attache `{os, position, rotation}` (`hotes/godot/asset/attache.ts`), posé sous `sous`
## par le `BoneAttachment3D` nommé `nom` ; `null` si l'os est absent.
static func attacher(sous: Skeleton3D, declaration: Dictionary, nom: String) -> Node3D:
	if sous.find_bone(declaration.os) == -1:
		return null
	var attache := BoneAttachment3D.new()
	attache.name = nom
	sous.add_child(attache)
	attache.bone_name = declaration.os
	var support := Node3D.new()
	support.name = "Portage"
	support.transform = repere(declaration)
	attache.add_child(support)
	return support


## Le repère d'une attache `{position, rotation}` dans son os : rotation en radians, ordre XYZ de three, R = Rx·Ry·Rz
## (`hotes/godot/asset/attache.ts`, `scripts/personnage-3d/base/anatomie.py`).
static func repere(declaration: Dictionary) -> Transform3D:
	var rotation := Vector3(declaration.rotation[0], declaration.rotation[1], declaration.rotation[2])
	return Transform3D(Basis.from_euler(rotation, EULER_ORDER_XYZ),
		Vector3(declaration.position[0], declaration.position[1], declaration.position[2]))


## Le duplicata du matériau actif de la surface `surface` de `piece`, posé en matériau de surface propre à `piece` et
## tenu dans `locaux`, ceux de son porteur, par id d'instance de pièce : un mesh libéré libère ses matériaux de surface
## avant que le serveur de rendu ne relise son instance (`servers/rendering/renderer_scene_cull.cpp:4415` à 4.7), et le
## porteur, dont les pièces meurent avant lui, les tient jusqu'à la création suivante qui suit leur mort ; `null` si ce
## matériau n'est pas un `BaseMaterial3D`.
static func materiau_local(piece: MeshInstance3D, surface: int, locaux: Dictionary) -> BaseMaterial3D:
	var original := piece.get_active_material(surface) as BaseMaterial3D
	if original == null:
		return null
	for id: int in locaux.keys():
		if not is_instance_id_valid(id):
			locaux.erase(id)
	var local := original.duplicate() as BaseMaterial3D
	piece.set_surface_override_material(surface, local)
	locaux.get_or_add(piece.get_instance_id(), []).append(local)
	return local


## `element` porte-t-il une surface `blason` ?
static func porte_un_blason(element: String) -> bool:
	return modeles.surfaces[element].any(func(surface: Dictionary) -> bool: return surface.get("blason", false))


## Le modèle `id`, de celui de ses fichiers de la réponse retenue (`fichiers`) que nomme la `forme` du listage,
## en instance neuve de sa scène empaquetée, qui porte en métadonnée `MATERIAUX` chaque matériau du GLB par son nom
## (`GLTFState.get_materials`, ceux qu'aucune primitive ne porte compris) : téléchargé et lu une fois par chargement des
## modèles, chaque demande d'un même fichier attendant la première (`_lire`). Les instances d'un même fichier partagent
## ses meshes, ses skins, ses matériaux et ses clips : un porteur qui en change un en fait le sien (`materiau_local`,
## `cuire_les_formes`, `boucler`). `null` (et une erreur à `recueil`) s'il n'y a pas de fichier ou s'il ne se lit pas, et
## un fichier qui ne s'est pas téléchargé se redemande.
func scene_du_modele(id: String, recueil: Array[String], grouper_sur_web := false) -> Node3D:
	var vie := _vie
	if vie == null:
		return null
	if not modeles.fichiers.has(id) or not modeles.fichiers[id].has(forme):
		recueil.append("modele-absent : %s" % id)
		return null
	var fichier: String = modeles.fichiers[id][forme]
	var surfaces: Array = modeles.get("surfaces", {}).get(id, [])
	var lecture: Lecture = _lectures.get(fichier)
	if lecture == null:
		lecture = Lecture.new()
		_lectures[fichier] = lecture
		await _lire(id, fichier, lecture)
	elif lecture.en_vol:
		await lecture.lue
	recueil.append_array(lecture.erreurs)
	if lecture.paquet == null or vie != _vie:
		return null
	var en_preparation := InstanceEnPreparation.new()
	en_preparation.scene = lecture.paquet.instantiate() as Node3D
	await preparer_les_textures(self, en_preparation.scene, surfaces, grouper_sur_web)
	if vie != _vie:
		return null
	var scene := en_preparation.scene
	en_preparation.scene = null
	return scene


## Les textures des matières que portent les maillages de cette instance, tenues par les maillages eux-mêmes.
static func preparer_les_textures(hote: Node, scene: Node3D, surfaces: Array, grouper_sur_web := false) -> void:
	var par_nom := {}
	for surface: Dictionary in surfaces:
		if not surface.get("matiere", "").is_empty():
			par_nom[surface.nom] = surface
	if par_nom.is_empty():
		return
	var maillages := scene.find_children("*", "MeshInstance3D", true, false)
	if scene is MeshInstance3D:
		maillages.append(scene)
	var matieres := {}
	var par_maillage := {}
	for maillage: MeshInstance3D in maillages:
		if maillage.mesh == null:
			continue
		for rang in maillage.mesh.get_surface_count():
			var materiau := maillage.material_override
			if materiau == null:
				materiau = maillage.mesh.surface_get_material(rang)
			if materiau == null or not par_nom.has(materiau.resource_name):
				continue
			var surface: Dictionary = par_nom[materiau.resource_name]
			var neutre: bool = not surface.get("palette", "").is_empty()
			matieres[surface.matiere] = neutre or matieres.get(surface.matiere, false)
			var propres: Dictionary = par_maillage.get_or_add(maillage, {})
			propres[surface.matiere] = neutre or propres.get(surface.matiere, false)
	var textures := await TexturesDeMatiere.preparer(hote, matieres, grouper_sur_web)
	if not is_instance_valid(scene):
		return
	for maillage: MeshInstance3D in par_maillage:
		var propres := {}
		for matiere: String in par_maillage[maillage]:
			for chemin in TexturesDeMatiere.chemins_de(matiere, par_maillage[maillage][matiere]):
				if textures.has(chemin):
					propres[chemin] = textures[chemin]
		if not propres.is_empty():
			maillage.set_meta(&"textures_de_matiere", TexturesDuMaillage.new(propres))


## Le fichier `fichier` du modèle `id` téléchargé puis mis en scène empaquetée de `lecture`, chargé s'il est une scène
## fabriquée (`_paquet_charge`), lu s'il est un GLB (`_paquet_lu`) ; la lecture oubliée s'il ne s'est pas téléchargé.
func _lire(id: String, fichier: String, lecture: Lecture) -> void:
	var fabrique := forme == FORME_SCENE
	var octets := await (get_node("/root/Pont") as PontDuNoyau).requeter("modeles/%s" % fichier, lecture.erreurs)
	if octets.is_empty():
		if _lectures.get(fichier) == lecture:
			_lectures.erase(fichier)
	elif fabrique:
		lecture.paquet = _paquet_charge(id, octets, lecture.erreurs)
	else:
		lecture.paquet = _paquet_lu(id, octets, lecture.erreurs)
	lecture.en_vol = false
	lecture.lue.emit()


## Les `octets` de la scène fabriquée du modèle `id` (`FabriqueDeModeles`) en scène empaquetée, `null` (et une erreur à
## `recueil`) s'ils ne se chargent pas. Godot ne charge une ressource que d'un fichier : les octets passent par un
## fichier temporaire, retiré à la sortie. La scène se charge hors du cache des ressources et perd le chemin de ce
## fichier : ses instances n'ont pas de fichier de scène (`Node.scene_file_path`), comme celles d'un GLB lu.
static func _paquet_charge(id: String, octets: PackedByteArray, recueil: Array[String]) -> PackedScene:
	var fichier := FileAccess.create_temp(FileAccess.WRITE, "modele", "scn")
	if fichier == null:
		recueil.append("scene-illisible : %s (%s)" % [id, error_string(FileAccess.get_open_error())])
		return null
	fichier.store_buffer(octets)
	fichier.flush()
	var paquet := ResourceLoader.load(fichier.get_path(), "PackedScene", ResourceLoader.CACHE_MODE_IGNORE) as PackedScene
	if paquet == null:
		recueil.append("scene-illisible : %s" % id)
		return null
	paquet.resource_path = ""
	return paquet


## Les `octets` du GLB du modèle `id` en scène empaquetée (`PackedScene.pack`) de sa scène lue (`scene_lue`), `null` (et
## une erreur à `recueil`) s'ils ne se lisent pas.
static func _paquet_lu(id: String, octets: PackedByteArray, recueil: Array[String]) -> PackedScene:
	var scene := scene_lue(id, octets, recueil)
	if scene == null:
		return null
	var paquet := PackedScene.new()
	var code := paquet.pack(scene)
	scene.free()
	if code != OK:
		recueil.append("glb-illisible : %s (%s)" % [id, error_string(code)])
		return null
	return paquet


## Les `octets` du GLB du modèle `id` en scène, `MATERIAUX` posé à sa racine, `null` (et une erreur à `recueil`) s'ils ne
## se lisent pas. Chaque mesh y porte ses niveaux de détail (`poser_les_niveaux`). Chaque matière qui laisse voir
## (`opacity` de sa matière, #4471) s'y dessine à `PRIORITE_DE_CE_QUI_LAISSE_VOIR`. Chaque liaison d'un skin y porte le nom de son os (#3086, D4 ;
## `GLTFDocument.IMPORT_FLAG_USE_NAMED_SKIN_BINDS`, `modules/gltf/gltf_document.cpp` `_create_skins`,
## `scene/3d/skeleton_3d.cpp` `NOTIFICATION_UPDATE_SKELETON`, Godot 4.7-stable).
static func scene_lue(id: String, octets: PackedByteArray, recueil: Array[String]) -> Node3D:
	var document := GLTFDocument.new()
	var etat := GLTFState.new()
	etat.handle_binary_image_mode = GLTFState.HANDLE_BINARY_IMAGE_MODE_EMBED_AS_UNCOMPRESSED
	var code := document.append_from_buffer(octets, "", etat, GLTFDocument.IMPORT_FLAG_USE_NAMED_SKIN_BINDS)
	if code != OK:
		recueil.append("glb-illisible : %s (%s)" % [id, error_string(code)])
		return null
	for maillage in etat.get_meshes():
		poser_les_niveaux(maillage.mesh)
	var scene := document.generate_scene(etat) as Node3D
	if scene == null:
		recueil.append("glb-illisible : %s (scène vide)" % id)
		return null
	var par_nom := {}
	for materiau in etat.get_materials():
		par_nom[materiau.resource_name] = materiau
		if (materiau as BaseMaterial3D).transparency != BaseMaterial3D.TRANSPARENCY_DISABLED:
			materiau.render_priority = PRIORITE_DE_CE_QUI_LAISSE_VOIR
	scene.set_meta(MATERIAUX, par_nom)
	return scene


## Les niveaux de détail de `maillage` générés (`ImporterMesh.generate_lods`, #4413) : son mesh rendu
## (`ImporterMesh.get_mesh`) porte, par surface, des index simplifiés que le rendu choisit selon la taille du mesh à
## l'écran (`Viewport.mesh_lod_threshold`) ; ses sommets, ses os, ses poids et ses shape keys restent, et le niveau 0
## est le mesh entier. Seule couture des niveaux de détail : la lecture d'un GLB (`scene_lue`), la cuisson des formes
## (`cuire_les_formes`), la fusion (`refondre`) et la copie d'une pièce coupée d'un véhicule
## (`MontageDeVehicule._porter_la_hauteur`) y passent.
static func poser_les_niveaux(maillage: ImporterMesh) -> void:
	# normal_split_angle : ignoré par Godot 4.7 (doc de `ImporterMesh.generate_lods`).
	maillage.generate_lods(ANGLE_DE_FUSION_DES_NORMALES, 0.0, [])


## Chaque clip de `noms` que porte `lecteur` mis en boucle pour ce lecteur seul : les instances d'un même modèle partagent
## leurs clips (`scene_du_modele`). La bibliothèque qui en porte un est remplacée par une bibliothèque propre au lecteur,
## qui porte les mêmes clips, sauf chaque clip à boucler, copié puis bouclé ; un clip déjà en boucle reste.
static func boucler(lecteur: AnimationPlayer, noms: Array) -> void:
	var a_copier := {}
	for nom: String in noms:
		if lecteur.has_animation(nom) and lecteur.get_animation(nom).loop_mode != Animation.LOOP_LINEAR:
			var clip := lecteur.get_animation(nom)
			a_copier.get_or_add(lecteur.find_animation_library(clip), []).append(clip)
	for cle: StringName in a_copier:
		var partagee := lecteur.get_animation_library(cle)
		var propre := AnimationLibrary.new()
		for local in partagee.get_animation_list():
			var clip := partagee.get_animation(local)
			if clip in a_copier[cle]:
				clip = clip.duplicate() as Animation
				clip.loop_mode = Animation.LOOP_LINEAR
			propre.add_animation(local, clip)
		lecteur.remove_animation_library(cle)
		lecteur.add_animation_library(cle, propre)


## Sorti de l'arbre avec son combattant ou son atelier, qui n'y reviennent pas (#4195) : chaque montage en vol est
## jeté (`_demandes`, `monter`), sa refonte demandée (`_refondre_la_demande`) et la pile qu'il attend du pont
## (`recevoir_la_pile`) aussi.
func _exit_tree() -> void:
	_vie = null
	_demandes.clear()
	_refonte_demandee = false
	_pile_fondue = ""


## Le montage ramené à aucun modèle : ni squelette ni lecteur, ni élément monté, ni demande de montage en vol.
func vider() -> void:
	if modele != null:
		remove_child(modele)
		modele.queue_free()
	modele = null
	materiaux_de_la_base = {}
	_pieces_de_la_base.clear()
	_membres_des_os.clear()
	squelette = null
	lecteur = null
	gabarit = null
	seconde_prise.clear()
	pieces.clear()
	_noeuds.clear()
	_rangements.clear()
	_suivis.clear()
	montes.clear()
	emblemes.clear()
	_emblemes_demandes.clear()
	_demandes.clear()
	_tenus_ranges.clear()
	fusion = null


## La base `posee` retenue et, si `scene` (son GLB en scène) n'est pas nulle, posée sous ce nœud : ses matériaux
## (`MATERIAUX`) et ses meshes relevés, habillés de la palette de la composition, son squelette (`squelette-absent` aux
## erreurs sans lui), qui reçoit le modificateur du gabarit, et son lecteur de clips. Ses modificateurs ne jouent que
## sur une pose changée (`MODIFIER_CALLBACK_MODE_PROCESS_MANUAL`, `Skeleton3D::_make_dirty`, Godot 4.7-stable) : à
## chaque image (`PROCESS_IDLE`), le gabarit reposerait les os et le squelette remettrait chaque peau à jour, clip en
## pause compris.
func poser_le_modele(posee: Dictionary, scene: Node3D) -> void:
	base = posee
	if scene == null:
		return
	modele = scene
	materiaux_de_la_base = scene.get_meta(MATERIAUX, {})
	add_child(scene)
	_pieces_de_la_base.assign(scene.find_children("*", "MeshInstance3D", true, false))
	_membres_des_os.clear()
	squelette = squelette_de(scene)
	for candidat in scene.find_children("*", "AnimationPlayer", true, false):
		lecteur = candidat as AnimationPlayer
		break
	habiller_la_base()
	if squelette == null:
		erreurs.append("squelette-absent : %s" % base.id)
		return
	squelette.modifier_callback_mode_process = Skeleton3D.MODIFIER_CALLBACK_MODE_PROCESS_MANUAL
	gabarit = GabaritDuSquelette.new()
	gabarit.lecteur = lecteur
	squelette.add_child(gabarit)
	squelette.skeleton_updated.connect(_suivre_les_poids, CONNECT_DEFERRED)


## Par ligne de `montes` de la composition retenue, sa première entrée qui monte un élément.
func cibles() -> Dictionary:
	var retenues := {}
	for monte in composee.get("montes", []):
		if monte.element != null and not retenues.has(monte.ligne):
			retenues[monte.ligne] = monte
	return retenues


## L'emplacement `id` démonté avec son emblème ; le montage en vol qu'il attendait est jeté (`_demandes`).
func demonter(id: String) -> void:
	_demandes.erase(id)
	for noeud in _noeuds.get(id, []):
		noeud.free()
	_noeuds.erase(id)
	_rangements.erase(id)
	if _tenus_ranges.has(id):
		_rangements.erase(_tenus_ranges[id].rangement)
	_tenus_ranges.erase(id)
	pieces.erase(id)
	montes.erase(id)
	emblemes.erase(id)
	_emblemes_demandes.erase(id)
	_ranger()
	masquer_les_zones_couvertes()
	poser_la_seconde_prise()


## @contrat Atelier 3D
## Au montage d'un élément, à un point ou à une ligne, Godot instancie son GLB et monte chacun de ses meshes (#3086,
## D4) : un mesh rigide passe sous un os sous l'os de la base de même nom, à sa position locale, comme l'évaluateur
## (`asset/evaluateur/evaluer.ts`, `monter`) ; un mesh skinné passe sous le `Skeleton3D` de la base, qui devient son
## `skeleton`, et son skin se lie par NOM d'os : le GLB se charge avec le drapeau
## `GLTFDocument.IMPORT_FLAG_USE_NAMED_SKIN_BINDS` d'`append_from_buffer`, qui donne à chaque liaison le nom du nœud
## de son joint, sans indice d'os (`Skin.add_named_bind` ; `modules/gltf/gltf_document.cpp` `_create_skins`, Godot
## 4.7-stable), et le squelette de la base résout une liaison nommée par le nom de ses os, avant tout indice
## (`scene/3d/skeleton_3d.cpp`, `NOTIFICATION_UPDATE_SKELETON`, Godot 4.7-stable), quels que soient l'ordre des joints
## et celui des nœuds du GLB de l'élément. Sans ce drapeau, chaque liaison porterait l'indice de son os dans le
## squelette du GLB de l'élément, que l'import range par indice de nœud (`modules/gltf/skin_tool.cpp`
## `_create_skeletons`), et que rien ne relie aux os de la base. Un mesh à la racine, ni pendu à un os ni skinné,
## n'est pas monté. Chaque os qu'un mesh nomme (l'os de son attache, ou le nom d'une liaison de son skin) et que la
## base n'a pas ajoute `os-absent : <os>` aux `erreurs`, et l'élément n'est pas monté ; un élément sans mesh à monter
## ajoute `element-sans-piece : <element>` et n'est pas monté.

## L'emplacement `id` démonté, puis `element` monté une fois son GLB chargé, si aucune autre demande ne l'a remplacé à
## cet emplacement (#3086, D4) : chaque mesh rigide pendu à un os du GLB, à sa transformation locale, sous l'os de même
## nom de la base (`hotes/godot/asset/evaluateur/evaluer.ts` `monter`) ; chaque mesh skinné sous le squelette de la
## base, son skin lié par nom d'os (`scene_lue`). Rien de monté s'il n'a aucun mesh à monter, ou si un os que ses
## meshes nomment manque à la base : chacun va à `recueil`. Monté, il reçoit les morphes de la composition ; rend s'il
## l'est. En vol dans `_demandes` jusqu'à sa sortie, qui demande la refonte, sauf jeté par une autre demande.
func monter(id: String, element: String, recueil: Array[String]) -> bool:
	demonter(id)
	var demande := RefCounted.new()
	_demandes[id] = demande
	var sous := squelette
	if sous == null:
		return _echouer(id)
	var scene := await scene_du_modele(element, recueil)
	if demande != _demandes.get(id):
		if scene != null:
			scene.free()
		return false
	if scene == null:
		return _echouer(id)
	var trouvees: Array[MeshInstance3D] = []
	var os_des_pieces: Array[Array] = []
	var absents: Array[String] = []
	for noeud in scene.find_children("*", "MeshInstance3D", true, false):
		var piece := noeud as MeshInstance3D
		var noms := _os_de_la_piece(piece)
		if noms.is_empty():
			continue
		trouvees.append(piece)
		os_des_pieces.append(noms)
		for nom in noms:
			if sous.find_bone(nom) == -1 and not nom in absents:
				absents.append(nom)
	for nom in absents:
		recueil.append("os-absent : %s" % nom)
	if trouvees.is_empty():
		recueil.append("element-sans-piece : %s" % element)
	if trouvees.is_empty() or not absents.is_empty():
		scene.free()
		return _echouer(id)
	var noeuds: Array[Node] = []
	for rang in trouvees.size():
		noeuds.append(_poser_la_piece(trouvees[rang], os_des_pieces[rang], sous, id))
	scene.free()
	var rangees: Array[MeshInstance3D] = []
	var noeuds_ranges: Array[Node] = []
	var rangement := _rangement_du_tenu(id, element)
	var ligne := ""
	if not rangement.is_empty():
		ligne = "%s#%s" % [rangement.id, id]
		var copie := await scene_du_modele(element, recueil)
		if demande != _demandes.get(id):
			for noeud in noeuds:
				noeud.free()
			if copie != null:
				copie.free()
			return false
		if copie != null:
			for noeud in copie.find_children("*", "MeshInstance3D", true, false):
				var piece := noeud as MeshInstance3D
				var noms := _os_de_la_piece(piece)
				if not noms.is_empty():
					rangees.append(piece)
					noeuds_ranges.append(_poser_la_piece(piece, noms, sous, ligne))
			copie.free()
	var toutes := trouvees.duplicate()
	toutes.append_array(rangees)
	pieces[id] = toutes
	var tous := noeuds.duplicate()
	tous.append_array(noeuds_ranges)
	_noeuds[id] = tous
	if not noeuds_ranges.is_empty():
		_tenus_ranges[id] = {tenus = noeuds, ranges = noeuds_ranges, rangement = ligne}
	montes[id] = element
	_demandes.erase(id)
	_ranger()
	poser_les_morphes()
	masquer_les_zones_couvertes()
	poser_la_seconde_prise()
	return true


## L'échec du montage en vol à l'emplacement `id` : sorti de `_demandes`, sa refonte demandée ; rend `false`.
func _echouer(id: String) -> bool:
	_demandes.erase(id)
	_demander_la_refonte()
	return false


## Le premier emplacement de la base posée où se range `element`, monté à la prise `id` (les `elements` de ce point,
## `emplacementsDeRangement` de sa forme), `{}` si `id` n'est pas une prise ou si l'élément ne se range nulle part.
func _rangement_du_tenu(id: String, element: String) -> Dictionary:
	if _point(id).get("genre") != "prise":
		return {}
	for point in base.get("points", []):
		if point.genre == "emplacement" and element in point.elements:
			return point
	return {}


## @contrat Atelier 3D
## Un vêtement masque ce qu'il couvre (#2972) : à chaque montage et démontage,
## `MontageDeComposition.masquer_les_zones_couvertes` cache chaque mesh de zone (`extras.zone` de son nœud glTF, que
## Godot importe en métadonnée `extras`), de la base ou d'un élément monté, dont la zone est couverte (`couvre` de
## `couches`) par un élément monté qui masque son porteur (`masque`), et le montre sinon ; toute couche masque la
## base. La chemise sous le pourpoint ne montre ainsi que les pièces de ses zones qu'il ne couvre pas, son col.
## Évaluateur : `sansLesZonesMasquees` (`asset/evaluateur/gardes/traversee.ts`).

## Chaque mesh de zone (`extras.zone`), de la base ou d'un élément monté, caché si un élément monté couvre sa zone et
## masque son porteur (`couvre` et `masque` de `couches` dans `modeles`, #2972), montré sinon ; la base est masquée par
## toute couche. Les pièces se refondent (`refondre`).
func masquer_les_zones_couvertes() -> void:
	var couches: Dictionary = modeles.get("couches", {})
	var porteurs: Array = [[_pieces_de_la_base, null]]
	for id in pieces:
		porteurs.append([pieces[id], montes[id]])
	for porteur in porteurs:
		for piece: MeshInstance3D in porteur[0]:
			var zone: Variant = piece.get_meta("extras", {}).get("zone")
			if zone != null:
				piece.visible = not montes.values().any(func(par: String) -> bool: return _masque(couches.get(par, {}), porteur[1], zone))
	_demander_la_refonte()


## La couche `couche` cache-t-elle la zone `zone` de `porteur`, un élément ou la base (`null`) ?
static func _masque(couche: Dictionary, porteur: Variant, zone: String) -> bool:
	return zone in couche.get("couvre", []) and (porteur == null or porteur in couche.get("masque", []))


## @contrat Atelier 3D
## Un élément monté à la prise `main` qui a une seconde prise (`secondesPrises` de `modeles`) se tient des deux mains
## tant que la prise `secondaire` ne monte rien (#3319) : `MontageDeComposition.poser_la_seconde_prise`
## (`projet/scripts/montage_de_composition.gd`), rappelée à chaque montage et démontage, pose sous le squelette, après le
## gabarit, les modificateurs natifs de `SecondePrise.poser` (`projet/scripts/seconde_prise.gd`, tenus dans
## `seconde_prise`), et les retire sinon. Dans l'ordre : un `ModifierBoneTarget3D` suit l'os de la prise `main` et porte
## le repère de la seconde prise, puis celui où l'os de la prise `secondaire` la tient ; un `FABRIK3D` y ploie le bras de la
## main `secondaire` (l'os de la prise `secondaire` et ses deux parents), en partant chaque fois de la pose du clip ; un
## `CopyTransformModifier3D` donne enfin à l'os de la main `secondaire` l'orientation de ce repère, et à chacun de ses
## descendants la rotation de son homologue sous la main `main`, appariés enfant par enfant, en même nombre (le poing de
## la main qui tient). La recette autonome `projet/recettes/seconde-prise.gd` le vérifie à 1 mm. Le clip engagé règle la
## tenue à chaque lancement (`animation_started` du lecteur), montage et démontage (`MontageDeComposition.poser_le_clip`,
## #3806) : ces modificateurs ne jouent que sous un clip de `clipsDeuxMains` du maniement de l'objet tenu, qui pose déjà
## les deux mains sur la seconde prise de son maniement, ou sans clip engagé. Un objet tenu à une prise, monté aussi, en
## copie cachée, au premier emplacement de la base où il se range (les `elements` de ce point), passe à cet emplacement
## sous un clip dont le geste occupe sa prise (`prisesOccupees` de la base) ; l'objet tenu des deux mains y passe sous
## tout clip qui n'est pas dérivé à deux mains, la main droite seule le tenant à son talon, même sur un emplacement qui
## porte déjà un objet. La recette autonome `projet/recettes/seconde-prise.gd` le vérifie aussi. Le repos de l'atelier est le
## clip `repos` de la composition montée (`MontageDeComposition.clip`), à deux mains sous une seconde prise : il se joue à
## la pose d'une base sans clip de reprise et à l'arrêt de la marche ; un montage ou un démontage passe le clip engagé à
## celui de son rôle sous la nouvelle tenue, en lecture ou en pause comme lui (`_jouer_le_repos`, `_rejouer`,
## `projet/scripts/atelier.gd`). La recette autonome `projet/recettes/repos-de-l-atelier.gd` le vérifie.

## La main de la prise `secondaire` posée sur la seconde prise de l'élément monté à la prise `main` (`secondesPrises` de
## `modeles`, #3319), si la prise `secondaire` ne tient rien ; aucune sinon.
func poser_la_seconde_prise() -> void:
	for modificateur in seconde_prise:
		modificateur.free()
	seconde_prise.clear()
	var seconde: Variant = modeles.get("secondesPrises", {}).get(montes.get("main", VIDE))
	var tenante := _point("main")
	var libre := _point("secondaire")
	if squelette != null and seconde != null and not montes.has("secondaire") and not tenante.is_empty() and not libre.is_empty():
		seconde_prise = SecondePrise.poser(squelette, tenante.attache, libre.attache, seconde.repere)
	poser_le_clip()


## Le clip engagé au lecteur posé sur la tenue (#3806), à chaque lancement de clip (`animation_started`), montage et
## démontage : la main libre ne tient la seconde prise (`seconde_prise`) que sous un clip de `clipsDeuxMains` du
## maniement de l'objet tenu, ou sans clip engagé ; l'objet tenu à une prise se range à son emplacement
## (`_tenus_ranges`) si le clip occupe cette prise (`prisesOccupees`), et l'objet tenu des deux mains sous tout clip
## qui n'est pas dérivé à deux mains : la main droite seule le tiendrait à son talon. Un emplacement qui porte déjà un
## objet le reçoit aussi.
func poser_le_clip(_clip: StringName = &"") -> void:
	if lecteur != null and not lecteur.animation_started.is_connected(poser_le_clip):
		lecteur.animation_started.connect(poser_le_clip)
	var engage := String(lecteur.assigned_animation) if lecteur != null else ""
	var a_deux_mains := not seconde_prise.is_empty()
	var derives: Array = base.get("clipsDeuxMains", {}).get(modeles.secondesPrises[montes.main].maniement, {}).values() if a_deux_mains else []
	var tenu_a_deux_mains := engage == "" or engage in derives
	for modificateur in seconde_prise:
		modificateur.active = tenu_a_deux_mains
	var occupees: Array = base.get("prisesOccupees", {}).get(engage, [])
	for id in _tenus_ranges:
		var objet: Dictionary = _tenus_ranges[id]
		var rangee: bool = id in occupees or (id == "main" and a_deux_mains and not tenu_a_deux_mains)
		if objet.ranges[0].visible == rangee and objet.tenus[0].visible != rangee:
			continue
		for noeud: Node3D in objet.tenus:
			noeud.visible = not rangee
		for noeud: Node3D in objet.ranges:
			noeud.visible = rangee
		_demander_la_refonte()


## Le clip du rôle `role` de la base posée : tant que la main libre tient la seconde prise (`seconde_prise`), celui de
## `clipsDeuxMains` sous le maniement de l'élément tenu (`secondesPrises` de `modeles`) ; celui de `clips` sinon, ou faute
## de clip à deux mains pour ce maniement et ce rôle ; `""` sans clip.
func clip(role: String) -> String:
	var clips: Dictionary = base.get("clips", {})
	if seconde_prise.is_empty():
		return clips.get(role, "")
	var maniement: Variant = modeles.secondesPrises[montes.main].maniement
	return base.get("clipsDeuxMains", {}).get(maniement, {}).get(role, clips.get(role, ""))


## La durée (s) d'un pas de `metres` mètres d'un chemin (#3822) à la vitesse au sol de la base posée (`vitesseAuSol` de
## `modeles`) à l'échelle de vitesse du gabarit composé (`echelleDeVitesse`, neutre sans gabarit,
## `MiseEnPage.duree_du_pas`).
func duree_du_pas(metres: float) -> float:
	return MiseEnPage.duree_du_pas(metres, base.vitesseAuSol, composee.get("gabarit", {}).get("echelleDeVitesse", MarcheDeLAtelier.VITESSE_NEUTRE))


## Les tables rôle → clip de la base posée : `clips`, puis celle de chaque maniement de `clipsDeuxMains`.
func tables_de_clips() -> Array[Dictionary]:
	var tables: Array[Dictionary] = [base.get("clips", {})]
	tables.append_array(base.get("clipsDeuxMains", {}).values())
	return tables


## Le rôle du clip `nom` dans une table de la base posée (`tables_de_clips`), `""` s'il n'en joue aucun.
func role_du_clip(nom: String) -> String:
	for table: Dictionary in tables_de_clips():
		var role: Variant = table.find_key(nom)
		if role != null:
			return role
	return ""


## Le rôle du clip engagé au lecteur (`role_du_clip`) quand la tenue posée lui donne un autre clip (`clip`) ; `""` sinon,
## ou sans clip engagé.
func role_a_rejouer() -> String:
	if lecteur == null or lecteur.assigned_animation == "":
		return ""
	var role := role_du_clip(lecteur.assigned_animation)
	return "" if role == "" or clip(role) == lecteur.assigned_animation else role


## Les os qui portent `piece` : celui de son `BoneAttachment3D` pour un mesh rigide (l'import glTF le pose sous l'attache
## de son os) ; pour un mesh skinné, le nom de chaque liaison du skin de son auteur (`Skin.get_bind_name`, posé à
## l'import par `scene_lue`, `_skin_de_l_auteur`) ; aucun pour un mesh à la racine.
func _os_de_la_piece(piece: MeshInstance3D) -> Array[String]:
	var noms: Array[String] = []
	var skin := _skin_de_l_auteur(piece)
	if skin != null:
		for liaison in skin.get_bind_count():
			noms.append(String(skin.get_bind_name(liaison)))
	elif piece.get_parent() is BoneAttachment3D:
		noms.append((piece.get_parent() as BoneAttachment3D).bone_name)
	return noms


## `piece`, qui pend aux os `noms`, posée sur `sous`, le squelette de la base, pour l'emplacement `id` : rigide, sous un
## os de même nom que le sien ; tenue (son os est celui d'une prise), reposée du repère de sa prise d'origine dans celui
## de la prise `id`, sans miroir, ou rangée à l'emplacement `id` (`_ranger`) (#3319, `CONTRAT.md`) ; un fourreau
## (`extras.fourreau`) n'est montré que rangé ; skinnée, sous le squelette, son skin lié par nom dès l'import
## (`scene_lue`). Le nœud qui la porte dans la scène.
func _poser_la_piece(piece: MeshInstance3D, noms: Array[String], sous: Skeleton3D, id: String) -> Node:
	piece.owner = null
	if piece.skin == null:
		var nom := ("Monte_%s_%s" % [id, piece.name]).validate_node_name()
		var cible := _point(id)
		var origine := _prise_de_l_os(noms[0])
		var reposee := not cible.is_empty() and not origine.is_empty()
		var rangee: bool = reposee and cible.genre == "emplacement" and cible.attache.os != noms[0]
		if piece.get_meta("extras", {}).get("fourreau", false):
			piece.visible = rangee
		if not rangee and not (reposee and cible.genre == "prise"):
			var support := attacher(sous, {os = noms[0], position = ORIGINE, rotation = ORIGINE}, nom)
			piece.reparent(support, false)
			return support.get_parent()
		var relais := Node3D.new()
		relais.name = "DepuisLaPrise_%s" % origine.id
		relais.transform = repere(origine.attache).affine_inverse()
		if cible.genre == "prise":
			var portage := attacher(sous, cible.attache, nom)
			portage.add_child(relais)
			piece.reparent(relais, false)
			return portage.get_parent()
		var rangement := Node3D.new()
		rangement.name = "Range_%s" % cible.id
		attacher(sous, {os = cible.attache.os, position = ORIGINE, rotation = ORIGINE}, nom).add_child(rangement)
		rangement.add_child(relais)
		piece.reparent(relais, false)
		_rangements.get_or_add(id, []).append({noeud = rangement, piece = piece})
		return rangement.get_parent().get_parent()
	piece.reparent(sous, false)
	piece.skeleton = piece.get_path_to(sous)
	return piece


## Le point d'accroche `id` de la base posée, emplacement ou prise ; pour la ligne `<point>#<rang>` d'un objet suivant
## au même point (`composerSurLaBase`), la case de ce rang si une pièce l'offre, sinon le point `<point>` ; `{}` si aucun.
func _point(id: String) -> Dictionary:
	for cherche in [id, id.get_slice("#", 0)]:
		for point in base.get("points", []):
			if point.id == cherche:
				return point
	return {}


## Le repère du point `point` (`_point`) : le sien si la base l'offre ; offert par des pièces (`offertPar`), celui de la
## pièce qui l'offre (`_offrant_du_point`), `{}` si aucune n'est montée.
func _attache_du_point(point: Dictionary) -> Dictionary:
	if not point.has("offertPar"):
		return point.attache
	var offrant := _offrant_du_point(point)
	return point.offertPar[offrant] if offrant != "" else {}


## L'élément de la première pièce montée qui offre le point `point` (`offertPar`), vide si la base l'offre ou si aucune
## ne l'est.
func _offrant_du_point(point: Dictionary) -> String:
	for element: String in montes.values():
		if point.get("offertPar", {}).has(element):
			return element
	return ""


## @contrat Atelier 3D
## Godot range un objet à un emplacement (`bases` de `modeles`) : le +Y de sa prise vers le bas du
## personnage, son +Z sur la normale sortante de l'emplacement (sa position hors de l'axe de l'os, à défaut l'avant),
## sa poignée (l'origine de sa prise) sur l'emplacement (`MiseEnPage.axe_de_rangement`), ou, pour une arme au fourreau,
## le haut de son fourreau, la poignée au-dessus (`_suspension`), tous ses meshes ensemble ; à plat, tourné d'un quart
## de tour autour de ce +Y si sa boîte est moins large sur X que sur Z. Les objets rangés à un
## même point (le point, puis chaque ligne `<point>#<rang>`, section « Composition d'un personnage ») s'y posent côte à
## côte autour de l'axe de l'os, le premier sur l'emplacement, chaque suivant vers l'avant du personnage, tourné autour
## de l'axe de l'os pour que ses sommets posés passent à 2 cm, ramenés à la distance de l'emplacement à l'axe, de ceux du
## précédent (sur l'axe de l'os, décalé de 2 cm entre leurs boîtes le long de l'axe X du rangement). Chacun s'appuie sur
## ce qui est porté dessous, la base et les éléments skinnés montés au repos, que vise, par case de 2 cm de l'objet, une
## visée le long de la normale sortante : reculé sur la normale sortante pour que sa face arrière passe à 5 mm au-dessus
## de ce qui est porté de son haut à 5 cm sous son attache (sa poignée ou le haut de son fourreau), puis pivoté
## autour du +X de sa prise, le bas vers l'extérieur, pour passer de même au-dessus de ce qui est porté plus bas ; sans
## rien dessous, sa face arrière à 5 mm de l'emplacement. Une face que porte un avant-bras ou une main (l'os qui porte
## le plus de son poids de peau a sa zone, ou celle d'un ancêtre, dans `Noyau.ZONES_DES_MEMBRES`) ne porte pas l'objet, sauf
## à un emplacement de ce même membre : la visée passe au-delà (#4351). À un emplacement qu'offre une pièce, qui le
## pose elle-même (une case dans une hotte), l'objet ne descend pas plus bas, et de cette pièce ne compte que ce qu'elle
## porte sous l'emplacement, jamais une paroi au-dessus
## (`MiseEnPage.recul_sur_la_case`, `pivot_sur_la_case`, recette `projet/recettes/prise-reposee.gd`). Un mesh rigide
## qui porte `extras.fourreau` (le fourreau d'une arme, `scripts/personnage-3d/element/lame.py`) n'est montré que
## l'objet rangé. Un objet dont la boîte ainsi pendue descend sous le sol de la pose de repos (la hauteur de
## l'emplacement au-dessus de y = 0) passe en bandoulière : le +Y de sa prise (le fer d'une hallebarde) vers le haut,
## penché de 30° vers la droite du personnage (-X du squelette), le milieu de sa boîte sur l'emplacement, appuyé de même
## (`MiseEnPage.biais_de_rangement`). Un emplacement qu'offre une pièce (`offertPar` du point, #3844) ne range un objet
## que sous une pièce montée qui l'offre, à son repère, et le cache sinon ; s'il porte des `poids`, ses objets suivent,
## posé ou non, le mélange des déplacements de ces os depuis leur repos, comme un sommet de la pièce
## (`_suivre_les_poids`) ; la ligne `<point>#<rang>` va à la case de ce rang si une pièce l'offre, seule, et se pose sinon à côté des autres
## objets du point.
## Cette pose ne se calcule nulle part ailleurs : l'évaluateur (`asset/evaluer.mjs --preset`) et le rendu de contrôle
## (`scripts/personnage-3d/rendu.py --preset`) la lisent du montage lui-même, monté sans écran par
## `projet/outils/poses_des_ranges.gd` sur les GLB qu'ils reçoivent, à chaque instant qu'ils mesurent ou rendent
## (`asset/posesDesRanges.mjs`, recette `projet/recettes/poses-des-ranges.gd`, #4351).

## Chaque objet rangé posé à son emplacement : les objets d'un même point (`<point>`, puis `<point>#<rang>` par rang,
## `composerSurLaBase`) côte à côte autour de l'axe de l'os, le premier sur le point, chaque suivant vers l'avant du
## personnage (`MiseEnPage.sens_vers_l_avant`) : tourné autour de l'axe de l'os pour que ses sommets posés passent à
## `JEU_ENTRE_RANGES` de ceux du précédent (`MiseEnPage.tour_a_cote`, en `PASSES_DE_TOUR` corrections depuis
## l'écart de leurs boîtes, `MiseEnPage.decalage_a_cote`), ou, sur l'axe, décalé le long de l'axe X du rangement ;
## un objet que ce tour sortirait de la place du point (`MiseEnPage.tour_dans_la_place`) se pose sur le point, appuyé
## sur les objets déjà posés au point comme sur ce qui est porté (`_porte_range`) ;
## chaque objet à plat, sa plus petite largeur sur la normale sortante (`MiseEnPage.lacet_a_plat`), appuyé sur ce qui
## est porté dessous (`_poser_range`), les meshes d'un objet ensemble ; un objet qui pendrait jusqu'au sol de la pose de
## repos passe en bandoulière (`MiseEnPage.biais_de_rangement`, vers `DROITE_DU_PERSONNAGE`), le milieu de sa boîte sur
## l'emplacement (`MiseEnPage.centre_en_bandouliere`).
func _ranger() -> void:
	for suivi: Dictionary in _suivis.values():
		for attache: Node in suivi.attaches:
			attache.free()
	_suivis.clear()
	var par_point := {}
	for id: String in _rangements:
		par_point.get_or_add(_point(id).id, []).append(id)
	if par_point.is_empty():
		return
	var portes := _portes_au_repos()
	for point: String in par_point:
		var attache := _attache_du_point(_point(point))
		var offrant := _offrant_du_point(_point(point))
		var portages: Array[Node3D] = []
		for id: String in par_point[point]:
			for rangee in _rangements[id]:
				rangee.noeud.visible = not attache.is_empty()
				var portage: Node3D = rangee.noeud.get_parent()
				portage.top_level = attache.has("poids")
				portage.transform = Transform3D.IDENTITY
				portages.append(portage)
				if not attache.is_empty():
					(portage.get_parent() as BoneAttachment3D).bone_name = attache.os
		if attache.is_empty():
			continue
		if attache.has("poids"):
			_suivis[point] = _suivi(point, attache, portages)
		var os := squelette.get_bone_global_rest(squelette.find_bone(attache.os))
		var emplacement := repere(attache)
		var sens := MiseEnPage.sens_vers_l_avant(os.basis, MiseEnPage.axe_de_rangement(emplacement.basis, emplacement.origin, Vector3.AXIS_X))
		var depuis := MiseEnPage.azimut(emplacement.origin, 0.0)
		var hauteur := MiseEnPage.hauteur_au_sol(os.basis, emplacement.origin, os.origin.y)
		var droite := MiseEnPage.dans_la_base(_repere_de_rangement(attache, 0.0, 0.0).basis, MiseEnPage.dans_la_base(os.basis, DROITE_DU_PERSONNAGE))
		var ids: Array = par_point[point]
		ids.sort_custom(func(a: String, b: String) -> bool: return a.naturalnocasecmp_to(b) == -1)
		var decalage := 0.0
		var tour := 0.0
		var precedente := AABB()
		var azimuts := Vector2()
		var poses := portes.duplicate()
		for id: String in ids:
			var rangees: Array = _rangements[id]
			var bruts := _sommets_ranges(rangees, Transform3D.IDENTITY)
			var lacet := MiseEnPage.lacet_a_plat(_boite_de(bruts).size)
			var suspension := _suspension(rangees)
			var sommets := _sommets_ranges(rangees, Transform3D(Basis(Vector3.UP, lacet), suspension))
			var biais := MiseEnPage.biais_de_rangement(_boite_de(sommets).end.y, hauteur, droite)
			if biais != 0.0:
				suspension = MiseEnPage.centre_en_bandouliere(_boite_de(_sommets_ranges(rangees, Transform3D(Basis(Vector3.UP, lacet), Vector3.ZERO))).get_center())
				sommets = _sommets_ranges(rangees, Transform3D(Basis(Vector3.UP, lacet), suspension).rotated(Vector3.BACK, biais))
			var boite := _boite_de(sommets)
			var rangement := {attache = attache, os = os, lacet = lacet, suspension = suspension, biais = biais, sommets = sommets, portes = portes,
				offrant = offrant, membre = _membres_des_os_de_la_base()[squelette.find_bone(attache.os)]}
			if id != ids[0]:
				var pas := MiseEnPage.decalage_a_cote(0.0, sens, precedente.position.x, precedente.end.x, boite.position.x, boite.end.x)
				decalage = MiseEnPage.decalage_a_cote(decalage, sens, precedente.position.x, precedente.end.x, boite.position.x, boite.end.x)
				tour = MiseEnPage.tour_de_rangement(emplacement.basis, emplacement.origin, tour, pas)
				for _passe in PASSES_DE_TOUR:
					var etendue := _azimuts(bruts, _poser_range(rangement, tour, decalage), depuis)
					tour = MiseEnPage.tour_a_cote(emplacement.basis, emplacement.origin, tour, sens, azimuts.x, azimuts.y, etendue.x, etendue.y)
				var dans_la_place := MiseEnPage.tour_dans_la_place(tour)
				if dans_la_place != tour:
					rangement.portes = poses
				tour = dans_la_place
			var pose := _poser_range(rangement, tour, decalage)
			for rangee in rangees:
				rangee.noeud.transform = pose
				poses.append(_porte_range(rangee, pose, os))
			precedente = boite
			azimuts = _azimuts(bruts, pose, depuis)


## Le suivi (`_suivis`) du point `point` d'attache `attache`, qui porte des `poids`, pour les `Portage` `portages` : par os
## de ses poids, sous un `BoneAttachment3D` de cet os, le repère au repos de l'os du point, ramené du repos de cet os.
func _suivi(point: String, attache: Dictionary, portages: Array[Node3D]) -> Dictionary:
	var repos_du_point := squelette.get_bone_global_rest(squelette.find_bone(attache.os))
	var suivi := {attaches = [], chaines = [], poids = PackedFloat64Array(), portages = portages}
	for nom: String in attache.poids:
		var depuis_le_repos := attacher(squelette, {os = nom, position = ORIGINE, rotation = ORIGINE}, ("Suivi_%s_%s" % [point, nom]).validate_node_name())
		depuis_le_repos.transform = squelette.get_bone_global_rest(squelette.find_bone(nom)).affine_inverse()
		var chaine := Node3D.new()
		chaine.transform = repos_du_point
		depuis_le_repos.add_child(chaine)
		suivi.attaches.append(depuis_le_repos.get_parent())
		suivi.chaines.append(chaine)
		suivi.poids.append(attache.poids[nom])
	return suivi


## Godot 4.7, Skeleton3D::_notification, NOTIFICATION_UPDATE_SKELETON, skeleton_updated, après les `BoneAttachment3D` :
## les `Portage` de chaque point suivi (`_suivis`) posés au mélange de ses `chaines` à leurs `poids`, chacune interpolée
## dans le mélange des précédentes à sa part du poids cumulé (`MiseEnPage.part_du_melange`).
func _suivre_les_poids() -> void:
	for suivi: Dictionary in _suivis.values():
		var melange: Transform3D = suivi.chaines[0].global_transform
		var cumul: float = suivi.poids[0]
		for indice in range(1, suivi.chaines.size()):
			cumul = MiseEnPage.cumul_des_poids(cumul, suivi.poids[indice])
			melange = melange.interpolate_with(suivi.chaines[indice].global_transform, MiseEnPage.part_du_melange(cumul, suivi.poids[indice]))
		for portage: Node3D in suivi.portages:
			portage.global_transform = melange


## La pose, dans l'os, d'un objet rangé `rangement` (`attache`, `os` au repos, `lacet` qui le met à plat, `suspension`
## qui le monte à son point de suspension (`_suspension`), `biais`, son tour autour de la normale sortante en
## bandoulière, ses `sommets` à plat, suspendus et tournés dans son repère de rangement,
## ce qui est porté `portes`, l'élément `offrant` qui offre l'emplacement, le `membre` qui porte l'emplacement,
## `_membres_des_os_de_la_base`), tourné de `tour` autour de l'axe de l'os ou décalé de `decalage` sur cet axe (`_repere_de_rangement`), appuyé sur ce qui est porté (`_appuyer`).
static func _poser_range(rangement: Dictionary, tour: float, decalage: float) -> Transform3D:
	var repere_ := _repere_de_rangement(rangement.attache, tour, decalage)
	var os: Transform3D = rangement.os
	var appui := _appuyer(rangement.sommets, [repere_, os], [os.affine_inverse(), repere_.affine_inverse()], rangement.portes, rangement.offrant, rangement.membre)
	return repere_.rotated_local(Vector3.RIGHT, appui.y).translated_local(Vector3(0.0, 0.0, appui.x)).rotated_local(Vector3.BACK, rangement.biais).translated_local(rangement.suspension).rotated_local(Vector3.UP, rangement.lacet)


## L'étendue (min, max) des azimuts (`MiseEnPage.azimut`, comptés depuis `depuis`) des sommets `sommets` posés par `pose`.
static func _azimuts(sommets: PackedVector3Array, pose: Transform3D, depuis: float) -> Vector2:
	var etendue := Vector2(INF, -INF)
	for sommet in sommets:
		var azimut := MiseEnPage.azimut(pose.translated_local(sommet).origin, depuis)
		etendue = Vector2(MiseEnPage.plus_bas(etendue.x, azimut), MiseEnPage.plus_haut(etendue.y, azimut))
	return etendue


## Les sommets des meshes `rangees` d'un objet rangé (`_rangements`), dans le repère de leur rangement, posés par
## `pose`.
static func _sommets_ranges(rangees: Array, pose: Transform3D) -> PackedVector3Array:
	var sommets := PackedVector3Array()
	for rangee in rangees:
		for sommet in _sommets(rangee.piece, rangee.noeud):
			sommets.append(pose.translated_local(sommet).origin)
	return sommets


## Le décalage, dans le repère de rangement, qui suspend l'objet rangé de meshes `rangees` par le haut de son fourreau
## (ses meshes `extras.fourreau`) à l'emplacement, au lieu de sa poignée ; nul sans fourreau.
static func _suspension(rangees: Array) -> Vector3:
	var fourreaux := rangees.filter(func(rangee: Dictionary) -> bool: return rangee.piece.get_meta("extras", {}).get("fourreau", false))
	if fourreaux.is_empty():
		return Vector3.ZERO
	return MiseEnPage.suspension(_boite_de(_sommets_ranges(fourreaux, Transform3D.IDENTITY)).position.y)


## Le repère, dans l'os de l'emplacement `attache`, du repère de prise d'un objet rangé tourné de `tour` radians autour
## de l'axe Y de l'os, ou, sur cet axe, décalé de `decalage` mètres le long de son axe X (`MiseEnPage.point_de_rangement`),
## puis ses axes de rangement (`MiseEnPage.axe_de_rangement`).
static func _repere_de_rangement(attache: Dictionary, tour: float, decalage: float) -> Transform3D:
	var emplacement := repere(attache).rotated(Vector3.UP, tour)
	var axes := emplacement.basis
	var point := emplacement.origin
	return Transform3D(Basis(MiseEnPage.axe_de_rangement(axes, point, Vector3.AXIS_X), MiseEnPage.axe_de_rangement(axes, point, Vector3.AXIS_Y),
		MiseEnPage.axe_de_rangement(axes, point, Vector3.AXIS_Z)), MiseEnPage.point_de_rangement(axes, point, decalage))


## Le recul (x), sur la normale sortante, et le pivot (y), autour de l'axe X, le bas vers l'extérieur, d'un objet rangé
## de sommets `sommets` dans son repère de rangement, sur ce qui est porté au repos `portes` (`_portes_au_repos`) ;
## `vers_le_squelette` et `depuis_le_squelette` passent de ce repère à celui du squelette au repos et retour (`_par`).
## Par case de `CASE_DE_CONTACT` où l'objet a des sommets, une visée le long de la normale sortante, de
## `PORTEE_DE_CONTACT` à son opposé, touche d'abord ce qui est porté le plus en dehors ; l'objet recule pour que sa face
## arrière passe à `JEU_DE_RANGEMENT` au-dessus de son haut à `APPUI_DE_RANGEMENT` sous son attache (l'origine du repère
## de rangement, ou son haut s'il est plus bas), puis pivote pour passer de même plus bas
## (`MiseEnPage.recul_sur_la_case`, `recul_d_appui`, `pivot_sur_la_case`). Un emplacement qu'offre une pièce de
## l'élément `offrant` (vide si la base l'offre) est posé par elle : la visée de ses pièces part de l'emplacement, et
## l'objet n'y recule pas sous sa place sans rien dessous. Une face d'un autre membre que `membre`
## (`_membres_des_os_de_la_base`, -1 hors membre) ne porte pas l'objet : la visée reprend au-delà, dans le même mesh
## (#4351).
static func _appuyer(sommets: PackedVector3Array, vers_le_squelette: Array, depuis_le_squelette: Array, portes: Array[Dictionary], offrant: String,
		membre: int) -> Vector2:
	var boite := _boite_de(sommets)
	var arriere := {}
	for v in sommets:
		var case_ := MiseEnPage.case_de_contact(v)
		arriere[case_] = MiseEnPage.plus_bas(arriere.get(case_, INF), v.z)
	var dessus := {}
	for case_: Vector2i in arriere:
		var dehors := _par(vers_le_squelette, MiseEnPage.centre_de_contact(case_, MiseEnPage.PORTEE_DE_CONTACT))
		var sous_l_emplacement := _par(vers_le_squelette, MiseEnPage.centre_de_contact(case_, 0.0))
		var fin := _par(vers_le_squelette, MiseEnPage.centre_de_contact(case_, -MiseEnPage.PORTEE_DE_CONTACT))
		for porte in portes:
			var debut := sous_l_emplacement if offrant != "" and porte.element == offrant else dehors
			var a := _par(porte.vers_le_mesh, debut)
			var b := _par(porte.vers_le_mesh, fin)
			if not (porte.boite as AABB).intersects_segment(a, b):
				continue
			var touche: Dictionary = (porte.maille as TriangleMesh).intersect_segment(a, b)
			while not touche.is_empty() and _sur_un_autre_membre(porte, touche.face_index, membre):
				var au_dela := MiseEnPage.cote_au_dela(_par(depuis_le_squelette, _par(porte.vers_le_squelette, touche.position)).z)
				touche = (porte.maille as TriangleMesh).intersect_segment(_par(porte.vers_le_mesh, _par(vers_le_squelette, MiseEnPage.centre_de_contact(case_, au_dela))), b)
			if not touche.is_empty():
				var cote := _par(depuis_le_squelette, _par(porte.vers_le_squelette, touche.position)).z
				dessus[case_] = MiseEnPage.plus_haut(dessus.get(case_, -INF), cote)
	var attache := MiseEnPage.plus_haut(boite.position.y, 0.0)
	var recul := -INF
	for case_: Vector2i in dessus:
		recul = MiseEnPage.recul_sur_la_case(recul, case_, attache, dessus[case_], arriere[case_])
	recul = MiseEnPage.recul_d_appui(recul, boite.position.z)
	if offrant != "":
		recul = MiseEnPage.plus_haut(recul, MiseEnPage.recul_d_appui(-INF, boite.position.z))
	var angle := 0.0
	for case_: Vector2i in dessus:
		angle = MiseEnPage.pivot_sur_la_case(angle, case_, attache, dessus[case_], arriere[case_], recul)
	return Vector2(recul, angle)


## Ce qui est porté, au repos : par mesh skinné de la base et des éléments montés, ses triangles (`maille`) et sa boîte
## (`boite`) dans son repère, l'élément monté qui le porte (`element`, vide pour la base), le mesh (`piece`), par
## liaison de son skin le membre de son os (`membres`, `_membres_des_os_de_la_base`, vide si aucune n'en a), et les transformations
## (`_par`) du repère du squelette au sien (`vers_le_mesh`) et retour (`vers_le_squelette`), par le premier os du skin de son auteur (`_skin_de_l_auteur`) à son repos.
func _portes_au_repos() -> Array[Dictionary]:
	var meshes: Array = _pieces_de_la_base.map(func(mesh: MeshInstance3D) -> Array: return [mesh, ""])
	for id in pieces:
		meshes.append_array(pieces[id].map(func(mesh: MeshInstance3D) -> Array: return [mesh, montes[id]]))
	var portes: Array[Dictionary] = []
	for paire: Array in meshes:
		var mesh: MeshInstance3D = paire[0]
		var skin := _skin_de_l_auteur(mesh)
		if skin == null:
			continue
		var os := squelette.get_bone_global_rest(squelette.find_bone(skin.get_bind_name(0)))
		var liaison := skin.get_bind_pose(0)
		var membres := PackedInt32Array()
		for rang in skin.get_bind_count():
			membres.append(_membres_des_os_de_la_base()[squelette.find_bone(skin.get_bind_name(rang))])
		portes.append({maille = mesh.mesh.generate_triangle_mesh(), boite = mesh.mesh.get_aabb(), element = paire[1], piece = mesh,
			membres = membres if membres.count(-1) != membres.size() else PackedInt32Array(),
			vers_le_mesh = [os.affine_inverse(), liaison.affine_inverse()], vers_le_squelette = [liaison, os]})
	return portes


## Par os du squelette de la base, le membre qui le porte, gardé dans `_membres_des_os` : le plus haut de ses
## ancêtres, lui compris, de zone (`zoneDeLOs`, `asset/evaluateur/corps.ts`) l'une de `Noyau.ZONES_DES_MEMBRES`
## (`asset/evaluateur/gardes/membres.ts`), -1 sans lui. La zone d'un os est celle dont les pièces de zone (`extras.zone`) de la base portent ensemble le plus de poids de peau
## sur lui.
func _membres_des_os_de_la_base() -> PackedInt32Array:
	if not _membres_des_os.is_empty():
		return _membres_des_os
	var parts := {}
	for piece in _pieces_de_la_base:
		var zone: Variant = piece.get_meta("extras", {}).get("zone")
		var skin := _skin_de_l_auteur(piece)
		if zone == null or skin == null:
			continue
		var os_des_liaisons := PackedInt32Array()
		for rang in skin.get_bind_count():
			os_des_liaisons.append(squelette.find_bone(skin.get_bind_name(rang)))
		for surface in piece.mesh.get_surface_count():
			var tableaux := piece.mesh.surface_get_arrays(surface)
			var liaisons: PackedInt32Array = tableaux[Mesh.ARRAY_BONES]
			var poids: PackedFloat32Array = tableaux[Mesh.ARRAY_WEIGHTS]
			for k in liaisons.size():
				if poids[k] != 0.0:
					var par_zone: Dictionary = parts.get_or_add(os_des_liaisons[liaisons[k]], {})
					par_zone[zone] = MiseEnPage.cumul_des_poids(par_zone.get(zone, 0.0), poids[k])
	for os in squelette.get_bone_count():
		var membre := -1
		var ancetre := os
		while ancetre != -1:
			if parts.has(ancetre) and _la_plus_lourde(parts[ancetre]) in Noyau.ZONES_DES_MEMBRES:
				membre = ancetre
			ancetre = squelette.get_bone_parent(ancetre)
		_membres_des_os.append(membre)
	return _membres_des_os


## La face `face` de ce qui est porté `porte` (`_portes_au_repos`) est-elle portée par un autre membre que `membre` ?
static func _sur_un_autre_membre(porte: Dictionary, face: int, membre: int) -> bool:
	var membres: PackedInt32Array = porte.membres
	if membres.is_empty():
		return false
	var os := membres[_liaisons_dominantes(porte.piece)[face]]
	return os != -1 and os != membre


## Par face du mesh de `piece`, dans l'ordre de ses surfaces (celui de `generate_triangle_mesh`), la liaison de son skin
## qui porte le plus de poids sur ses trois sommets, gardée en métadonnée `LIAISONS_DOMINANTES`.
static func _liaisons_dominantes(piece: MeshInstance3D) -> PackedInt32Array:
	if piece.has_meta(LIAISONS_DOMINANTES):
		return piece.get_meta(LIAISONS_DOMINANTES)
	var dominantes := PackedInt32Array()
	var faces := MeshDataTool.new()
	for surface in piece.mesh.get_surface_count():
		faces.create_from_surface(piece.mesh as ArrayMesh, surface)
		for face in faces.get_face_count():
			var parts := {}
			for coin in 3:
				var sommet := faces.get_face_vertex(face, coin)
				var liaisons := faces.get_vertex_bones(sommet)
				var poids := faces.get_vertex_weights(sommet)
				for k in liaisons.size():
					parts[liaisons[k]] = MiseEnPage.cumul_des_poids(parts.get(liaisons[k], 0.0), poids[k])
			dominantes.append(_la_plus_lourde(parts))
	piece.set_meta(LIAISONS_DOMINANTES, dominantes)
	return dominantes


## La clé de `parts` (des poids par clé) de plus fort poids, la première de l'ordre de `parts` à égalité.
static func _la_plus_lourde(parts: Dictionary) -> Variant:
	var fort := -INF
	for cle: Variant in parts:
		fort = MiseEnPage.plus_haut(fort, parts[cle])
	for cle: Variant in parts:
		if parts[cle] == fort:
			return cle
	return null


## Ce que porte un objet rangé de mesh `rangee` (`_rangements`), posé par `pose` dans l'os de repos `os`, comme ce qui
## est porté au repos (`_portes_au_repos`) : ses triangles et sa boîte dans le repère du mesh, et les transformations de
## ce repère à celui du squelette et retour (`_par`).
static func _porte_range(rangee: Dictionary, pose: Transform3D, os: Transform3D) -> Dictionary:
	var piece: MeshInstance3D = rangee.piece
	var noeud: Node3D = rangee.noeud
	return {maille = piece.mesh.generate_triangle_mesh(), boite = piece.mesh.get_aabb(), element = "", membres = PackedInt32Array(),
		vers_le_mesh = [os.affine_inverse(), pose.affine_inverse(), noeud.global_transform, piece.global_transform.affine_inverse()],
		vers_le_squelette = [piece.global_transform, noeud.global_transform.affine_inverse(), pose, os]}


## Le point `point` passé par les transformations `chaine`, dans leur ordre.
static func _par(chaine: Array, point: Vector3) -> Vector3:
	var passe := point
	for transformation: Transform3D in chaine:
		passe = transformation.translated_local(passe).origin
	return passe


## Les sommets de `piece` dans le repère du nœud `dans`.
static func _sommets(piece: MeshInstance3D, dans: Node3D) -> PackedVector3Array:
	var sommets := PackedVector3Array()
	for surface in piece.mesh.get_surface_count():
		for sommet: Vector3 in piece.mesh.surface_get_arrays(surface)[Mesh.ARRAY_VERTEX]:
			sommets.append(dans.to_local(piece.to_global(sommet)))
	return sommets


## La boîte de `sommets`.
static func _boite_de(sommets: PackedVector3Array) -> AABB:
	var boite := AABB(sommets[0], Vector3.ZERO)
	for v in sommets:
		boite = boite.expand(v)
	return boite


## La prise de la base posée dont l'os est `os`, `{}` si aucune.
func _prise_de_l_os(os: String) -> Dictionary:
	for point in base.get("points", []):
		if point.genre == "prise" and point.attache.os == os:
			return point
	return {}


## L'emblème `embleme` demandé à l'emplacement `id`, qu'un élément monte : « vide » sur un élément sans surface `blason`
## ou pour un emblème que `modeles` n'offre pas ; puis l'élément habillé (`_habiller`). Rend l'emblème posé, « vide » si
## aucune surface ne l'a reçu.
func choisir_l_embleme(id: String, embleme: String) -> String:
	var element: String = montes[id]
	var offert: bool = modeles.emblemes.any(func(offre: Dictionary) -> bool: return offre.id == embleme)
	_emblemes_demandes[id] = embleme if offert and porte_un_blason(element) else VIDE
	var pose: String = _emblemes_demandes[id] if _habiller(id) else VIDE
	if pose == VIDE:
		emblemes.erase(id)
	else:
		emblemes[id] = pose
	return pose


## @contrat Atelier 3D
## Chaque élément monté s'habille, au montage et à chaque composition, de la `palette` de la dernière réponse de
## `composer`, chaque emplacement de palette que colore la `palette` de son entrée de `montes` (sa teinte) pris à
## celle-ci quand cette entrée monte cet élément, et de l'emblème demandé à son emplacement ; la base posée s'habille
## des `materiaux`, de la palette et des `reliefs` de la même réponse, à sa pose et à chaque composition. Habiller, c'est rendre
## d'abord à chaque surface de ses meshes son override ; sur la base, chaque surface dont le matériau actif porte (par
## `resource_name`) le `nom` d'une surface que `materiaux` nomme prend en override le matériau du GLB de ce nom, ceux
## qu'aucune primitive ne porte compris (`GLTFState.get_materials`, relevés par nom à la lecture du GLB,
## `MontageDeComposition.materiaux_de_la_base`), un nom absent du GLB ajoutant `materiau-absent : <nom>` aux `erreurs`
## ; puis c'est donner à chaque surface dont le matériau actif porte (par `resource_name`) le `nom` d'une de ses
## `surfaces` un matériau propre (`MontageDeComposition.materiau_local`, `projet/scripts/montage_de_composition.gd`)
## si la palette colore son emplacement de palette, si elle est `blason` sous un emblème demandé, si la texture de
## sa `matiere` est au projet, ou, sur la base, si `reliefs` lui donne un facteur autre que 1 ; le `normal_scale` de ce
## matériau propre est celui du matériau actif, remplaçant compris, multiplié par ce facteur (1 sans facteur). La
## texture de la `matiere` habille la surface comme le monde (section « Monde », `VolumeDeScene.texturer`), l'albédo à
## blanc : sa texture neutre, `<matiere>.neutre.jpg`, si la palette colore la surface et qu'elle est au projet, sa
## texture sinon (#4313) ; lue aux UV du GLB, en mètres, sur une surface qui n'est pas `blason` d'un élément monté ou de
## la base, projetée sur les trois axes du repère du mesh sur une surface `blason` et sur un véhicule ou une pièce
## d'Amélioration (section « Corps d'un combattant »). La couleur y teint la texture neutre de l'albédo du GLB,
## désaturée et ramenée à une luminance moyenne de 1 une fois par texture (`TexturesDeMatiere.neutre_de`), ou le
## remplace s'il n'en porte pas, pour que la tête et le corps d'une même peau aient la même couleur moyenne et
## gardent leur modelé, ou teint la texture de sa matière ; l'emblème en
## devient la couche *detail* (`detail_enabled`, `detail_albedo`, `detail_blend_mode` mix), lue aux UV du GLB :
## `detail_uv_layer` UV1, ou UV2 sur une surface à matière texturée, dont la matière projette l'UV1, la pièce recevant
## alors une copie de son mesh dont ces surfaces portent leurs UV en UV2. Ni le mesh ni le matériau partagé ne
## changent ; toute autre surface garde le matériau du GLB. Le SVG d'un emblème se rastérise une fois par chargement
## des modèles, par `Image.load_svg_from_string` à 512 px de large (échelle 512 / largeur intrinsèque), mipmaps
## générées ; un SVG illisible ajoute `embleme-illisible : <id> (<erreur>)` aux `erreurs` publiées et ne pose rien. Un
## emblème qui ne se pose sur aucune surface (aucun matériau actif ne porte le nom d'une surface `blason`, ou aucun
## n'est un `BaseMaterial3D`) ajoute `blason-sans-surface : <element>` aux `erreurs` et n'est pas posé : `emblemes`
## n'en porte rien. Chaque pose réécrit `%Etat`, erreurs comprises, à « Recharger les modèles » aussi. Le carré UV
## [0,1]² de la surface porteuse est le cadre de l'emblème
## (`.claude/skills/creer-un-personnage-3d/references/procedure.md`).

## L'élément monté à l'emplacement `id` habillé de la palette de la composition, chaque emplacement de palette que
## colore la `palette` de son entrée de `montes` (sa teinte, #3456) pris à celle-ci quand cette entrée monte cet élément,
## et de l'emblème demandé (`peindre`), puis les pièces refondues (`refondre`) ; rend si l'emblème est posé sur une
## surface au moins, et un emblème demandé qu'aucune ne reçoit donne `blason-sans-surface`.
func _habiller(id: String) -> bool:
	var element: String = montes[id]
	var embleme: String = _emblemes_demandes.get(id, VIDE)
	var texture: ImageTexture = null if embleme == VIDE else texture_de_l_embleme(embleme)
	var monte: Dictionary = cibles().get(id, {})
	var palette: Dictionary = composee.get("palette", {}).duplicate()
	if monte.get("element") == element:
		palette.merge(monte.get("palette", {}), true)
	var posee := peindre(pieces[id], modeles.surfaces[element], texture, palette, _locaux, true)
	if texture != null and not posee:
		erreurs.append("blason-sans-surface : %s" % element)
	_demander_la_refonte()
	return posee


## Les meshes de la base posée habillés des matériaux de la composition, de sa palette et de ses `reliefs` (`peindre`,
## `surfaces` de la base) : chaque surface que `materiaux` nomme prend le matériau de la base de ce nom
## (`materiaux_de_la_base`), un nom absent du GLB ajoutant `materiau-absent` aux erreurs ; puis les pièces refondues
## (`refondre`).
func habiller_la_base() -> void:
	if base.is_empty():
		return
	var remplacants := {}
	var materiaux: Dictionary = composee.get("materiaux", {})
	for surface in materiaux:
		var remplacant: Material = materiaux_de_la_base.get(materiaux[surface])
		if remplacant == null:
			erreurs.append("materiau-absent : %s" % materiaux[surface])
		else:
			remplacants[surface] = remplacant
	peindre(_pieces_de_la_base, modeles.surfaces[base.id], null, composee.get("palette", {}), _locaux, true, remplacants, composee.get("reliefs", {}))
	_demander_la_refonte()


## Chaque surface de `meshes` dont le matériau du GLB porte le `nom` d'une de `surfaces` prend le matériau que
## `remplacants` donne à ce nom, puis reçoit un matériau propre (`materiau_local`) si `palette` colore son emplacement de
## palette, si elle est `blason` et `texture` n'est pas nulle, si la texture de sa `matiere` est au projet, ou si
## `reliefs` donne à ce nom un facteur autre que 1, qui multiplie son `normal_scale` (#4002) : celle-ci
## l'habille comme le monde (`VolumeDeScene.texturer`), l'albédo à blanc, de sa texture neutre si `palette` colore la
## surface et qu'elle est au projet (#4313), lue aux UV du mesh si `par_uv` et que la surface n'est pas `blason`,
## projetée sur les trois axes sinon ; la couleur teint la texture neutre de l'albédo du GLB s'il en porte une
## (`TexturesDeMatiere.neutre_de`), le remplace sinon, son opacité gardée, pour que la tête et le corps d'une même peau
## aient la même couleur moyenne, ou teint la texture de sa matière ; `texture`
## devient la couche de détail, en mélange, lue aux UV du GLB : l'UV1, ou l'UV2 où la matière projette l'UV1 sur les
## trois axes (`_uv2_des_emblemes`). Toute autre surface garde le matériau du GLB. Rend si `texture` est posée sur une
## surface au moins. Chaque matériau propre se tient dans `locaux`, ceux du porteur, qui lâche ceux d'avant de chaque mesh.
## Le motif de la texture d'une matière se pose à l'échelle `motif` (`VolumeDeScene.texturer`).
static func peindre(meshes: Array, surfaces: Array, texture: ImageTexture, palette: Dictionary, locaux: Dictionary,
		par_uv: bool, remplacants: Dictionary = {}, reliefs: Dictionary = {},
		motif := MiseEnPage.echelle_de_motif()) -> bool:
	var par_nom := {}
	for surface in surfaces:
		par_nom[surface.nom] = surface
	var posee := false
	for piece: MeshInstance3D in meshes:
		if texture != null:
			_uv2_des_emblemes(piece, par_nom)
		locaux.erase(piece.get_instance_id())
		for rang in piece.mesh.get_surface_count():
			piece.set_surface_override_material(rang, null)
			var materiau := piece.get_active_material(rang)
			var surface: Dictionary = {} if materiau == null else par_nom.get(materiau.resource_name, {})
			if surface.is_empty():
				continue
			if remplacants.has(surface.nom):
				piece.set_surface_override_material(rang, remplacants[surface.nom])
			var couleur: Variant = palette.get(surface.palette)
			var blason: bool = texture != null and surface.get("blason", false)
			var albedo := _albedo_de(surface)
			var texturee := albedo != null
			var relief: float = reliefs.get(surface.nom, 1.0)
			if couleur == null and not blason and not texturee and relief == 1.0:
				continue
			var local := materiau_local(piece, rang, locaux)
			if local == null:
				continue
			if texturee:
				if couleur != null:
					var neutre := TexturesDeMatiere.retenue(VolumeDeScene.texture_neutre_de(surface.matiere))
					if neutre != null:
						albedo = neutre
				VolumeDeScene.texturer(local, surface.matiere, albedo, surface.get("blason", false) or not par_uv, motif)
				local.albedo_color = Color(Color.WHITE, local.albedo_color.a)
			elif couleur != null and local.albedo_texture != null:
				local.albedo_texture = TexturesDeMatiere.neutre_de(local.albedo_texture)
			if couleur != null:
				local.albedo_color = Color(Color(couleur), local.albedo_color.a)
			local.normal_scale = MiseEnPage.relief_au_facteur(local.normal_scale, relief)
			if blason:
				local.detail_enabled = true
				local.detail_albedo = texture
				local.detail_uv_layer = BaseMaterial3D.DETAIL_UV_2 if texturee else BaseMaterial3D.DETAIL_UV_1
				local.detail_blend_mode = BaseMaterial3D.BLEND_MODE_MIX
				posee = true
	return posee


## L'albédo de la matière d'une surface de `peindre`, quand le catalogue le porte.
static func _albedo_de(surface: Dictionary) -> Texture2D:
	var matiere: String = surface.get("matiere", "")
	return null if matiere.is_empty() else TexturesDeMatiere.retenue(VolumeDeScene.texture_de(matiere))


## Le mesh de `piece` recopié (son mesh à shape keys s'il est cuit, recuit aux mêmes poids, `cuire_les_formes`), chaque
## surface `blason` de `par_nom` à matière texturée recevant en UV2 les UV du GLB : la matière projette l'UV1 sur les
## trois axes (`VolumeDeScene.texturer`), l'emblème garde son placement en UV2. Une pièce sans telle surface, ou déjà
## recopiée, garde son mesh.
static func _uv2_des_emblemes(piece: MeshInstance3D, par_nom: Dictionary) -> void:
	var source := (piece.get_meta(FORMES) if piece.has_meta(FORMES) else piece.mesh) as ArrayMesh
	var rangs := range(source.get_surface_count()).filter(func(rang: int) -> bool:
		var materiau := source.surface_get_material(rang)
		var surface: Dictionary = {} if materiau == null else par_nom.get(materiau.resource_name, {})
		return surface.get("blason", false) and _albedo_de(surface) != null \
			and source.surface_get_format(rang) & Mesh.ARRAY_FORMAT_TEX_UV2 == 0)
	if rangs.is_empty():
		return
	var copie := ArrayMesh.new()
	copie.blend_shape_mode = source.blend_shape_mode
	for forme in source.get_blend_shape_count():
		copie.add_blend_shape(source.get_blend_shape_name(forme))
	for rang in source.get_surface_count():
		var tableaux := source.surface_get_arrays(rang)
		if rang in rangs:
			tableaux[Mesh.ARRAY_TEX_UV2] = tableaux[Mesh.ARRAY_TEX_UV]
		copie.add_surface_from_arrays(source.surface_get_primitive_type(rang), tableaux, source.surface_get_blend_shape_arrays(rang))
		copie.surface_set_material(rang, source.surface_get_material(rang))
		copie.surface_set_name(rang, source.surface_get_name(rang))
	if not piece.has_meta(FORMES):
		piece.mesh = copie
		return
	var poids: Dictionary = piece.get_meta(POIDS)
	piece.remove_meta(FORMES)
	piece.mesh = copie
	cuire_les_formes(piece, poids)


## Par emplacement monté dont une surface porte un matériau propre, la couleur d'albédo `#rrggbb` de ce matériau, par nom
## du matériau du GLB.
func couleurs_posees() -> Dictionary:
	var couleurs := {}
	for id in pieces:
		var posees := couleurs_des_meshes(pieces[id])
		if not posees.is_empty():
			couleurs[id] = posees
	return couleurs


## Par nom du matériau du GLB, la couleur d'albédo `#rrggbb` du matériau propre de chaque surface de `meshes` qui en
## porte un.
static func couleurs_des_meshes(meshes: Array) -> Dictionary:
	var posees := {}
	for piece: MeshInstance3D in meshes:
		for rang in piece.mesh.get_surface_count():
			var local := piece.get_surface_override_material(rang) as BaseMaterial3D
			if local != null:
				posees[local.resource_name] = "#" + local.albedo_color.to_html(false)
	return posees


## Le SVG de l'emblème `id`, offert par `emblemes` de la réponse de `modeles`, rastérisé à `LARGEUR_D_EMBLEME` pixels de
## large, ses mipmaps générées, une fois par chargement des modèles ; `null` (et une erreur) s'il ne se lit pas.
func texture_de_l_embleme(id: String) -> ImageTexture:
	if not _textures.has(id):
		_textures[id] = _rasteriser_l_embleme(id)
	return _textures[id]


func _rasteriser_l_embleme(id: String) -> ImageTexture:
	var svg: String = modeles.emblemes.filter(func(offert: Dictionary) -> bool: return offert.id == id)[0].svg
	var image := Image.new()
	var code := image.load_svg_from_string(svg)
	if code == OK:
		code = image.load_svg_from_string(svg, MiseEnPage.echelle_d_image(LARGEUR_D_EMBLEME, image.get_width()))
	if code != OK or image.is_empty():
		erreurs.append("embleme-illisible : %s (%s)" % [id, error_string(code)])
		return null
	image.generate_mipmaps()
	return ImageTexture.create_from_image(image)


## Le gabarit de la composition (`gabarit` de `composer`, aucun sans composition) remis au modificateur du squelette
## (`GabaritDuSquelette`, `CONTRAT.md`, « Gabarit d'une base »), qui le pose sur la pose de chaque image, au repos comme
## pendant un clip ; le squelette remis à sa pose de repos, puis le clip engagé reposé à son instant. Rend chaque os qu'il
## nomme et que la base n'a pas ; aucun sans modificateur. Les liaisons des pièces skinnées compensent ses translations
## (`_liaison_compensee`) : les pièces se refondent (`refondre`).
func poser_le_gabarit() -> Array[String]:
	if gabarit == null:
		return []
	var absents := gabarit.poser(composee.get("gabarit", {}))
	_demander_la_refonte()
	squelette.reset_bone_poses()
	if lecteur != null and lecteur.assigned_animation != "":
		lecteur.seek(lecteur.current_animation_position, true)
	return absents


## Les poids `morphes` de la composition (#3086, D4) cuits dans chaque mesh à shape keys de la base et de chaque élément
## monté (`cuire_les_formes`), par nom de clé ; une clé que la composition ne nomme pas vaut 0. Les pièces se refondent
## (`refondre`).
func poser_les_morphes() -> void:
	if modele == null:
		return
	var morphes: Dictionary = composee.get("morphes", {})
	for noeud in modele.find_children("*", "MeshInstance3D", true, false):
		cuire_les_formes(noeud as MeshInstance3D, morphes)
	_demander_la_refonte()


## Le mesh de `mesh` remplacé par sa copie sans shape key, chacune cuite à son poids dans `morphes` (par nom de clé, 0 si
## absente, `MeshInstance3D.bake_mesh_from_current_blend_shape_mix`). Le rendu de compatibilité met à jour une surface à
## shape keys en une passe de base et une passe par clé non nulle, en plus de celle du squelette, à chaque image où le
## squelette bouge (`drivers/gles3/storage/mesh_storage.cpp`, `update_mesh_instances`, Godot 4.7-stable) : cuite, seule
## celle du squelette reste. Le mesh cuit porte ses niveaux de détail (`poser_les_niveaux`). Le mesh à shape keys est
## gardé en métadonnée `FORMES` et les poids cuits en `POIDS` ;
## des poids inchangés ne recuisent rien. Un mesh sans shape key garde son mesh.
static func cuire_les_formes(mesh: MeshInstance3D, morphes: Dictionary) -> void:
	var formes := (mesh.get_meta(FORMES) if mesh.has_meta(FORMES) else mesh.mesh) as ArrayMesh
	if formes == null or formes.get_blend_shape_count() == 0:
		return
	var poids := {}
	for rang in formes.get_blend_shape_count():
		var nom := String(formes.get_blend_shape_name(rang))
		poids[nom] = float(morphes.get(nom, 0.0))
	if mesh.has_meta(FORMES) and mesh.get_meta(POIDS) == poids:
		return
	mesh.mesh = formes
	for rang in formes.get_blend_shape_count():
		mesh.set_blend_shape_value(rang, poids[String(formes.get_blend_shape_name(rang))])
	var cuit := mesh.bake_mesh_from_current_blend_shape_mix()
	for rang in formes.get_surface_count():
		cuit.surface_set_material(rang, formes.surface_get_material(rang))
		cuit.surface_set_name(rang, formes.surface_get_name(rang))
	var detaille := ImporterMesh.from_mesh(cuit)
	poser_les_niveaux(detaille)
	mesh.set_meta(FORMES, formes)
	mesh.set_meta(POIDS, poids)
	mesh.mesh = detaille.get_mesh()


## @contrat Atelier 3D
## Les pièces d'un corps composé se dessinent fondues (#3868) : chaque surface et chaque mesh skinné coûte, sous le rendu
## de compatibilité, un appel de dessin par passe et une passe de skinning à chaque image où le squelette bouge
## (`drivers/gles3/storage/mesh_storage.cpp`, `update_mesh_instances`, Godot 4.7-stable). Après tout montage, démontage,
## masque des zones, habillage ou cuisson des formes, `MontageDeComposition.refondre` réunit, une fois à la fin de
## l'image où aucun montage n'est en vol ni aucune pile attendue (section « Pile des couches »), chaque mesh visible du
## modèle, de la base comme des éléments montés, en un seul `MeshInstance3D` skinné sous
## le squelette de la base (`fusion`) : une surface par matériau équivalent (même classe, mêmes valeurs, mêmes
## textures), sur un `Skin` qui réunit les liaisons de chaque pièce, une liaison nommée par os et par repère. Une pièce
## skinnée y garde ses liaisons, compensées des translations du gabarit (section « Gabarit d'une base »), une pièce
## rigide se lie à l'os de son `BoneAttachment3D`, au repère de la pièce dans cet os, chaque sommet tout entier sur lui.
## La pièce fondue reste à sa place, sur aucun calque (`layers` 0) : ni dessinée ni skinnée, elle garde ses
## matériaux, son mesh et sa visibilité, que lisent l'écran et les recettes. Reste
## dessinée seule une pièce dont le skin n'est pas dans le repère du squelette, une pièce rigide portée par un nœud
## `top_level` (un objet rangé qui suit des `poids`, `_suivre_les_poids`) ou dont un matériau projette ses UV dans le
## repère du mesh (`uv1_triplanar` ou `uv2_triplanar` hors du monde), une surface qui n'est pas en triangles ou qui
## porte huit poids par sommet. La recette autonome `projet/recettes/fusion-des-pieces.gd` le vérifie.
## Chaque mesh dessiné porte ses niveaux de détail, générés à l'exécution par `MontageDeComposition.poser_les_niveaux`
## (`ImporterMesh.generate_lods`, #4413) : à la lecture du GLB (`scene_lue`), donc aussi dans la scène fabriquée
## (`FabriqueDeModeles`), à la cuisson des formes, à la fusion et à la copie d'une pièce coupée d'un véhicule. Le rendu en choisit un selon la taille du mesh à
## l'écran ; le niveau 0 est le mesh entier, que compte le plafond assemblé de l'évaluateur. La recette autonome
## `projet/recettes/niveaux-de-detail.gd` le vérifie.

## @contrat Pile des couches
## Dans une tenue fondue, la couche du dessous cède à celle qui la couvre (#3842) : à chaque refonte,
## `MontageDeComposition.refondre` demande au pont la pile de ce qu'il fond
## (`PontDuNoyau.resoudre_la_pile`, `wfrpPont.resoudreLaPile(demande, rendre)`), que le lieu du noyau résout sans tenir
## l'image par la fonction de l'évaluateur (`resoudreLaPile`, `asset/pile.ts`). Une pièce de la demande est le corps de
## la base, ou un élément monté qui déclare une couche (`couches` de `modeles`), par ses surfaces skinnées visibles et
## fondues, dans l'ordre où Godot les fond ; la peau de la demande est la peau de la tenue (#3842) : chaque surface
## skinnée de la base, visible ou non, dont la zone (`extras.zone`) n'est couverte par aucun élément monté de la
## couche `peau` (`couvre` de sa couche), puis chaque surface skinnée, visible ou non, de chaque élément monté de la
## couche `peau` qui couvre une zone, chacune par ses positions au repos et, si elle a des shape keys, ses positions
## sans forme ; une tenue d'une seule pièce ne demande rien. Tant que la réponse est attendue, aucune fusion : chaque
## pièce se dessine seule, telle que son auteur l'a faite ; à la réponse, si ce qui est fondu n'a pas changé (même
## demande), la fusion se fait avec, pour chaque maillage, ses sommets reculés, ses triangles encore dessinés, ses os et ses poids, un os gagné lié
## au repère que lui donne la première pièce fondue qui le porte. La réponse est gardée tant que la demande ne change
## pas : un habillage ou une couleur ne redemandent rien. Une réponse en échec est gardée de même, sans pile : la
## fusion se fait sans pile et rien ne se redemande. Les meshes propres des pièces restent ceux de leurs auteurs.
## Sans page (recette autonome, hors Web), la fusion se fait sans pile. La recette autonome
## `projet/recettes/pile-des-couches.gd` vérifie la pose d'une pile reçue et celle d'une réponse en échec.

## La refonte des pièces demandée pour la fin de l'image (`refondre`), une seule fois quel que soit le nombre de
## demandes.
func _demander_la_refonte() -> void:
	if not _refonte_demandee:
		_refonte_demandee = true
		_refondre_la_demande.call_deferred()


## La refonte demandée (`_demander_la_refonte`), si rien ne l'a faite ni jetée entre-temps.
func _refondre_la_demande() -> void:
	if _refonte_demandee:
		refondre()


## L'ancienne `fusion` libérée, puis, la composition réglée (aucun montage en vol dans `_demandes`, aucune pile attendue
## pour ce qui est fondu, `_empiler`), les meshes visibles du modèle fondus en `fusion`, une surface par matériau
## équivalent (`_signature`), à ses niveaux de détail (`poser_les_niveaux`), chaque pièce fondue retirée de tout calque, chaque autre rendue au sien (`CALQUE`) ; chaque
## maillage que la pile résout fondu tel qu'elle le rend ; aucune sans squelette ou sans pièce à fondre. Non réglée,
## aucune fusion : chaque pièce rendue seule à son calque. Chaque
## liaison d'une pièce skinnée, fondue ou gagnée par la pile, est compensée (`_liaison_compensee`) ; une pièce skinnée
## dessinée seule porte la copie compensée du skin de son auteur (`_skin_compense`), une pièce fondue le sien.
func refondre() -> void:
	_refonte_demandee = false
	if is_instance_valid(fusion):
		fusion.free()
	fusion = null
	_pile_fondue = ""
	if squelette == null or not is_instance_valid(squelette):
		return
	var skin := Skin.new()
	var liaisons := {}
	var fondues := {}
	var reperes := {}
	var resolus := {}
	var pieces_du_modele := modele.find_children("*", "MeshInstance3D", true, false)
	if _demandes.is_empty():
		for noeud in pieces_du_modele:
			var renvois := _renvois(noeud as MeshInstance3D, skin, liaisons)
			if not renvois.is_empty():
				fondues[noeud] = renvois
		resolus = _empiler(fondues)
	var reglee := _demandes.is_empty() and (_pile_fondue == "" or _pile_demandee != _pile_fondue)
	for noeud in pieces_du_modele:
		var piece := noeud as MeshInstance3D
		var fondue := reglee and fondues.has(piece)
		piece.layers = 0 if fondue else CALQUE
		var auteur := _skin_de_l_auteur(piece)
		if auteur == null:
			continue
		piece.set_meta(SKIN, auteur)
		piece.skin = auteur if fondue else _skin_compense(auteur)
		if fondue:
			for liaison in auteur.get_bind_count():
				reperes.get_or_add(auteur.get_bind_name(liaison), _liaison_compensee(auteur.get_bind_name(liaison), auteur.get_bind_pose(liaison)))
	if not reglee:
		return
	var outils := {}
	var materiaux := {}
	for piece: MeshInstance3D in fondues:
		for surface in piece.mesh.get_surface_count():
			var resolu: Dictionary = resolus.get([piece, surface], {})
			var renvois: PackedInt32Array = fondues[piece]
			if not resolu.is_empty():
				if resolu.indices.is_empty():
					continue
				renvois = renvois.duplicate()
				for rang in range(renvois.size(), resolu.noms.size()):
					renvois.append(_liaison(skin, liaisons, resolu.noms[rang], reperes[StringName(resolu.noms[rang])]))
			var materiau := piece.get_active_material(surface)
			var cle := _signature(materiau)
			if not outils.has(cle):
				outils[cle] = SurfaceTool.new()
				materiaux[cle] = materiau
			(outils[cle] as SurfaceTool).append_from(_surface_liee(piece, surface, renvois, resolu), 0, Transform3D.IDENTITY)
	if outils.is_empty():
		return
	var mesh := ImporterMesh.new()
	for cle in outils:
		mesh.add_surface(Mesh.PRIMITIVE_TRIANGLES, (outils[cle] as SurfaceTool).commit_to_arrays(), [], {}, materiaux[cle])
	poser_les_niveaux(mesh)
	fusion = MeshInstance3D.new()
	fusion.name = "Fusion"
	fusion.mesh = mesh.get_mesh()
	fusion.skin = skin
	fusion.layers = CALQUE
	squelette.add_child(fusion)
	fusion.skeleton = fusion.get_path_to(squelette)


## Par maillage que la pile des couches résout (`[pièce, surface]`), ses tableaux résolus, parmi les pièces `fondues` ;
## aucun tant que la pile de ce qui est fondu n'est pas reçue (`recevoir_la_pile`), demandée au pont si elle ne
## l'est pas déjà (`_pile_demandee`), ni si sa réponse est en échec. Sa signature va à `_pile_fondue`. Les pièces de la demande : les meshes de la base, puis ceux de chaque élément monté qui déclare une
## couche (`couches` de `modeles`), chacun par ses surfaces skinnées fondues ; sa peau, la peau de la tenue (#3842) :
## chaque surface skinnée de la base, fondue ou non, hors des zones que couvre un élément monté de la couche `peau`
## (`RANG_DE_LA_PEAU`), puis chaque surface skinnée de ces éléments, fondue ou non.
func _empiler(fondues: Dictionary) -> Dictionary:
	var couches: Dictionary = modeles.get("couches", {})
	var porteurs: Array = [[_pieces_de_la_base, {rang = -1, accessoire = false}]]
	for id in pieces:
		if couches.has(montes[id]):
			porteurs.append([pieces[id], couches[montes[id]]])
	var demandees := []
	var sujets := []
	for porteur in porteurs:
		var maillages := []
		for piece: MeshInstance3D in porteur[0]:
			if piece.skin != null and fondues.has(piece):
				for surface in piece.mesh.get_surface_count():
					maillages.append(_maillage(piece, surface))
					sujets.append([piece, surface])
		if not maillages.is_empty():
			demandees.append({rang = porteur[1].rang, accessoire = porteur[1].accessoire, maillages = maillages})
	if demandees.slice(1).is_empty():
		return {}
	var parents := {}
	for os in squelette.get_bone_count():
		if squelette.get_bone_parent(os) != -1:
			parents[squelette.get_bone_name(os)] = squelette.get_bone_name(squelette.get_bone_parent(os))
	var couvertes := []
	var montees := []
	for id in pieces:
		var couche: Dictionary = couches.get(montes[id], {})
		if couche.get("rang", -1) == RANG_DE_LA_PEAU and not couche.get("couvre", []).is_empty():
			couvertes.append_array(couche.couvre)
			montees.append_array(pieces[id])
	var de_la_peau: Array = _pieces_de_la_base.filter(func(piece: MeshInstance3D) -> bool: return not couvertes.has(piece.get_meta("extras", {}).get("zone")))
	de_la_peau.append_array(montees)
	var peau := []
	for piece: MeshInstance3D in de_la_peau:
		if piece.skin != null and piece.mesh != null:
			for surface in piece.mesh.get_surface_count():
				var maillage := _maillage(piece, surface)
				var surface_de_peau := {positions = maillage.positions}
				if maillage.has("neutres"):
					surface_de_peau.neutres = maillage.neutres
				peau.append(surface_de_peau)
	var demande := JSON.stringify({pieces = demandees, peau = peau, parents = parents, osDeChaine = base.get("osDeChaine", [])})
	_pile_fondue = demande.sha256_text()
	var resolus := {}
	var pont := get_node_or_null("/root/Pont") as PontDuNoyau
	if pile.get("signature") == _pile_fondue:
		for rang in pile.maillages.size():
			resolus[sujets[rang]] = pile.maillages[rang]
	elif _pile_demandee != _pile_fondue and pont != null and pont.est_pret():
		_pile_demandee = _pile_fondue
		pont.resoudre_la_pile(demande, recevoir_la_pile.bind(_pile_fondue))
	return resolus


## La surface `surface` de `piece` en maillage de la demande de pile (`MaillageDeLaPile`, `CONTRAT.md`, « Pile des
## couches ») : ses tableaux en base64, ses os nommés par les liaisons de son skin, ses positions sans forme si elle a
## des shape keys (`FORMES`). Il est gardé sur le mesh de la pièce (`MAILLAGES`), qu'une cuisson des formes remplace.
func _maillage(piece: MeshInstance3D, surface: int) -> Dictionary:
	var gardes: Dictionary = piece.mesh.get_meta(MAILLAGES, {})
	if gardes.has(surface):
		return gardes[surface]
	var tableaux := piece.mesh.surface_get_arrays(surface)
	var sommets: PackedVector3Array = tableaux[Mesh.ARRAY_VERTEX]
	var indices: PackedInt32Array = tableaux[Mesh.ARRAY_INDEX] if tableaux[Mesh.ARRAY_INDEX] != null else PackedInt32Array(range(sommets.size()))
	var maillage := {
		positions = Marshalls.raw_to_base64(sommets.to_byte_array()),
		indices = Marshalls.raw_to_base64(indices.to_byte_array()),
		os = Marshalls.raw_to_base64((tableaux[Mesh.ARRAY_BONES] as PackedInt32Array).to_byte_array()),
		poids = Marshalls.raw_to_base64((tableaux[Mesh.ARRAY_WEIGHTS] as PackedFloat32Array).to_byte_array()),
		noms = _os_de_la_piece(piece),
	}
	if piece.has_meta(FORMES):
		var neutres: PackedVector3Array = (piece.get_meta(FORMES) as ArrayMesh).surface_get_arrays(surface)[Mesh.ARRAY_VERTEX]
		maillage.neutres = Marshalls.raw_to_base64(neutres.to_byte_array())
	gardes[surface] = maillage
	piece.mesh.set_meta(MAILLAGES, gardes)
	return maillage


## La réponse `reponse` du pont à la demande de pile de signature `signature` (`PileResolue`, `CONTRAT.md`, « Pile des
## couches ») : si elle répond à ce qui est fondu, gardée, fondue (`refondre`) et dite (`empilee`), ou, en échec, gardée
## sans maillage ni bilan et fondue sans pile ; oubliée sinon.
func recevoir_la_pile(reponse: Dictionary, signature: String) -> void:
	if _pile_demandee == signature:
		_pile_demandee = ""
	if signature != _pile_fondue:
		return
	if reponse.get("ok") != true:
		pile = {signature = signature, bilan = {}, maillages = []}
		refondre()
		return
	var maillages := []
	for piece in reponse.pieces:
		for maillage in piece.maillages:
			maillages.append({
				positions = Marshalls.base64_to_raw(maillage.positions).to_vector3_array(),
				indices = Marshalls.base64_to_raw(maillage.indices).to_int32_array(),
				os = Marshalls.base64_to_raw(maillage.os).to_int32_array(),
				poids = Marshalls.base64_to_raw(maillage.poids).to_float32_array(),
				noms = maillage.noms,
			})
	pile = {signature = signature, bilan = reponse.bilan, maillages = maillages}
	refondre()
	empilee.emit()


## Si le modèle posé attend un travail différé : sa refonte (`_demander_la_refonte`) ou la pile de ses couches,
## demandée au pont (`_empiler`).
func en_travail() -> bool:
	return _refonte_demandee or _pile_demandee != ""


## Le bilan de la pile des couches que porte la fusion (`BilanDePile`, `asset/pile.ts`), `{}` si elle n'en porte pas.
func pile_posee() -> Dictionary:
	return pile.bilan if _pile_fondue != "" and pile.get("signature") == _pile_fondue else {}


## Par liaison de `piece` (une seule pour une pièce rigide ; celles du skin de son auteur, compensées, pour une pièce
## skinnée), le rang de la liaison de `skin` qui la porte, ajoutée à
## `skin` et à `liaisons` (par os et repère) si elle est neuve ; vide si `piece` ne se fond pas : invisible dans le
## modèle, déjà fondue elle-même, ou hors des cas de `refondre`. Le repère d'une pièce rigide dans l'os de son
## `BoneAttachment3D` compose les repères des nœuds qui l'y portent (chaque axe par la base du porteur, l'origine par son
## repère entier, `_par`), jamais leurs places dans le monde : il ne dépend pas de la pose du squelette à la refonte
## (#3935).
func _renvois(piece: MeshInstance3D, skin: Skin, liaisons: Dictionary) -> PackedInt32Array:
	var renvois := PackedInt32Array()
	var attache: BoneAttachment3D = null
	var dans_l_attache := Transform3D.IDENTITY
	var noeud: Node = piece
	while noeud != modele:
		if not (noeud as Node3D).visible or (noeud != piece and (noeud as Node3D).top_level and attache == null):
			return renvois
		if attache == null and noeud is BoneAttachment3D:
			attache = noeud
		if attache == null:
			var porteur := (noeud as Node3D).transform
			var axes := [Transform3D(porteur.basis, Vector3.ZERO)]
			dans_l_attache = Transform3D(_par(axes, dans_l_attache.basis.x), _par(axes, dans_l_attache.basis.y),
					_par(axes, dans_l_attache.basis.z), _par([porteur], dans_l_attache.origin))
		noeud = noeud.get_parent()
	if piece.mesh == null or not _surfaces_fondables(piece):
		return renvois
	if piece.skin != null:
		if not piece.global_transform.is_equal_approx(squelette.global_transform):
			return renvois
		var auteur := _skin_de_l_auteur(piece)
		for liaison in auteur.get_bind_count():
			renvois.append(_liaison(skin, liaisons, auteur.get_bind_name(liaison), _liaison_compensee(auteur.get_bind_name(liaison), auteur.get_bind_pose(liaison))))
		return renvois
	if attache == null or not _sans_projection(piece):
		return renvois
	renvois.append(_liaison(skin, liaisons, attache.bone_name, dans_l_attache))
	return renvois


## Chaque surface de `piece` est-elle en triangles, à quatre poids par sommet au plus ?
static func _surfaces_fondables(piece: MeshInstance3D) -> bool:
	for surface in piece.mesh.get_surface_count():
		if piece.mesh.surface_get_primitive_type(surface) != Mesh.PRIMITIVE_TRIANGLES or piece.mesh.surface_get_format(surface) & Mesh.ARRAY_FLAG_USE_8_BONE_WEIGHTS:
			return false
	return true


## Aucun matériau actif de `piece` ne projette-t-il ses UV dans le repère du mesh ?
static func _sans_projection(piece: MeshInstance3D) -> bool:
	for surface in piece.mesh.get_surface_count():
		var materiau := piece.get_active_material(surface) as BaseMaterial3D
		if materiau != null and ((materiau.uv1_triplanar and not materiau.uv1_world_triplanar) or (materiau.uv2_triplanar and not materiau.uv2_world_triplanar)):
			return false
	return true


## Le rang dans `skin` de la liaison de l'os `os` au repère `repere_`, ajoutée si `liaisons` ne la porte pas encore.
static func _liaison(skin: Skin, liaisons: Dictionary, os: StringName, repere_: Transform3D) -> int:
	var cle := "%s|%s" % [os, repere_]
	if not liaisons.has(cle):
		liaisons[cle] = skin.get_bind_count()
		skin.add_named_bind(os, repere_)
	return liaisons[cle]


## Le skin de l'auteur de `piece` (son GLB, partagé entre personnages) : celui que garde `SKIN` si elle porte une
## copie compensée, le sien sinon ; `null` pour une pièce rigide.
static func _skin_de_l_auteur(piece: MeshInstance3D) -> Skin:
	return piece.get_meta(SKIN) if piece.has_meta(SKIN) else piece.skin


## La copie de `auteur` propre au personnage, chaque liaison compensée (`_liaison_compensee`).
func _skin_compense(auteur: Skin) -> Skin:
	var copie := auteur.duplicate() as Skin
	for liaison in copie.get_bind_count():
		copie.set_bind_pose(liaison, _liaison_compensee(copie.get_bind_name(liaison), copie.get_bind_pose(liaison)))
	return copie


## La liaison `liaison` de l'os `os` compensée du déplacement au repos de cet os sous le gabarit
## (`GabaritDuSquelette.deplacement_au_repos`, `CONTRAT.md`, « Gabarit d'une base ») : translatée de l'opposé de ce
## déplacement rapporté à la base de repos de l'os ; inchangée sans gabarit.
func _liaison_compensee(os: StringName, liaison: Transform3D) -> Transform3D:
	if gabarit == null:
		return liaison
	var rang := squelette.find_bone(os)
	return liaison.translated(-MiseEnPage.dans_la_base(squelette.get_bone_global_rest(rang).basis, gabarit.deplacement_au_repos(rang)))


## La clé des matériaux équivalents de `materiau` : sa classe et la valeur de chacune de ses propriétés enregistrées,
## une ressource par son identité ; vide sans matériau.
static func _signature(materiau: Material) -> String:
	if materiau == null:
		return ""
	var valeurs := [materiau.get_class()]
	for propriete in materiau.get_property_list():
		if propriete.usage & PROPERTY_USAGE_STORAGE and not propriete.name in ["resource_name", "resource_path"]:
			var valeur: Variant = materiau.get(propriete.name)
			valeurs.append(valeur.get_instance_id() if valeur is Object else valeur)
	return str(valeurs)


## La surface `surface` de `piece` en mesh d'une surface, chaque sommet lié aux liaisons de la fusion par `renvois` : ses
## os renvoyés pour une pièce skinnée ; tout sur la liaison de son os pour une pièce rigide (`POIDS_RIGIDE`) ; sans ses
## canaux libres (`CANAUX_LIBRES`). Avec `resolu`, ses tableaux résolus par la pile des couches (`recevoir_la_pile`),
## ses sommets, ses triangles, ses os et ses poids sont ceux-là.
static func _surface_liee(piece: MeshInstance3D, surface: int, renvois: PackedInt32Array, resolu: Dictionary) -> ArrayMesh:
	var tableaux := piece.mesh.surface_get_arrays(surface)
	var os := PackedInt32Array()
	if not resolu.is_empty():
		tableaux[Mesh.ARRAY_VERTEX] = resolu.positions
		tableaux[Mesh.ARRAY_INDEX] = resolu.indices
		tableaux[Mesh.ARRAY_WEIGHTS] = resolu.poids
		os = (resolu.os as PackedInt32Array).duplicate()
		for rang in os.size():
			os[rang] = renvois[os[rang]]
	elif piece.skin == null:
		var poids := PackedFloat32Array()
		var quatre := PackedInt32Array([renvois[0], renvois[0], renvois[0], renvois[0]])
		for _sommet in (tableaux[Mesh.ARRAY_VERTEX] as PackedVector3Array).size():
			os.append_array(quatre)
			poids.append_array(POIDS_RIGIDE)
		tableaux[Mesh.ARRAY_WEIGHTS] = poids
	else:
		os = tableaux[Mesh.ARRAY_BONES]
		for rang in os.size():
			os[rang] = renvois[os[rang]]
	tableaux[Mesh.ARRAY_BONES] = os
	for canal in CANAUX_LIBRES:
		tableaux[canal] = null
	var liee := ArrayMesh.new()
	liee.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, tableaux)
	return liee
