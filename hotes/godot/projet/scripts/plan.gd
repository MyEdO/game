## Le plan d'un élément `plan` (#3534, `src/hote/elements.ts`) : chaque trait en ligne brisée par les sommets de sa
## `trace` (#7300) et chaque point à sa
## position dans le contrôle (`MiseEnPage.point_du_plan`), sur l'emprise du plan (`emprise`, une part de son cadre 0..1)
## centrée dans le contrôle à l'échelle uniforme de son `cadre` (`MiseEnPage.rapport_de_l_emprise`) ou, sans lui,
## remplissant le contrôle hors de sa marge ; chacun à la
## couleur de son ton (`font_color` de la variation du thème qui porte ce nom), à l'épaisseur du thème (`epaisseur` de `Plan`) et au rayon de son ton (`rayon` de la
## variation du ton quand elle en porte un, sinon celui de `Plan`) ; un point qui nomme un `symbole` se trace par ce
## dessin de la famille `motif` (`Dessin.trace`), centré sur sa position et large de la fraction `symbole` du cadre
## (`MiseEnPage.cote_du_symbole`) fois son `echelle` au niveau montré (1 sans elle), au lieu de son rond ; un point qui
## porte une `sortie`, en flèche large d'un symbole dans son sens (#7024) ; l'emblème
## d'un point qui en porte un (`embleme`, `Dessin.embleme`) en pastille à son coin haut droit, l'écu de son tenant à la
## teinte de sa faction (`tenant`, `_teinte`) à son coin haut gauche (#5638, #5985).
## Un point dont le noyau pose le nom (`auNiveau`, sur un plan à `noms`, #5644) le montre, au niveau montré, au coin et
## au corps qu'il donne
## (`MiseEnPage.decalage_au_plan`, `corps_au_plan`), réduit pour tenir dans la largeur qu'il lui mesure
## (`corps_dans_la_place`), ou ne le montre pas
## (`etiquette` nulle à ce niveau) : le nom à la police de carte du thème de portée
## `art/noms_de_carte.tres` (`NomDeCarte`), sous son halo (`halo`, au `font_outline_color` de `Label`) ; celui d'un point à `bandeau` (le rang du cartouche de son nom, `ville` ou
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
## Entre les marques des points et leurs noms, le pion de chaque compagnie (`pions`, `PionDuPlan`, #5985) : son écu à
## la teinte de sa faction planté à son pied du niveau montré, marqué de son effectif et de l'emblème de sa faction, et
## sous lui, en marche, le trajet qui lui reste jusqu'au lieu visé, en tirets fléchés. Un plan à plusieurs `niveaux`
## (#5708) se zoome : il montre la fenêtre de son emprise réduite du facteur du niveau montré (`_fenetre`), bornée à
## l'emprise ; la molette et le double clic changent de niveau autour du pointeur, le glissé du bouton gauche déplace la
## fenêtre ; symboles, noms et pions y gardent leur taille à l'écran, le décor et les routes se rapprochent.
## `points`, `traits`, `symbole`, `decor`, `esquisse`, `surligne`, `unites`, `cadre` (en `cotes_du_cadre`), `emprise`,
## `noms`, `ecran`, `niveaux` et `pions` se posent par une `Liaison`.
class_name Plan
extends Container

## @contrat Éditeur
## Un plan dont le composant nomme un `pointeur` (`projet/scripts/plan.gd`, `pointeur = &"edition"` au composant
## `projet/composants/planDeLEditeur.tscn`, la forme du `Plan` de la zone `editeur.carte`) joue le bouton gauche sur
## son cadre, par sa zone imbriquée (`Zone.geste`) que la zone de l'écran relaie, en `{ <pointeur>: { geste: 'appui' |
## 'glisse' | 'relache', point: { case: { x, y }, f: { x, y } } } }` : `f`, le point `(u, v)` du cadre 0..1 du plan
## multiplié par les `unites` du `Plan` (`UNITES_DU_PLAN_DE_CARTE`), hors du cadre compris, `case`, sa partie entière ; l'appui au point
## appuyé, un glissé à chaque case nouvelle sous le bouton tenu, le relâché toujours, au point relâché, sur le plan ou
## hors de lui. Sans `pointeur`, un plan qui se zoome (plus d'un de ses `niveaux`) joue sa vue au pointeur
## (`_jouer_la_vue`) : la molette et le double clic zooment autour du point pointé, le glissé du bouton gauche déplace sa
## fenêtre ; un autre ne joue rien de son pointeur.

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

