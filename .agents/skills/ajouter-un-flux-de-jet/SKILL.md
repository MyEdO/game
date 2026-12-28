---
name: ajouter-un-flux-de-jet
description: Ajouter ou modifier un Test, son jet différé, ses influences ou sa clôture dans le noyau et ses hôtes.
---
<!-- GENERATED: agents:sync; source=.claude/skills/ajouter-un-flux-de-jet/SKILL.md -->

# Ajouter un flux de jet

Lis `docs/ajouter-un-flux-de-jet.md`. S'il manque, génère-le avec `npm run docs:flux-de-jet`.

- Réutilise la cascade, seul hôte de jet. Un Test à l'acteur déjà fixé est une étape `monoStep` (enjeu `stake`, `annulable`, entité du geste à `meta.source`, opposition figée à `meta.opposed`) ; un choix avant le Test, une étape `choiceStep` ; un Test à plusieurs porteurs, une bande par `openBand`. Le geste ouvre l'étape par `ouvrirLEtape`, qui tranche seule la surface ; sa conséquence est un applier keyé par genre, déclaré à `GENRES_D_ETAPE` et à `TABLES.appliers`. Une fenêtre de jet à part ne compile pas : un flux n'attend que dans la séquence ouverte ou sur son étape courante (`RollFlowSpec.attente`), et une modale ne déclare ni flux ni rangées (`ModalDef`). `.claude/rules/contrat-hote.md`, fiche `user-doctrine-un-hote-jamais-duplique`
- Un Test que le groupe doit tenter passe par un nœud `test` de Flow, joué par le Test de scène (§ 2 du doc). Les joueurs règlent qui y participe par son réglage `participants` (`src/noyau/reglagesDuJet.ts`), et la voie d'un Test « de X ou de Y » par son réglage `voie`, jamais par une étape de choix dédiée ; le plus fort jette, les autres soutiennent.
- Fais passer tout jet surfaçable par les verbes du noyau. `surfaceOf` décide selon la tenue du porteur et la cadence. Le jet, ses influences et sa conséquence immédiate appartiennent à la même situation.
- Une fenêtre à plusieurs participants (opposition, bande de cascade comme le Contre-sort) fige ses participants avant le premier jet ; personne n'y entre après un résultat visible. Chacun jette et influence le sien sans voir les autres, et les jets se révèlent à la clôture. Fiche `user-doctrine-declaration-avant-jets`
- Vérifie au `Source/` la résolution du Test et le coût en Action. Pour la 5e, le mouvement difficile qui exige un Test utilise l'Action, et un Test demandé par un acte de combat utilise généralement l'Action sous réserve d'une exception du livre. `CRB 034 l.17`, `CRB 034 l.39`
- Pour Godot, vérifie la projection typée et les gestes du pont. Pour les écrans, appliquer `.claude/rules/ecrans-godot.md`.
