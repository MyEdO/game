extends SceneTree

## Le meuble de l'actif garde sa place et sa taille quels que soient ses offres et la fiche ouverte, qui s'arrête au-dessus
## de lui comme l'ordre du tour, et la chronique au-dessus de la fin du tour (#3935, `Disposition`).
const RECETTE_AUTONOME := true
const FENETRE := Vector2i(1575, 720)
var _fautes: Array[String] = []


func _initialize() -> void:
	_recetter.call_deferred()


func _recetter() -> void:
	root.size = FENETRE
	var ecran := (load("res://scenes/Ecran.tscn") as PackedScene).instantiate()
	root.add_child(ecran)
	var scene := ecran.get_node("Interface/Ossature/Colonne/Milieu/Scene")
	(scene.get_node("Disposition") as Disposition).disposer(null, true)
	var chene := scene.get_node("Actif/Poste/Meuble/Fond/Chene") as Control
	var fiche := scene.get_node("../Fiche") as Control
	var ordre := scene.get_node("Hud/Corps/Ordre") as Control
	var chronique := scene.get_node("Chronique") as Control
	var tour := scene.get_node("Tour") as Control
	var zones := Zone.racines(ecran)
	var rapides := scene.get_node("Actif/Poste/Meuble/Garni/Rapides") as Control
	var places: Array[Rect2] = []
	var rangees: Array[Rect2] = []
	for etat in [_vue_sans_actif(), _vue(1, 1, false), _vue(4, 6, false), _vue(9, 12, false), _vue(9, 12, true), _vue(0, 0, true)]:
		Zone.montrer_toutes(zones, etat)
		for i in 6:
			await process_frame
		if chronique.get_global_rect().intersects(tour.get_global_rect()):
			_fautes.append("la chronique sur la fin du tour : %s sur %s" % [chronique.get_global_rect(), tour.get_global_rect()])
		if not chene.is_visible_in_tree():
			continue
		places.append(chene.get_global_rect())
		rangees.append(rapides.get_global_rect())
		for autre: Control in [ordre] + ([fiche] if fiche.visible else []):
			if autre.get_global_rect().intersects(places[-1]):
				_fautes.append("%s sous le meuble : %s sur %s" % [autre.name, autre.get_global_rect(), places[-1]])
	if places.size() != 5 or not fiche.visible:
		_fautes.append("le meuble ou la fiche ouverte ne se montre pas")
	for tenues: Array[Rect2] in [places, rangees]:
		if tenues.any(func(place: Rect2) -> bool: return not place.is_equal_approx(tenues[0])):
			_fautes.append("%s change de place ou de taille : %s" % ["le meuble" if tenues == places else "la rangée des emplacements", tenues])
	ecran.queue_free()
	await process_frame
	for faute in _fautes:
		push_error("[meuble-de-l-actif] " + faute)
	print("[meuble-de-l-actif] erreurs=", _fautes.size())
	quit(0 if _fautes.is_empty() else 1)


## La vue d'un actif de `actions` plaques et `familles` pastilles, sa fiche ouverte (`avec_fiche`) ou non.
func _vue(actions: int, familles: int, avec_fiche: bool) -> Dictionary:
	var offres: Array = [_choix("economie/aucun", [_bouton(0)])] + range(familles).map(func(i: int) -> Dictionary: return _choix("offre/%d" % i, []))
	if actions > 0:
		offres.append(_choix("economie/action", range(actions).map(_bouton)))
	var vue := {
		"combat.actif": [_entite("actif", actions)],
		"combat.offres": offres,
		"combat.rapides": range(6).map(func(i: int) -> Dictionary: return _bouton(i) if i < actions else {type = "ligne", id = "action/%d" % i, ton = "neutre", texte = "Libre", detail = null, touche = null}),
		"journal.lignes": range(3).map(func(i: int) -> Dictionary: return {type = "ligne", id = "journal/%d" % i, ton = "neutre", texte = "Un héros agit", detail = null}),
		"combat.ordre": range(12).map(func(i: int) -> Dictionary: return _entite("ordre/%d" % i)),
	}
	if avec_fiche:
		vue["fiche.porteur"] = [_entite("porteur")]
	return vue


## La vue du début d'un round : la fin du tour, fermée, sans actif ni fiche.
func _vue_sans_actif() -> Dictionary:
	var vue := _vue(0, 0, false)
	vue.erase("combat.actif")
	vue.erase("combat.rapides")
	return vue


## Une entité de `etats` États et d'autant de cases de Mouvement.
func _entite(id: String, etats := 0) -> Dictionary:
	var jetons := {type = "entite", id = "mouvement", ton = "neutre", nom = "Mouvement", elements = range(etats).map(func(i: int) -> Dictionary: return _puce("jeton/%d" % i))}
	return {type = "entite", id = id, ton = "neutre", nom = "Un héros au nom qui n'en finit pas", elements = [jetons] + range(etats).map(func(i: int) -> Dictionary: return _puce("etat/%d" % i))}


func _puce(id: String) -> Dictionary:
	return {type = "puce", id = id, ton = "neutre", libelle = "Empoisonné", valeur = "2", detail = null, jeu = null}


func _bouton(rang: int) -> Dictionary:
	return {type = "bouton", id = "action/%d" % rang, libelle = "Intimider", jeu = {suite = []}, presse = false, focus = false, detail = null, touche = null, refus = null}


func _choix(id: String, valeurs: Array) -> Dictionary:
	return {type = "choix", id = id, ton = "neutre", libelle = "Compétence", focus = false, refus = null, valeurs = valeurs}