## Les niveaux de zoom du plan (champ `niveaux` du `Plan`) : le premier montre l'emprise, chaque autre la rapproche de
## son facteur.
var niveaux: Array = [1.0]:
	set(valeur):
		niveaux = valeur
		niveau = int(MiseEnPage.niveau_au_pas(niveau, 0, niveaux.size()))
		_vue_changee()
## Le pion de chaque compagnie (champ `pions` du `Plan`, `PionDuPlan`).
var pions: Array = []:
	set(valeur):
		pions = valeur
		queue_redraw()
## L'indice du niveau de zoom montré parmi `niveaux`.
var niveau := 0

const FAMILLE_DES_SYMBOLES := "motif"
const FAMILLE_DU_DECOR := "decor"
const NOMS := preload("res://art/noms_de_carte.tres")
## Les voies (`TraitDuPlan.voie`) dont la route se trace en tirets.
const VOIES_EN_TIRETS := ["air"]
## La part de la largeur d'un nom où le noyau l'ancre (`Etiquette.ancre`).
const PART_DE_L_ANCRE := {debut = 0.0, milieu = 0.5, fin = 1.0}
## Le rang de dessin du calque passé dessus, après celui de tout composant du plan.
const APRES_LES_COMPOSANTS := 1048576

## La case du cadre sous le bouton tenu, `null` relâché.
var _tenu: Variant = null
## Le centre de la fenêtre montrée, en fractions du cadre, `null` : celui de l'emprise ; le point du contrôle où le
## glissé de la fenêtre est rendu, `null` hors d'un glissé.
var _centre: Variant = null
var _glisse: Variant = null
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
			composant.visible = not p.has("auNiveau")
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
		_dessiner_le_trait(t)
	for p in points:
		if p.has("symbole"):
			var famille := _famille()
			var rect := _marque(p)
			draw_texture_rect(Dessin.trace(FAMILLE_DES_SYMBOLES, [p.symbole], MiseEnPage.echelle_de_dessin(rect.size.x, rect.size.y, famille.largeur, famille.hauteur)), rect, false)
		elif p.has("sortie"):
			_dessiner_la_sortie(p, places[p.id])
		else:
			draw_circle(places[p.id], _rayon(p.ton), _couleur(p.ton), true, -1.0, true)
		_dessiner_les_armes(p)
	_dessiner_les_pions()
	for nom in _noms_poses():
		if nom.ruban != null:
			draw_style_box(nom.style, nom.ruban)
		var texte: Dictionary = nom.texte
		if texte.halo != 0:
			draw_string_outline(texte.police, texte.origine, texte.texte, HORIZONTAL_ALIGNMENT_LEFT, -1, texte.corps, texte.halo, texte.contour)
		draw_string(texte.police, texte.origine, texte.texte, HORIZONTAL_ALIGNMENT_LEFT, -1, texte.corps, texte.couleur)
	if esquisse != null:
		_dessiner_l_esquisse()


## Le trait `t` par les sommets de sa `trace`, à son ton : plein, ou en tirets sur une voie de
## `VOIES_EN_TIRETS`.
func _dessiner_le_trait(t: Dictionary) -> void:
	var sommets := _trace(t)
	var epaisseur := get_theme_constant(&"epaisseur", &"Plan")
	if t.get("voie") not in VOIES_EN_TIRETS:
		draw_polyline(sommets, _couleur(t.ton), epaisseur, true)
		return
	var depart := sommets[0]
	for sommet in sommets.slice(1):
		draw_dashed_line(depart, sommet, _couleur(t.ton), epaisseur, MiseEnPage.tiret_du_trait(epaisseur), true, true)
		depart = sommet


