extends SceneTree

## Les boutons de l'écran publié (`hotes/godot/pont/CONTRAT.md`, section « Écran publié ») :
## `PontDuNoyau.boutons_a_l_ecran` tait le bouton que son défilement cache, et publie celui d'une liste `top_level`
## ouverte hors du défilement qui porte sa pastille (`PastilleDeChoix`), que ce défilement ne découpe pas.

const RECETTE_AUTONOME := true


func _initialize() -> void:
	_recetter.call_deferred()


func _recetter() -> void:
	var racine := Control.new()
	root.add_child(racine)
	var defilement := ScrollContainer.new()
	defilement.position = Vector2(0, 200)
	defilement.size = Vector2(100, 40)
	racine.add_child(defilement)
	var rangee := HBoxContainer.new()
	defilement.add_child(rangee)
	_bouton(rangee, "vu")
	_bouton(rangee, "défilé")
	var liste := PanelContainer.new()
	liste.top_level = true
	rangee.add_child(liste)
	_bouton(liste, "de la liste")
	for i in 3:
		await process_frame
	liste.global_position = Vector2(0, 50)
	var textes := PontDuNoyau.boutons_a_l_ecran([racine]).map(func(b: Dictionary) -> String: return b.texte)
	var fautes := 0 if textes == ["vu", "de la liste"] else 1
	if fautes:
		push_error("[boutons-a-l-ecran] « vu » et « de la liste » attendus, %s rendus" % [textes])
	print("[boutons-a-l-ecran] erreurs=", fautes)
	quit(fautes)


## Un bouton neuf de texte `texte` sous `parent`, large comme le défilement.
func _bouton(parent: Node, texte: String) -> void:
	var bouton := Button.new()
	bouton.text = texte
	bouton.custom_minimum_size = Vector2(90, 30)
	parent.add_child(bouton)
