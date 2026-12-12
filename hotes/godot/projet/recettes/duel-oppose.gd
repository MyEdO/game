extends SceneTree

## L'ordre du pont, les cartes avant le dé et la conséquence qui les remplace (#6674).
const RECETTE_AUTONOME := true
const CORPS := "fenetre.corps"
var _fautes: Array[String] = []


func _initialize() -> void:
	_recetter.call_deferred()


func _recetter() -> void:
	var scene := load("res://ecrans/cascade/oppose.tscn") as PackedScene
	var cadre := scene.instantiate()
	root.add_child(cadre)
	var zones := Zone.racines(cadre)
	var gauche := cadre.find_child("Gauche", true, false).get_node("Zone") as Zone
	var droite := cadre.find_child("Droite", true, false).get_node("Zone") as Zone
	var camps := [{id = "jets/0/reponse"}, {id = "jets/0/fige"}]
	for i in 2:
		if Zone.elements_de(zones, gauche, {CORPS: camps}) != [camps[0]] or Zone.elements_de(zones, droite, {CORPS: camps}) != [camps[1]]:
			_fautes.append("le premier camp du pont doit rester à gauche")
		camps.reverse()
	var enjeu := {type = "ligne", id = "jets/0/enjeu/0", ton = "reussite", texte = "Gagné −10 %", detail = null}
	var prix := {type = "ligne", id = "jets/0/consequence/0", ton = "reussite", texte = "Achat · 10 CO → 9 CO", detail = null, libellePrix = "Achat", prix = {de = "10 CO", vers = "9 CO"}}
	var offres := cadre.find_child("Enjeux", true, false) as Control
	var termes := cadre.find_child("Termes", true, false) as Control
	Zone.montrer_toutes(zones, {CORPS: [enjeu]})
	if not offres.visible or termes.visible or offres.get_child_count() != 2:
		_fautes.append("avant le dé, une carte et aucun prix conclu")
	Zone.montrer_toutes(zones, {CORPS: [prix]})
	var ligne := termes.get_child(-1) as RichTextLabel
	if offres.visible or not termes.visible or ligne == null or ligne.get_parsed_text().strip_edges() != "Achat  10 CO → 9 CO":
		_fautes.append("après le dé, un seul prix remplacé et aucune carte")
	var billet := {type = "ligne", id = prix.id, ton = "neutre", texte = "Extérieur [pont] · 2/–", detail = null}
	Zone.montrer_toutes(zones, {CORPS: [billet]})
	if ligne == null or ligne.get_parsed_text().strip_edges() != billet.texte:
		_fautes.append("un tarif inchangé retrouve son texte entier")
	cadre.queue_free()
	await process_frame
	for faute in _fautes:
		push_error("[duel-oppose] " + faute)
	print("[duel-oppose] erreurs=", _fautes.size())
	quit(0 if _fautes.is_empty() else 1)