## La sortie du point `p` posé au bord du plan en `vers`, au ton du point (`_fleche_de_la_sortie`). MyEdO/game#7024
func _dessiner_la_sortie(p: Dictionary, vers: Vector2) -> void:
	var fleche := _fleche_de_la_sortie(p, vers)
	var couleur := _couleur(p.ton)
	draw_line(fleche[3], fleche[0], couleur, get_theme_constant(&"epaisseur", &"Plan"), true)
	draw_colored_polygon(fleche.slice(0, 3), couleur)


## La flèche de la sortie du point `p` posé au bord du plan en `vers` : sa pointe sur ce point, ses deux ailes
## (`MiseEnPage.aile_de_la_fleche`), puis le départ de son trait, d'un symbole (`MiseEnPage.cote_du_symbole`) vers l'intérieur,
## contre le sens de sa `sortie` (`MiseEnPage.decalage_au_plan`). MyEdO/game#7024
func _fleche_de_la_sortie(p: Dictionary, vers: Vector2) -> PackedVector2Array:
	var l := MiseEnPage.cote_du_symbole(_echelle_au_niveau().x, symbole, _famille().largeur, _famille().hauteur).x
	var de := MiseEnPage.decalage_au_plan(vers, float(p.sortie.dx), float(p.sortie.dy), -l, -l)
	return PackedVector2Array([vers, MiseEnPage.aile_de_la_fleche(vers, de.x, de.y, l, 1.0), MiseEnPage.aile_de_la_fleche(vers, de.x, de.y, l, -1.0), de])


## La marque du point `p` dans le contrôle : son symbole (`MiseEnPage.cote_du_symbole`) à son `echelle` (1 sans elle,
## `MiseEnPage.taille_du_symbole`), sinon le carré de son rond.
func _marque(p: Dictionary) -> Rect2:
	var echelle: float = _au_niveau(p).echelle if p.has("auNiveau") else 1.0
	var cote := MiseEnPage.cote_du_rond(float(_rayon(p.ton))) if not p.has("symbole") else MiseEnPage.taille_du_symbole(MiseEnPage.cote_du_symbole(_echelle_au_niveau().x, symbole, _famille().largeur, _famille().hauteur), echelle)
	return Rect2(MiseEnPage.coin_du_centre(_place(p), cote.x, cote.y), cote)


## Ce que le point `p`, dont le noyau pose le nom, montre au niveau montré (`PointAuNiveau` : `echelle`, `etiquette`).
func _au_niveau(p: Dictionary) -> Dictionary:
	return p.auNiveau[niveau]


## Le facteur du niveau de zoom montré.
func _zoom() -> float:
	return float(niveaux[niveau])


## Au survol de l'écu d'un pion, le nom de sa compagnie ; au survol de la marque d'un point dont le noyau pose le nom
## (`auNiveau`), ce nom, qu'il soit montré ou masqué.
func _get_tooltip(ou: Vector2) -> String:
	for pion in pions:
		if _ecu_du_pion(pion).has_point(ou):
			return pion.nom
	for p in points:
		if p.has("auNiveau") and p.nom != "" and _marque(p).has_point(ou):
			return p.nom
	return ""


## Les noms que le plan montre ou dit au survol de leur marque (`_get_tooltip`) : ceux des points dont le noyau pose le
## nom.
func noms_lisibles() -> Array:
	var lisibles := []
	for p in points:
		if p.has("auNiveau") and p.nom != "":
			lisibles.append(p.nom)
	return lisibles


## Le rectangle de chaque nom que le plan pose au coin que le noyau donne (`_noms_poses`) : son ruban ou son texte.
func rectangles_des_noms() -> Array[Rect2]:
	var rectangles: Array[Rect2] = []
	for nom in _noms_poses():
		rectangles.append(nom.bloc)
	return rectangles


