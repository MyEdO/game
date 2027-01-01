---
paths:
  - "scripts/ops/**"
  - "scripts/gates/**"
  - ".github/workflows/**"
  - ".github/actions/**"
  - "scripts/agents/**"
  - "scripts/hooks/**"
  - "scripts/guards/**"
---

# Outillage ops, train, CI

- Avant d'écrire à la main un artefact du régime (worktree, suivi, solde, message de commit, brief, train), cherche l'outil `scripts/ops/*` qui le pose ; absent ou en défaut, il reçoit un ticket `domaine:outillage` traité dans le geste. Un outil se joue depuis tout worktree, sans exiger de savoir ce que le dépôt déclare. L'arbre principal n'est jamais un point d'entrée : aucune commande git à la main (`worktree add`, `pull`, `branch -d`) ; si c'est le seul moyen, l'outil est en défaut. `user-doctrine-chantier-outille-sans-reinventer`
- Un outil neuf entre dans un run dans le geste qui le crée : une gate de `ci.yml`, ou `canari.yml` s'il est trop lourd. Un outil qu'aucun run ne joue périme sans bruit. #4007
- Un outil ou une garde qui juge l'entrée d'un outil TIERS (paramètres lean-ctx, histoire git) se code d'emblée en forme FERMÉE : liste blanche minimale lue aux sources du tiers, tout le reste refusé. Si le contrat dépend d'une version, épingle la version auditée dans une constante confrontée par un test `--version`. Si l'adaptateur accepte des versions courantes, valide chaque champ lu du protocole et installe les mises à jour côte à côte en tâche détachée. Deux réfutations de la même classe de trou : remonte au design fermé au lieu de boucher le trou suivant. #2180 #2222 `familleLeanCtx` et `LEAN_CTX_VERSION` (`scripts/guards/lib/contratGarde.mjs`, `scripts/hooks/canal-outil-guard.test.mjs`)
- **Conteneur cloud** : un chantier s'ouvre par `npm run ops:chantier -- <N>`, comme sur poste. Le proxy refuse `gh api --paginate` : paginer par `&page=N`.
- Corriger une branche poussée pendant que le worktree sert à une autre, sans checkout : index temporaire (`GIT_INDEX_FILE`), `read-tree` de la branche, `hash-object -w` et `update-index --cacheinfo` par fichier, `write-tree`, `commit-tree -p <tête>`, `update-ref`. La plomberie ne lance aucun hook : passe le message par `node scripts/git-hooks/commit-msg.mjs <copie>` avant `commit-tree`. #3305. Pour un commit sur HEAD de l'arbre, `npm run porte:essai -- --message <copie>` rend d'avance les refus du pre-commit, du commit-msg, du pre-push, de l'état local du préflight de `ops:publier` (rebase entamé, vitest absent, HEAD détachée, branche hors `push.branches`) et du verdict de publication ; les refus du préflight qui lisent origin, et le ticket que son commit de miroirs exige, restent au train (#5573, essai à blanc des portes).
