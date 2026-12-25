---
name: ajouter-une-donnee
description: À utiliser quand on ajoute ou cure une entrée dans un src/data/*.json (trapping, qualité, carrière, machine de guerre, trait naval, activité, critique, lieu…), ou dès qu'on est tenté d'ajouter un id/label sans avoir vérifié qu'il existe déjà ailleurs. Route vers le skill de domaine dédié si l'ajout est un sort, un effet mécanique, une icône ou un livre.
---
<!-- GENERATED: agents:sync; source=.claude/skills/ajouter-une-donnee/SKILL.md -->

# Ajouter une donnée dans src/data

Lire **`docs/ajouter-une-donnee.md`** (déroulé) et **`docs/donnees.md`** (carte + conventions + pièges
d'homonymes). Check-first, routage vers un skill de domaine, champ = Source RAW ⊕ convention voisine,
forme selon l'intention du RAW et canonicalisation : `.claude/rules/donnees.md`, chargée dès qu'un
`src/data/*.json` est lu ou écrit ; fusion de collections, variantes multi-livres, spécialisations, livres
fan et donnée VO : `.claude/rules/donnees-catalogue.md`, chargée de même. La place de
l'entrée dans le guide des règles du site : `.claude/rules/guide-des-regles.md`, chargée de même. Pour une donnée visible au Compendium, jouer le geste correspondant dans Godot.