## Chaque nom posé par le noyau au niveau montré (`etiquette` non nulle de son `auNiveau`) : son ruban (`ruban`, `null` sans cartouche) et le
## style de son rang (`style`), son texte (`texte` : `texte`, `police`, `corps`, `origine`, `couleur`, `halo`,
## `contour`) et le rectangle qui le tient (`bloc`).
func _noms_poses() -> Array:
	var poses := []
	if noms == null:
		return poses
	var echelle := _echelle_au_niveau()
	for p in points:
		var e: Variant = _au_niveau(p).etiquette if p.has("auNiveau") else null
		if e == null:
			continue
		var centre := _place(p)
		var rang: String = p.get("bandeau", "")
		var corps_du_nom := int(MiseEnPage.corps_au_plan(float(e.corps), echelle.x))
		var police := NOMS.get_font(&"font", StringName(rang) if rang != "" else &"NomDeCarte")
		var texte: String = p.nom.to_upper() if rang != "" else p.nom
		var largeur := police.get_string_size(texte, HORIZONTAL_ALIGNMENT_LEFT, -1, corps_du_nom).x
		corps_du_nom = int(MiseEnPage.corps_dans_la_place(float(corps_du_nom), largeur, float(e.largeur), echelle.x))
		largeur = police.get_string_size(texte, HORIZONTAL_ALIGNMENT_LEFT, -1, corps_du_nom).x
		var haut_du_nom := MiseEnPage.decalage_au_plan(centre, float(e.dx), float(e.dy), echelle.x, echelle.y)
		var pose := {ruban = null, style = null}
		var coin: Vector2
		if rang != "":
			var c: Dictionary = e.cartouche
			pose.ruban = Rect2(MiseEnPage.decalage_au_plan(centre, float(c.dx), float(c.dy), echelle.x, echelle.y), MiseEnPage.decalage_au_plan(Vector2.ZERO, float(c.largeur), float(c.hauteur), echelle.x, echelle.y))
			pose.style = NOMS.get_stylebox(&"ruban", StringName(rang))
			coin = MiseEnPage.coin_du_texte(MiseEnPage.ancre_dans_le_ruban(pose.ruban.position.x, pose.ruban.size.x, haut_du_nom.y), largeur, PART_DE_L_ANCRE.milieu)
			pose.texte = _texte(texte, police, corps_du_nom, coin, NOMS.get_color(&"font_color", StringName(rang)), 0.0)
			pose.bloc = pose.ruban
		else:
			coin = MiseEnPage.coin_du_texte(haut_du_nom, largeur, PART_DE_L_ANCRE[e.ancre])
			pose.texte = _texte(texte, police, corps_du_nom, coin, _couleur(p.ton), float(noms.halo))
			pose.bloc = Rect2(coin, Vector2(largeur, police.get_height(corps_du_nom)))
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


## Les armes du point `p` sur sa marque (`_armes`) : la pastille de son emblème, un disque ivoire cerclé d'or qui le
## porte ; l'écu de son tenant, à la teinte de sa faction.
func _dessiner_les_armes(p: Dictionary) -> void:
	var armes := _armes(p)
	if armes.has("embleme"):
		var disque: Rect2 = armes.embleme
		var rayon := MiseEnPage.rayon_de_la_marque(disque.size.y)
		var cote := MiseEnPage.cote_d_une_piece(_marque(p).size.x, float(_famille().heraldique.armes.pastille))
		draw_circle(disque.get_center(), rayon, get_theme_color(&"ivoire", Dessin.TYPE), true, -1.0, true)
		draw_arc(disque.get_center(), rayon, 0.0, TAU, 32, get_theme_color(&"or_eclat", Dessin.TYPE), 1.5, true)
		var embleme := Dessin.embleme(p.embleme, cote)
		if embleme != null:
			draw_texture_rect(embleme, Rect2(MiseEnPage.coin_du_centre(disque.get_center(), cote, cote), Vector2(cote, cote)), false)
	if armes.has("tenant"):
		var ecu: Rect2 = armes.tenant
		_dessiner_l_ecu(Vector2(ecu.get_center().x, ecu.end.y), ecu.size.x, _teinte(p.tenant))


