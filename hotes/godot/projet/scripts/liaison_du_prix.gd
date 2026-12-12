## Sous le verdict, une ligne de conséquence. Le pont fournit les deux montants déjà formatés.
## add_text garde les crochets des textes d'auteur littéraux. Une ligne sans prix reste entière.
extends Liaison


func poser(element: Dictionary) -> void:
	var ligne := get_parent() as RichTextLabel
	ligne.clear()
	ligne.push_paragraph(HORIZONTAL_ALIGNMENT_CENTER)
	var ton := StringName(element.get("ton", "neutre"))
	ligne.push_color(ligne.get_theme_color(&"font_color", ton if ligne.has_theme_color(&"font_color", ton) else &"Label"))
	var prix: Variant = element.get("prix")
	if prix is Dictionary:
		if element.has("libellePrix"):
			ligne.add_text(str(element.libellePrix) + "  ")
		ligne.push_strikethrough()
		ligne.add_text(str(prix.de))
		ligne.pop()
		ligne.add_text(" → ")
		ligne.push_bold()
		ligne.add_text(str(prix.vers))
		ligne.pop()
	else:
		ligne.add_text(str(element[champ]))
	ligne.pop()
	ligne.pop()
