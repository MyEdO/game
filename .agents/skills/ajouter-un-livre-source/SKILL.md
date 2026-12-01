---
name: ajouter-un-livre-source
description: À utiliser quand on intègre un nouveau livre ou supplément WFRP (PDF → Source/ → Atlas → données), quand une abréviation de livre inconnue apparaît dans une réf, ou avant de citer un livre absent de docs/sources-vf.md.
---
<!-- GENERATED: agents:sync; source=.claude/skills/ajouter-un-livre-source/SKILL.md -->

# Ajouter un livre source

Lire **`docs/ajouter-un-livre-source.md`** — pipeline complet : extraction Marker, découpe en
chapitres `Source/<Livre>/NN - Titre.md`, enregistrement dans `src/data/books.json` (dont `BOOKS` dérive),
intégration Atlas `docs/raw/`, curation MANUELLE de la donnée taguée `source`, gardes
`coverage.mjs`/`reconcile.mjs`. ⚠ Seuls les livres AUTORISÉS au § Sources VF d'`AGENTS.md` : FR ; en
VO, le Core Rulebook 5e (#1816) et le livre qui décrit un système de règles qu'aucun livre autorisé ne
couvre, intégré ici avant d'être cité comme un livre FR, la VF faisant foi dès qu'elle couvre le système,
sa prose verbatim sans traduction (`user-doctrine-vo-autorisee-pour-tout-systeme-manquant`). Les PDFs
sont faillibles — vérifier cas par cas.