## Les rectangles des armes du point `p` au niveau montré, aux proportions des armes d'un lieu (`heraldique.armes` du
## catalogue), ceux que le noyau garde des noms (`boiteDeLaMarque`) : `embleme`, le disque de la pastille de son emblème,
## centré sur le coin haut droit de sa marque ; `tenant`, l'écu de son tenant, centré sur son bord gauche, sa pointe
## sous son bord haut.
func _armes(p: Dictionary) -> Dictionary:
	var armes: Dictionary = _famille().heraldique.armes
	var marque := _marque(p)
	var rects := {}
	if p.has("embleme"):
		var cote := MiseEnPage.cote_d_une_piece(marque.size.x, float(armes.pastille))
		var disque := MiseEnPage.cote_du_rond(MiseEnPage.rayon_de_la_pastille(cote, float(armes.disque)))
		rects.embleme = Rect2(MiseEnPage.coin_du_centre(Vector2(marque.end.x, marque.position.y), disque.x, disque.y), disque)
	if p.has("tenant"):
		var l := MiseEnPage.cote_d_une_piece(marque.size.x, float(armes.ecu))
		var hauteur := float(_famille().heraldique.ecu.hauteur)
		var pointe := MiseEnPage.pointe_de_l_ecu_du_tenant(marque.position, l, float(armes.pointe))
		rects.tenant = Rect2(MiseEnPage.coin_de_l_ecu(pointe, l, hauteur), MiseEnPage.taille_de_l_ecu(l, hauteur))
	return rects


## Le pion de chaque compagnie au niveau montré : d'abord le trajet qui reste à chaque compagnie en marche, de son pied,
## par chaque sommet de sa route (`reste`), au lieu qu'elle vise, en tirets à sa teinte sur un sous-trait de parchemin, fléché ; puis chaque écu à sa teinte,
## marqué de son effectif, sous l'emblème de sa faction sur son disque quand elle en a un, aux proportions du pion
## (`heraldique.pion` du catalogue).
func _dessiner_les_pions() -> void:
	var police := NOMS.get_font(&"font", &"Pion")
	var forme: Dictionary = _famille().heraldique.pion
	for pion in pions:
		if pion.reste.is_empty():
			continue
		var l := _largeur_du_pion(pion)
		var sommets := PackedVector2Array([_pied(pion)])
		for q in pion.reste:
			sommets.append(_au_plan(float(q.x), float(q.y)))
		var teinte := _teinte(pion.teinte)
		draw_polyline(sommets, Color(_teinte("carte-parchemin"), 0.75), 6.0, true)
		var de := sommets[0]
		var vers := sommets[0]
		for sommet in sommets.slice(1):
			de = vers
			vers = sommet
			draw_dashed_line(de, vers, teinte, 3.0, MiseEnPage.tiret_du_trajet(l), true, true)
		var pointe := PackedVector2Array([vers, MiseEnPage.aile_de_la_fleche(vers, de.x, de.y, l, 1.0), MiseEnPage.aile_de_la_fleche(vers, de.x, de.y, l, -1.0)])
		draw_colored_polygon(pointe, teinte)
	for pion in pions:
		var l := _largeur_du_pion(pion)
		var pied := _pied(pion)
		_dessiner_l_ecu(pied, l, _teinte(pion.teinte))
		var effectif := str(int(pion.effectif))
		var texte: Dictionary = forme.effectif
		if pion.has("embleme"):
			var disque := MiseEnPage.au_dessus_du_pied(pied, l, float(forme.disque.haut))
			var cote := MiseEnPage.cote_d_une_piece(l, float(forme.disque.embleme))
			draw_circle(disque, MiseEnPage.cote_d_une_piece(l, float(forme.disque.rayon)), get_theme_color(&"ivoire", Dessin.TYPE), true, -1.0, true)
			var embleme := Dessin.embleme(pion.embleme, cote)
			if embleme != null:
				draw_texture_rect(embleme, Rect2(MiseEnPage.coin_du_centre(disque, cote, cote), Vector2(cote, cote)), false)
			texte = forme.sousLEmbleme
		var milieu := MiseEnPage.au_dessus_du_pied(pied, l, float(texte.haut))
		var taille := int(MiseEnPage.corps_au_plan(float(texte.corps), l))
		var largeur := police.get_string_size(effectif, HORIZONTAL_ALIGNMENT_LEFT, -1, taille).x
		var origine := MiseEnPage.origine_du_texte_centre(milieu, largeur, police.get_ascent(taille), police.get_descent(taille))
		draw_string(police, origine, effectif, HORIZONTAL_ALIGNMENT_LEFT, -1, taille, NOMS.get_color(&"font_color", &"Pion"))


