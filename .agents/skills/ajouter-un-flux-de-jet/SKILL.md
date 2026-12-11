---
name: ajouter-un-flux-de-jet
description: Ajouter ou modifier un Test, son jet différé, ses influences ou sa clôture dans le noyau et ses hôtes.
---
<!-- GENERATED: agents:sync; source=.claude/skills/ajouter-un-flux-de-jet/SKILL.md -->

# Ajouter un flux de jet

Lis `docs/ajouter-un-flux-de-jet.md`. S'il manque, génère-le avec `npm run docs:flux-de-jet`.

- Réutilise le flux qui porte déjà la situation. Un Test à l'acteur déjà fixé, ou une conséquence différée, prend une étape ou une rangée de la cascade. Déclare un flux dédié seulement si le jet a son propre état d'attente et son cycle de résolution. Sélectionne alors les verbes existants dans `FLOW_VERBS`.
- Un Test que le groupe doit tenter passe par un nœud `test` de Flow, joué par le Test de scène (§ 2 du doc). Les joueurs règlent qui y participe par son réglage `participants` (`src/noyau/reglagesDuJet.ts`), et la voie d'un Test « de X ou de Y » par son réglage `voie`, jamais par une étape de choix dédiée ; le plus fort jette, les autres soutiennent.
- Fais passer tout jet surfaçable par les verbes du noyau. `surfaceOf` décide selon la tenue du porteur et la cadence. Le jet, ses influences et sa conséquence immédiate appartiennent à la même situation.
- Une fenêtre à plusieurs participants (opposition, bande de cascade comme le Contre-sort) fige ses participants avant le premier jet ; personne n'y entre après un résultat visible. Chacun jette et influence le sien sans voir les autres, et les jets se révèlent à la clôture. Fiche `user-doctrine-declaration-avant-jets`
- Vérifie au `Source/` la résolution du Test et le coût en Action. Pour la 5e, le mouvement difficile qui exige un Test utilise l'Action, et un Test demandé par un acte de combat utilise généralement l'Action sous réserve d'une exception du livre. `CRB 034 l.17`, `CRB 034 l.39`
- Pour Godot, vérifie la projection typée et les gestes du pont. Pour les écrans, appliquer `.claude/rules/ecrans-godot.md`.
