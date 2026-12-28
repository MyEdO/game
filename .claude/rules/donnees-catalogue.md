---
paths:
  - "src/data/**"
---

# Catalogue, variantes, livres fan et donnée VO

Se charge avec `.claude/rules/donnees.md`, pleine, dont elle prolonge les consignes.

- N fichiers pour N instances d'un même système se fusionnent dans la collection existante la plus peuplée, avec un discriminant `kind` (jamais un `type` de document), un lecteur unique par id et une seule surface d'édition ; patron : les documents de `miscast.json`, lus par `rangeesDe` (`src/data/schemas/rangees.ts`). Un train de socle prépare la fusion, il ne la remplace pas. `user-direction-fusion-json-par-type`
- Une entité définie dans plusieurs livres reste UNE entrée : N emplacements `(livre, folio)` et N variantes, chacune gatée par SA règle optionnelle, ou par le cœur de la partie quand le CRB republie l'entrée (#1816), jamais par son livre, et chacune avec son verbatim et sa réf. `user-doctrine-une-entite-n-livres-n-variantes`
- Un champ à spécialisations déclare un `specsSource` de l'union fermée `SpecsSource` (`src/data/schemas/grammaire/valeurs/sources.ts`), ou y ajoute un pool, jamais une liste d'ids recopiée. Traquer une logique par libellé balaie chaque champ frère (`type`, `subType`, `kind`) : un commentaire « i18n-safe » n'est pas une preuve. `user-doctrine-specs-par-specssource-jamais-en-dur`
- À l'authoring, l'auteur écrit des ids ; un résolveur valide en fail-fast et ne normalise jamais un libellé en id. `user-doctrine-ids-stables-labels-affichage`
- Dans `regles`, une entrée tirée d'une ligne ou d'une case de table adresse la TABLE entière, légende comprise (`fragmentsAdmis: ['blocs']`, `src/data/schemas/defs/regles/regles.ts`), et une puce, la liste entière (extension révisable de l'orchestrateur, pas l'arbitrage) ; les autres familles (mutations, ports, rangées de critiques) gardent leur case. `user-doctrine-regle-ligne-de-tableau-adresse-le-tableau-entier`
- Une donnée MÉCANIQUE (caractéristiques, Traits, Taille, armure) absente de la VF après balayage du bon livre VF, scénarios compris, se prend à la VO : nombres, ids FR du catalogue et nom FR seulement, et une `source` qui cite le livre VO réel ; aucune prose VO n'est recopiée ni traduite. `user-doctrine-vo-fournit-la-donnee-mecanique-absente-de-la-vf`

## Livres fan (rayon `Contenu fan` de `books.json`)

- `guide-frenchy` (HCVM) et `bestiaire-non-officiel` (BNO) sont sans `dir` ni `pdf` : aucune extraction, chaque entrée se cite `{ book, page }`.
- HCVM apporte des profils de créatures et des sorts propres ; ses règles maison (Armure doublée, Traits `guide-*`) n'entrent pas. Un sort propre entre avec la prose verbatim de sa table, `titreVO` et `livreVO` (titre et livre VO que le guide nomme, pour que sa VF officielle le remplace), ou reste hors catalogue quand aucun GameOp ne porte son effet. Face à un homonyme officiel, l'officiel garde l'id nu et l'entrée du guide prend le suffixe `-hcvm`. `user-arbitrage-bestiaire-frenchy`
- BNO apporte des créatures au bestiaire et ses Traits propres au catalogue, par leur texte verbatim ; un id repris d'un catalogue croisé prend le suffixe `-bno`. Ses modèles de carrière, profils de héros et rôles de bête n'entrent ni au noyau ni en donnée : l'Atelier des PNJ les applique à la création, en une fiche ordinaire. `user-arbitrage-bestiaire-non-officiel`
- `peuples-du-bestiaire` (PDB) apporte les espèces jouables dérivées des profils du bestiaire, chacune gatée par la règle `creation-peuples-du-bestiaire` qu'un jeu pose dans sa composition. `user-arbitrage-peuples-du-bestiaire`
- Un Trait, un argument, une maladie ou une règle propre à un livre fan reçoit sa mécanique quand la donnée seule l'exprime (champs de mécanique, GameOp, Condition, Trigger, entrée neuve d'un registre existant) ; sinon il reste au catalogue par son texte, sans effet, et rien ne se code pour lui sous `src/engine`, `src/noyau`, `src/hote` ni dans un schéma. `user-arbitrage-contenu-fan-sans-code-neuf`