## La largeur à l'écran de l'écu du pion `pion` au niveau montré : la sienne au premier niveau, divisée par le zoom.
func _largeur_du_pion(pion: Dictionary) -> float:
	return MiseEnPage.cote_d_une_piece(_echelle_au_niveau().x, float(pion.largeur))


## Le point du contrôle où se plante la pointe de l'écu du pion `pion` au niveau montré.
func _pied(pion: Dictionary) -> Vector2:
	var pied: Dictionary = pion.auNiveau[niveau]
	return _au_plan(float(pied.x), float(pied.y))


## Le rectangle qui tient l'écu du pion `pion` au niveau montré.
func _ecu_du_pion(pion: Dictionary) -> Rect2:
	var l := _largeur_du_pion(pion)
	var hauteur := float(_famille().heraldique.ecu.hauteur)
	return Rect2(MiseEnPage.coin_de_l_ecu(_pied(pion), l, hauteur), MiseEnPage.taille_de_l_ecu(l, hauteur))


## Un écu large de `l` à la `teinte`, cerclé d'or, sa pointe en `pointe` (`_ecu`).
func _dessiner_l_ecu(pointe: Vector2, l: float, teinte: Color) -> void:
	var contour := _ecu(pointe, l)
	draw_colored_polygon(contour, teinte)
	var ferme := contour.duplicate()
	ferme.append(contour[0])
	draw_polyline(ferme, get_theme_color(&"or_eclat", Dessin.TYPE), 1.5, true)


## Le contour d'un écu large de `l`, sa pointe en `pointe`, au contour d'un écu du catalogue (`heraldique.ecu` : sa
## hauteur, ses flancs et ses courbes, `MiseEnPage.point_de_l_ecu`).
func _ecu(pointe: Vector2, l: float) -> PackedVector2Array:
	var ecu: Dictionary = _famille().heraldique.ecu
	var contour := PackedVector2Array()
	for i in MiseEnPage.POINTS_DE_L_ECU:
		contour.append(MiseEnPage.point_de_l_ecu(pointe, i, l, float(ecu.hauteur), float(ecu.flanc), float(ecu.courbe)))
	return contour


## La couleur de la teinte `teinte` : elle-même en `#rrggbb`, sinon celle du jeton des teintes de la famille des symboles
## (les `--carte-*` du kit).
func _teinte(teinte: String) -> Color:
	return Color.html(teinte if teinte.begins_with("#") else str(_famille().teintes[teinte]))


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
	var clot: Vector2 = les_points[-1] if esquisse.outil == "trace" else les_points[0]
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


## La part du cadre montrée : l'emprise réduite du facteur du niveau montré (`_zoom`), centrée sur `_centre` (celui de
## l'emprise sans lui) et bornée à l'emprise ; l'emprise entière au premier niveau.
func _fenetre() -> Dictionary:
	var e := [float(emprise.x), float(emprise.y), float(emprise.largeur), float(emprise.hauteur)]
	var taille := MiseEnPage.taille_de_la_fenetre(_zoom(), e[2], e[3])
	var c: Vector2 = _centre if _centre != null else MiseEnPage.centre_de_l_emprise(e[0], e[1], e[2], e[3])
	var coin := MiseEnPage.coin_de_la_fenetre(c, _zoom(), e[0], e[1], e[2], e[3])
	return {x = coin.x, y = coin.y, largeur = taille.x, hauteur = taille.y}


## Le point du contrôle où se pose le point (`x`, `y`) du cadre 0..1 (`MiseEnPage.point_du_plan`), dans la fenêtre
## montrée (`_fenetre`).
func _au_plan(x: float, y: float) -> Vector2:
	var f := _fenetre()
	return MiseEnPage.point_du_plan(size, x, y, _rapport(), _marge(), f.x, f.y, f.largeur, f.hauteur)


