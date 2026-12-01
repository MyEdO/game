---
paths:
  - "scripts/guards/**"
  - "scripts/hooks/**"
  - "scripts/git-hooks/**"
  - ".claude/settings.json"
  - ".codex/hooks.json"
  - "knip-exports-baseline.json"
---

# Gardes, hooks, stocks et cliquets

- Édite un fichier de `scripts/hooks/` ou `scripts/guards/lib/` sur une COPIE au scratchpad, passe `node --check`, puis recopie-le. Un module qui ne se charge plus fait refuser par la barrière tout outil de l'arbre, hors lectures (Read, `ctx_read`, `ctx_search`…). `franchir` (`scripts/hooks/barriere-outil.mjs`), hook `scripts/hooks/repartiteur.mjs` de `.claude/settings.json` #2606
- Un hook `PreToolUse` sur `Write`/`Edit` juge le DELTA, jamais le contenu entier : ni outil ni hook ne fait valider une création ou une modification de fichier. `user-doctrine-chantier-outille-sans-reinventer`
- `mcp__lean-ctx__ctx_shell` reste dans `permissions.allow` : un agent de fond ne répond à aucune demande d'autorisation. Une commande sous `permissions.ask` part par Bash seul (`scripts/hooks/confirmation-hors-bash-guard.mjs`, #2721). `user-doctrine-ctx-shell-pre-approuve`
- Arbre bloqué par une garde cassée : donne à l'utilisateur une commande `!` COURTE (le terminal coupe les longues lignes), ou demande-lui de supprimer les lignes dans l'éditeur. Ne fais jamais réparer par une autre session. #2606
- Un stock nominatif est une DETTE vers zéro, jamais un registre : retire l'entrée, ou porte la règle dans le socle pour qu'aucune entrée ne soit nécessaire. N'ouvre jamais de stock neuf (#1176) : une classe de défaut trouvée se corrige à ZÉRO dans le chantier, par la structure qui la rend inexprimable, jamais par une garde neuve ; trop gros, c'est un ticket, pas un registre. Une garde qui EXIGE un contournement est une rustine : remonte à la cause. Une classe soldée par la structure voit sa garde et son stock supprimés. `raisonAdmissible` (`scripts/guards/lib/stocksNominatifs.mjs`) `user-doctrine-structure-avant-garde`
- Élargir une garde, c'est migrer ce qu'elle révèle.
- Supprimer une garde ou une assertion peut laisser mort l'export qu'elle seule lisait : `npm run deps:unused` le nomme, et l'export part dans le même commit. `scripts/ops/knip-exports-ratchet.mjs` #3305
- Une classe de contournement ou de dérive se rend INEXPRIMABLE par la STRUCTURE : exports privatisés au module socle (seules les entrées du chemin canonique), primitive importable par son seul système (quarantaine vérifiée sur le graphe d'imports), types que seule la fabrique produit, frontières d'import lintées (règle de couche) ; diverger ne compile pas. Aucune garde neuve : là où la structure semble ne pas pouvoir porter l'invariant, cherche encore, sinon dis-le à l'utilisateur. Une garde tenue par une liste de fichiers fait déplacer ces fichiers dans un dossier commun jugé par glob ; un grep-baseline ou un scanner ne subsiste que pour ce que les types ne savent pas exprimer. `user-doctrine-structure-avant-garde` `user-doctrine-verrou-par-construction`
- Une migration vers un verrou se découpe par FAMILLE DE CONSOMMATEURS, jamais par couche : chaque fichier touché une fois, directement vers sa forme finale ; une famille murée ne se remigre jamais. `user-doctrine-verrou-par-construction`
- Les gardes FK et de forme de référence (`scripts/guards/lib/integriteStock.mjs`) résolvent contre l'index des ids : `.claude/rules/donnees.md`.
- Avant de juger l'utilité d'une garde, mesure ce qui l'a déclenchée ET ce que l'utilisateur en a fait, jamais un simple compte. Une garde qui n'a rien arrêté de réel se supprime, sans conversion en `deny`.
- Ne déduis jamais l'arbre visé du texte d'une commande : `~/.claude/projects/<slug>/memory` est une jonction vers `Game/.claude/memory`. #2125
