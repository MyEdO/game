---
paths:
  - "Source/**"
  - "docs/raw/**"
  - "scripts/raw/**"
---

# VO, édition 5e et langue

Se charge avec `.claude/rules/raw-et-sources.md`, dont elle est la scission par taille.

- Au doute de lecture d'une règle VF (sens, référent ou nombre ambigus, phrase qui paraît amputée), ouvre le passage jumeau de la VO (dossier `Source/` sans préfixe, ou son PDF) et le PDF VF, pour exclure une erreur d'extraction, avant toute question à l'utilisateur ; cela vaut pour tout livre dont la VO est au dépôt. La règle reste citée en VF et la VO l'éclaire ; une valeur divergente reste celle de la VF, et la divergence se signale sans s'importer. `user-doctrine-doute-sur-la-vf-regarder-la-vo`
- Un système de règles qu'aucun livre autorisé ne couvre se prend au livre VO de `Source/` qui le décrit, intégré d'abord par le skill `ajouter-un-livre-source`, puis cité comme un livre FR ; quand un livre VF autorisé couvre le système, il fait foi. `user-doctrine-vo-autorisee-pour-tout-systeme-manquant`
- Une prose VO reste verbatim, jamais traduite ; sans texte VF, l'application affiche la VO. `user-doctrine-edition-5e-coeur-remplace-ldb-raw-sauf-errata`
- En 5e, le CRB remplace le LDB : une règle du LDB absente du CRB n'existe pas, ni convertie ni repliée ; l'Appendice I (CRB 116 l.3-36) ne vaut que pour les suppléments, Avantage de groupe d'AA compris (CRB 116 l.15). Le RAW 5e est strict : un écart est un errata prouvé au PDF, et une table reprise du monde Foundry n'entre qu'en règle optionnelle. Un module inadapté à l'édition ou à la langue se refactorise dans son lot ; changer un sentier en cours (#1388, #1463, #1739) se négocie sur son ticket. `user-doctrine-edition-5e-coeur-remplace-ldb-raw-sauf-errata`
- Les tomes VO de L'Ennemi Intérieur, leurs compagnons, `Enemy Within Developer Diaries` et `Enemy Within Supplementary` se lisent pour comprendre la campagne ; un livre présent en VF se cite en VF. La lecture de `Enemy Within Supplementary` et la citation en VF sont des choix révisables de l'orchestrateur, pas l'arbitrage. Une donnée de jeu n'en sort que par la règle de la donnée mécanique absente de la VF (`.claude/rules/donnees-catalogue.md`) ; le reste se tranche avec l'utilisateur au démarrage des tomes 4 et 5. Les sept `*.fr.md` de `Source/` (tome 5 et son compagnon) sont des traductions DeepL de l'utilisateur : ni VF publiée, ni arbitrées. `user-doctrine-lecture-vo-campagne-pour-comprendre`