## Les sommets de la `trace` du trait `t` (fractions du cadre 0..1) dans le contrôle (`_au_plan`). MyEdO/game#7300
func _trace(t: Dictionary) -> PackedVector2Array:
	var sommets := PackedVector2Array()
	for q in t.trace:
		sommets.append(_au_plan(float(q.x), float(q.y)))
	return sommets


## La place du point `p` dans le contrôle.
func _place(p: Dictionary) -> Vector2:
	return _au_plan(float(p.x), float(p.y))


## Les pixels d'une fraction de la largeur et de la hauteur du cadre (`MiseEnPage.echelle_du_plan`), à la fenêtre montrée.
func _echelle() -> Vector2:
	var f := _fenetre()
	return MiseEnPage.echelle_du_plan(size, _rapport(), _marge(), f.largeur, f.hauteur)


## Les pixels d'une fraction du cadre à la taille que gardent les marques quand le plan se rapproche
## (`MiseEnPage.echelle_au_zoom`) : celle de l'emprise entière.
func _echelle_au_niveau() -> Vector2:
	return MiseEnPage.echelle_au_zoom(_echelle(), _zoom())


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
		_jouer_la_vue(event)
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
	var f := _sous(ou, unites)
	var c := MiseEnPage.case_du_point(f)
	return {case = {x = c.x, y = c.y}, f = {x = f.x, y = f.y}}


## Le point du cadre sous le point `ou` du contrôle, dans la fenêtre montrée, en `par_cote` par côté du cadre.
func _sous(ou: Vector2, par_cote: float) -> Vector2:
	var f := _fenetre()
	return MiseEnPage.point_sous_le_plan(size.x, size.y, ou, par_cote, _rapport(), _marge(), f.x, f.y, f.largeur, f.hauteur)


## La vue d'un plan qui se zoome (plus d'un niveau) jouée au pointeur : la molette rapproche ou éloigne d'un niveau, le
## double clic rapproche, chacun autour du point pointé ; le glissé du bouton gauche déplace la fenêtre.
func _jouer_la_vue(event: InputEvent) -> void:
	if niveaux.size() == 1:
		return
	if event is InputEventMouseButton and event.pressed and event.button_index in [MOUSE_BUTTON_WHEEL_UP, MOUSE_BUTTON_WHEEL_DOWN]:
		zoomer(1 if event.button_index == MOUSE_BUTTON_WHEEL_UP else -1, event.position)
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		_glisse = event.position if event.pressed else null
		if event.double_click:
			zoomer(1, event.position)
	elif event is InputEventMouseMotion and _glisse != null:
		var echelle := _echelle()
		_poser_le_centre(MiseEnPage.centre_au_glisse(_centre_de_la_fenetre(), _glisse.x, _glisse.y, event.position.x, event.position.y, echelle.x, echelle.y))
		_glisse = event.position
	else:
		return
	accept_event()


## Le niveau de zoom `pas` niveaux plus fort (négatif : plus faible), borné aux `niveaux`, le point du cadre sous le point
## `ou` du contrôle gardé sous lui.
func zoomer(pas: int, ou: Vector2) -> void:
	var cible := int(MiseEnPage.niveau_au_pas(niveau, pas, niveaux.size()))
	if cible == niveau:
		return
	var centre := _centre_de_la_fenetre()
	var sous := _sous(ou, 1.0)
	var de := _zoom()
	niveau = cible
	_poser_le_centre(MiseEnPage.centre_au_zoom(sous, centre.x, centre.y, de, _zoom()))


## Le centre de la fenêtre posé en `centre`, borné comme la fenêtre (`_fenetre`).
func _poser_le_centre(centre: Vector2) -> void:
	_centre = centre
	_centre = _centre_de_la_fenetre()
	_vue_changee()


## Le centre de la fenêtre montrée (`_fenetre`).
func _centre_de_la_fenetre() -> Vector2:
	var f := _fenetre()
	return MiseEnPage.centre_de_l_emprise(f.x, f.y, f.largeur, f.hauteur)


func _vue_changee() -> void:
	queue_redraw()
	queue_sort()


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

