---
paths:
  - "docs/raw/**"
  - "src/data/**"
  - "scripts/docs/guide/**"
---

# Guide des règles : la fiche de ce que tu ajoutes

Le guide du site (`scripts/docs/guide/`) se construit de l'Atlas et du Compendium. La PR qui ajoute une règle ou une entrée remplit sa place dans le guide ; `scripts/corpus/docs/guide-des-regles.test.mjs` refuse la plupart des oublis, en nommant l'entrée. #7656

- Une fiche ou une donnée se corrige, jamais la page.
- **Rien ne s'écrit deux fois.** Ce que `src/data` sait se lit dans la donnée : ni l'Atlas (`### Règle`), ni `vf.json`, ni `catalogue.json` ne recopient une valeur, un bonus, une liste de Traits ou d'objets. Une donnée que la fiche ne montre pas encore s'ajoute à sa projection (`src/noyau/codex/registry.ts`), qui sert aussi le jeu. Dans une table de l'Atlas, « = » lit la valeur (`donnees.mjs`) : nomme la rangée comme l'entrée et la colonne comme son fait.
- **Section `## ` de l'Atlas** : la règle s'écrit pour un lecteur entre `### Règle` et `### Preuves`, au format de `regles.mjs`, comparée au livre ligne à ligne. Elle se range dans `sommaire.json` : `sections` du sujet où un joueur la cherche, ou `dites` si un sujet la dit déjà en entier ou si elle ne porte aucune règle. Une règle que le guide ne dit nulle part n'est pas « dite » : cherche-la dans la page construite.
- **Le guide ne dit que les livres.** Une règle maison reste au jeu et porte `maison` dans `src/data` : l'entrée sans livre n'entre pas au guide, et `maison.mjs` retire d'une fiche la valeur que sa raison dit posée : « Encombrement posé sur… », « Disponibilité que le livre n'imprime pas », « sans prix ». Un récit de scénario ou d'ambiance n'est pas une règle, même sourcé : sa section d'Atlas reste sans `### Règle`, aux `dites`.
- **Entrée tirée d'un livre en VO** (`language: "VO"` de `books.json`), rangée de table comprise : son texte français dans `vf.json`, sous sa catégorie et son id ; il dit seulement ce que les champs de la fiche ne disent pas, `""` quand ils disent tout ; le numéro de page seul quand la 5e garde le texte de la 4e. `src/data` ne reçoit pas cette prose.
- **Entrée tirée d'un livre en VF** : sa prose verbatim suffit.
- **Catégorie ou groupe neuf** : sa liste, sa famille ou sa colonne dans `catalogue.json`.
- **Carrière** : ses races viennent des tables de tirage des espèces. Celle où aucune race n'entre à la création le dit dans `races`, sous la liste « Carrières » de `catalogue.json`.
- **Table à tirer** : la section d'Atlas qui la demande la cite par `Table : effectTables/<id>`, sans ses rangées.
- Vérifie par `npm run guide:construire`, puis lis ta fiche dans `dist/guide-des-regles/index.html`.
