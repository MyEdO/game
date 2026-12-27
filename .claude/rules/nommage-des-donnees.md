---
paths:
  - "src/data/schemas/**"
---

# Nommer un champ de donnée

- **Un concept a une clé, une seule, dans tous les datasets.** Avant de nommer un champ, cherche son concept dans `src/data/schemas/` par `git grep`, en français ET en anglais (`difficulty`/`difficulte`, `price`/`prix`, `radiusM`/`radiusMeters`) : la clé qui existe se reprend telle quelle, langue comprise ; si plusieurs existent, prends la plus employée. #1463
- **Un concept neuf se nomme en français**, en camelCase sans accent, par le mot du livre : un nom pour une valeur, un pluriel pour une liste, un adjectif ou un participe pour un drapeau (`commun`). L'unité s'écrit dans le nom quand la valeur est un nombre nu (`hauteurM`).
- **Deux champs d'un même objet ne sont jamais la traduction ni le singulier l'un de l'autre.** Un texte imprimé et sa mécanique se distinguent par ce qu'ils sont, pas par la langue.
- Renommer une clé existante est un lot de forme à part (`.claude/rules/donnees.md`), sur tous ses porteurs, jamais au passage d'un autre geste.
