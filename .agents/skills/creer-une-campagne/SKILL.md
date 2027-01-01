---
name: creer-une-campagne
description: À utiliser quand on crée ou modifie une CAMPAGNE (scènes reliées par une `WorldMap`, narratif jouable hors scénarios de test) ou qu'on cherche le chemin d'authoring de scène : paquet MANUSCRIT, jamais généré par script.
---
<!-- GENERATED: agents:sync; source=.claude/skills/creer-une-campagne/SKILL.md -->

# Créer une campagne

Un paquet de campagne est **MANUSCRIT** : posé à l'éditeur, ou édité comme document JSON, jamais produit
par un script (fiche `user-doctrine-campagne-jamais-generee-par-script`). Modèle : `projets/jeu-de-role/campagnes/diligence/`.

Un scénario contient ses systèmes : un système (siège, navire…) s'applique parce que son contenu est posé, jamais
par l'interrupteur d'une règle optionnelle ; `src/data/reglesOptionnelles.json` ne garde que les vraies variantes
des livres. Ce que touche un créateur de contenu circule dans le paquet exporté et importé et reste une donnée,
jamais du code. Une partie se joue seule ou en groupe : le contrôle de l'environnement et des ennemis se
répartit par siège, et les dés fixés sont une option (fiche `user-vision-produit-trois-etages-2026-09-06`).

Une campagne s'ouvre par le personnage, puis par l'origine qu'il peut prendre (`narratif.origines`). Rien ne s'y propose
dans une liste d'Activités : un travail, un métier, une Ambition passent par quelqu'un, quelque part, et par une
conversation. L'Ambition à long terme commence vague, se précise, et a la taille d'une fin de campagne ; une compagnie est
faite de gens qui marchent, ceux d'un lieu sont ses effectifs (fiche `user-doctrine-origines-et-ambitions`,
`docs/campagne-authoring.md` § 10ter).

## Le chemin canonique en 6 étapes

1. **Le paquet `projets/jeu-de-role/campagnes/<campagne>/<campagne>-projet.json`**, commité, MANUSCRIT, édité à l'éditeur
   ou comme document JSON. « Ouvrir » une campagne du jeu en fait une COPIE de travail libellée « Copie de
   <label> » ; l'aller-retour vers le paquet est « Fichier → Exporter forme dépôt (dev) » : le fichier
   `BuiltinCampaign.fichier`, au format du dépôt, libellé d'origine tant que le projet n'est pas renommé,
   ordre des scènes et scène d'entrée conservés.
   « Fichier → Exporter JSON » télécharge l'export portable `<id du projet>-projet.json`, libellé de la
   copie de travail. Les deux passent la porte UNIQUE du document (`parseProject`). Un paquet sans `generate.mjs` voisin est
   manuscrit (`estManuscrit`, `scripts/guards/lib/projetsLivres.mjs`) : le volet couverture de
   `projets/jeu-de-role/suites/generateurs-byte-stables.test.ts` exige que tout
   `*-projet.json` soit produit par son générateur OU manuscrit.
2. **Scènes et cartes à l'éditeur** ; reproduire un plan de livre : skill `creer-une-map`.
3. **Écrire des IDS stables** — `ref` de créature, `skill`, `spell`, `species`, `inventaire` (trappingId),
   `appearance.tenue`, trait `arg`. Aucun libellé : `validateScene` refuse une réf de créature ou de décor
   inexistante, `projets/jeu-de-role/suites/bundled-projects.test.ts` une apparence, un nom ou un catalogue naval non résolu. `appearance.species`
   absent = Humain par défaut.
4. **Identité et carte du monde** : l'identité (`id`, `label`, `versionContenu`) est PLATE à la racine.
   `worldMap.places[].scene` doit pointer un id du tableau `scenes` ; deux routes entre les mêmes lieux
   sont permises (seul `id` est une clé) et le moteur ne force PAS le sens : nommer `-aller`/`-retour`.
