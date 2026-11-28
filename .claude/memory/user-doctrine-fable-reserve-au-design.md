---
name: user-doctrine-fable-reserve-au-design
description: "Fable crée les primitives d'interface (au plus des compositions) et les modèles 3D ; un écran se compose des primitives et gabarits sans Fable. Codex ne fait ni 3D ni design UI."
metadata:
  type: user
---

**Verbatim (2026-11-17)** : « Fable est bien pour le design et la 3D principalement mais opus est pas mal pour le reste » ; **verbatim (2026-11-18)** : « Utilise fable le moins possible, seulement sur les éléments de design. Ce qui fait partie du code pure c est à un autre modèle de le faire ».

**Verbatim (2026-11-19)** : « La seule restriction c'est que Codex ne peut pas traiter de sujet 3D ni de Design UI. Il peut faire des images mais pas du design svg/html/css car Fable le fait bien mieux »

**Précision (2026-11-19)** : « Enfin tu comprends ce que je veux dire par "svg html css" ? Je parlais de maquette »

**Verbatim (2026-11-28)**, sur les écrans du jeu de bandes (#5197) : « Une composition au kit commun en attendant mieux. Quelque soit le projet, l'UI doit etre la chose qui doit etre facilement modifiable. On parlait de gabari, de primitive et autres. Même si ce qui existe deja n'est pas validé, que ce soit ce qui est de godot ou le roguelite, la méthodologie doit faire que modifier une interface doit etre simple et que Fable n'est utile que pour créer des primitives et au plus des compositions »

**Why :** Fable coûte cher ; son apport est l'œil du dessinateur, pas l'écriture du code. Une interface faite de primitives et de gabarits se modifie à un seul endroit (fiche `user-doctrine-ui-coherente-par-primitives-comme-les-donnees`), donc sans repasser par Fable.
**How to apply :** confier les sujets 3D à une session Claude et la création de modèles à Fable (`modeleur`). Confier à Fable la création des primitives d'interface, et au plus d'une composition qu'aucune primitive ni aucun gabarit existant ne couvre, y compris en SVG, HTML ou CSS. Un écran, dans tout projet et tout hôte, se compose des primitives et gabarits existants sans Fable, même s'ils ne sont pas encore validés : leur validation les modifie en place, et chaque écran suit. L'absence d'une validation de maquette ne bloque donc pas un écran composé. Codex peut produire des images et implémenter une maquette validée, quel que soit le langage de l'interface. Le portage dans Godot (`ecraniste`), la vérification et la lecture suivent `calibrage.md`.
