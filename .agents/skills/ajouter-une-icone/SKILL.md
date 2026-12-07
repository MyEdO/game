---
name: ajouter-une-icone
description: À utiliser quand une affordance a besoin d'une icône, dès qu'on est tenté de mettre un émoji dans l'UI ou une donnée d'affichage, ou quand le garde no-emoji-affordance échoue.
---
<!-- GENERATED: agents:sync; source=.claude/skills/ajouter-une-icone/SKILL.md -->

# Ajouter une icône

Lire **`docs/ajouter-une-icone.md`** — registre auto-chargé (`src/data/schemas/icons/defs/` + gen-registry),
charte de dessin (24×24, `currentColor`, lisible à 14px ; un tracé nu `trace` que la primitive qui l'affiche peint
à son trait, ou une pièce peinte `svg`), deux rendus (`picto` du kit web, `Dessin` et `IconeDuCatalogue` de Godot,
chacun avec son trait). Toute affordance = **id d'icône EN DONNÉE** — jamais un émoji ;
la liste d'exceptions du garde `no-emoji-affordance.test.ts` doit SE VIDER, jamais grossir.