5. **Validé par ce qui le lit, AUCUN test nominatif sur le paquet livré.** `parseProject`
   (`src/noyau/documentDeProjet.ts`) refuse un document mal formé. `projets/jeu-de-role/suites/bundled-projects.test.ts` prend tout paquet livré (`listerProjetsLivres()`)
   au GLOB : `parseProject` sans lever, identité valide, apparence et nom résolus, aucune `error` de
   `validateScene` (`src/noyau/validateScene.ts`), prose sourcée confrontée au `Source/` à l'octet, refus
   du jargon technique dans un texte joueur. Un changement de forme réécrit les paquets commités dans le MÊME
   commit (#2404) : par leur générateur, ou par un script one-shot non commité pour un paquet manuscrit. Une MÉCANIQUE à prouver se prouve sur une scène de FIXTURE (skill `creer-un-scenario-de-test`),
   jamais sur la carte livrée.
6. **Recette** — charger le projet et dérouler son parcours complet dans le jeu.

## `projets/jeu-de-role/campagnes/lib.mjs` et les générateurs

- `lib.mjs` porte les helpers des générateurs existants et les validateurs id-only (`creatureId`,
  `skillId`, `spellId`, `speciesId`, `tenueId`, `inventaire` ; banc `projets/jeu-de-role/campagnes/arene/lib-validators.test.ts`).
  `creatureId` accepte créature ∪ véhicule ; `poste(trappingId, side)` émet la référence de
  poste et lève si `trappingId` n'est pas une pièce POSABLE (sous-type `armes-de-siege`).
  Consommateurs : `projets/jeu-de-role/campagnes/arene/`, `projets/jeu-de-role/campagnes/barge-du-sel/generate.mjs`, `projets/jeu-de-role/campagnes/loup-et-saumure/generate.mjs`
  et ce banc. Il ne sert à un contenu neuf que pour du contenu CALCULÉ non authorable à la main, jamais
  pour un projet de campagne ; « enrichir un JSON manuscrit par script » est interdit.
- Les générateurs de `barge-du-sel`, `loup-et-saumure` et `arene` sont une dette : leur paquet, octet de leur
  `build()`, n'accepte aucune édition à l'éditeur ; leur migration vers le manuscrit relève de l'épique #665.
  Aucun n'est un modèle.

## Narratif — frontière référence ⟂ narratif

Le bloc `narratif` (`src/data/schemas/defs-scenes/narratif.ts`) vit au NIVEAU PROJET, frère de `scenes`/`worldMap`
(champs, bridge `presetId`, éditeur : **`docs/campagne-authoring.md` §10ter**). Le contenu de RÉFÉRENCE
(créature, possession, compétence, sort…) vit dans `src/data` (`docs/donnees.md`) ; le contenu NARRATIF
(affaires, indices, méchants, objets d'intrigue) est EMBARQUÉ dans `narratif` et RÉFÉRENCE la règle
globale PAR ID (`PresetPnj.base`), jamais versé dans `src/data` ni au Compendium (fiche
`user-doctrine-campagne-json-portable-frontiere-reference-narratif`). `emptyNarratif()` est
valide ; un bloc mal formé fait échouer `parseProject`.

## Pièges

- **Coques de navire** : une coque se pose en `entities`, `vehicule: { id }` = un véhicule de `vehicles.json`,
  et s'enrôle par `encounters[].members` ; le schéma de scène refuse un corps hors de son catalogue (`creature`,
  `vehicule`, `engin` : un engin de siège, sous-type `armes-de-siege`) et deux corps sur un personnage. Une coque
  RICHE porte `equipage`, `upgrades` et `postes`. Un poste est une RÉFÉRENCE JSON
  `{ engin, side?, servants?, munitions?, selectedAmmo? }` (`AuthoredShipPoste`, `src/engine/types.ts`),
  hydratée au spawn par `hydratePoste` (`src/engine/items/postes.ts`), qui lève sur un engin inconnu.
  `equipage` et `servants` sont des acteurs de scène (`ActeurDeScene`) : un héros s'y désigne par son rang dans le groupe.
  Le schéma refuse un personnage que la scène ne pose pas ; `projets/jeu-de-role/suites/bundled-projects.test.ts` contrôle
  les améliorations (catalogue naval) et le coffre (`munitions` en munitions de quantité non nulle, `selectedAmmo` dans le
  coffre) ; rien ne contrôle qu'un `engin` de poste désigne une pièce POSABLE (sous-type `armes-de-siege`, Compendium →
  Objets, armes de siège) : le vérifier à l'écriture.
- **Navire de campagne = Effect `setVessel`** (`vehicleId`, PV, moral) : une coque spawnée dont
  `creatureId === vessel.vehicleId` est réconciliée aux PV du navire à l'ouverture du combat et réécrit
  ses dégâts dans `vessel.wounds` à la fin. Sans `setVessel`, chaque combat spawn une coque fraîche.
- **`saboteurDR`/sabotage s'authore SUR l'entité-coque**, effet de COMBAT seulement (`voyageEnMer/` et
  le Test d'équipage ne lisent aucun `GameOp`) ; un `ambush` de route MER ne se déclenche que sur
  poursuite RNG perdue.
- **JAMAIS de note technique dans un texte joueur** : `node.desc` et dialogues sont rendus VERBATIM — ni
  identifiant de code, ni tag d'auteur, ni citation RAW (garde de jargon de `bundled-projects.test.ts`).

Renvois : `docs/campagne-effects.md` (Effects de scène, `npm run docs:effects`) · `docs/map-authoring.md`
· `docs/test-scenarios.md` · gardes `projets/jeu-de-role/campagnes/arene/lib-validators.test.ts` (id-only) et
`projets/jeu-de-role/suites/arene-flow.hors-store.test.ts` (Trigger→Effect→transition). Campagne publiée à adapter : skill
`adapter-une-campagne`.
