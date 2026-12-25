---
paths:
  - "docs/raw/**"
  - "src/data/**"
  - "scripts/docs/guide/**"
---

# Guide des règles : la fiche de ce que tu ajoutes

Le guide du site (`scripts/docs/guide/`) se construit de l'Atlas et du Compendium. La PR qui ajoute une règle ou une entrée remplit sa place dans le guide ; `scripts/corpus/docs/guide-des-regles.test.mjs` refuse la plupart des oublis, en nommant l'entrée. #7656

- Une fiche ou une donnée se corrige, jamais la page.
- **Section `## ` de l'Atlas** : la règle s'écrit pour un lecteur entre `### Règle` et `### Preuves`, au format de `regles.mjs`, comparée au livre ligne à ligne. Elle se range dans `sommaire.json` : `sections` du sujet où un joueur la cherche, ou `dites` si un sujet la dit déjà en entier ou si elle ne porte aucune règle. Une règle que le guide ne dit nulle part n'est pas « dite » : cherche-la dans la page construite.
- **Entrée tirée d'un livre en VO** (`language: "VO"` de `books.json`), rangée de table comprise : son texte français dans `vf.json`, sous sa catégorie et son id. `""` quand le nom et les champs de la fiche disent tout ; le numéro de page seul quand la 5e garde le texte de la 4e. `src/data` ne reçoit pas cette prose.
- **Entrée tirée d'un livre en VF** : sa prose verbatim suffit.
- **Catégorie ou groupe neuf** : sa liste, sa famille ou sa colonne dans `catalogue.json`.
- **Carrière** : ses races viennent des tables de tirage des espèces. Celle où aucune race n'entre à la création le dit dans `races`, sous la liste « Carrières » de `catalogue.json`.
- **Gabarit de créature, profil d'équipage, table à tirer** : le Compendium du guide ne les montre pas seul. Écris la section d'Atlas qui les dit, et cite une table par `Table : effectTables/<id>`.
- Vérifie par `npm run guide:construire`, puis lis ta fiche dans `dist/guide-des-regles/index.html`.
