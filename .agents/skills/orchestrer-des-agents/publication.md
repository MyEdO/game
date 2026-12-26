<!-- GENERATED: agents:sync; source=.claude/skills/orchestrer-des-agents/publication.md -->
# Publication

Annexe du skill `orchestrer-des-agents` (`.agents/skills/orchestrer-des-agents/SKILL.md`).

**7. Publication au fil de l’eau (#2626).** Le lot est l’unité de composition et de jugement ; chaque
tête committée à CI verte se publie aussitôt par `npm run ops:publier -- --detache`, lot fini ou non.
Commits intermédiaires `refs #N`, seul le solde clôt.
- **Avant le commit de fermeture**, écris et stage `.claude/soldes/<N>.md` avec une seule section
  `## Restes`. Mets `RAS` seul si tout est soldé. Sinon, indique chaque reste sous la forme
  `- <reste> -> <disposition>`. Les dispositions sont définies par `checkRestesSection` et
  `DISPOSITION_RE` dans la [porte du commit](../../../scripts/git-hooks/porte-du-commit.mjs).
  Pour ce minimum hors écran, remplace la date par celle du jour et les deux preuves par tes résultats.

  ```md
  # Solde — AAAA-MM-JJ

  VERIFIE: <vérification concrète et résultat, au moins 40 caractères>

  ## Réfutation

  verdict: CONFIRMÉ
  <contre-épreuve et résultat, au moins 40 caractères>

  ## Restes

  RAS
  ```

- **Un travail suspendu hors PR** se pousse sur `wip/<N>-<sujet>`, et son lot se rend au ticket (skill
  `se-coordonner-entre-comptes`).
- **Un lot = un chantier** (`npm run ops:chantier -- <N>`), même urgent pendant un train : jamais deux
  lots dans un worktree (fiche `user-doctrine-chantier-outille-sans-reinventer`). Une sonde non suivie sort de l'arbre avant `ops:publier`.
- **L'arbre principal ne sert qu'à l'intégration** : il ne s'avance que par `npm run ops:synchroniser`
  et aucun commit n'en part, mémoire comprise. Tout train se code, se vérifie et se commet dans son
  worktree, qui reçoit une copie de `.claude/settings.local.json` (jamais committée) et se pilote par
  le `cwd` de l'outil, jamais par un `cd` (`user-regime-une-session-par-chantier-2026-09-01`).
- **Fusionner main seulement en CONFLIT, ou pour amener un fichier qu'une porte exige** (le train fusionne
  seul sur conflit) : index STAGÉ → `git restore --staged` d'abord ; `git fetch`, `git merge --no-commit
  origin/main`, jamais un rebase (#2178) ; aucune reconstruction des dérivés sous `MERGE_HEAD` ; `git rm`
  d'une cible pure → `npm run gen` ; gardes du périmètre rejouées sur l'arbre fusionné. Fusion propre ou
  non substantielle : SANS trailers ; `CLIQUET:` pour le seul apport de la résolution ; 10 lignes ou plus
  sous `src/` → `JUGE:`/`REFUTATION:` au message, ou dans un commit
  DESCENDANT ou le solde `.claude/soldes/ref-<N>.md` ou `<N>.md` d'un ticket cité qui NOMME son sha
  (`npm run livraison:plage`).
- **Un conflit sur un import ou un export nommé** que le pilote de fusion `imports` (#4178) laisse se résout
  en prenant un côté, puis `npm run lint:noms-par-ligne -- <fichier>` sur le fichier (un nom par ligne au-delà
  de 160 caractères, `murs/noms-par-ligne`, #3821).
- **Jamais une veille, un train ou un outil `scripts/ops/` lancé depuis un worktree où un agent édite cet
  outil** : il exécute le WIP. Publier avant de dispatcher, ou suivre par `gh api repos/MyEdO/game/pulls/<N>` ; un « train mort »
  se recoupe par le pid réel et `git ls-remote` avant toute relance.
- **Sur l'arbre partagé, aucun `checkout`/`restore`/`reset`/`stash` n'est sûr**, et aucun hook ne
  l'arbitre (#1973), même sur un généré ou ma
  propre écriture : un stray se défait en supprimant ou recréant les fichiers puis en rejouant le
  générateur ; un WIP écrasé se récupère par `git stash apply <sha>`, jamais `pop` ; du travail à porter
  sur la branche d'une autre session, c'est elle qui le porte, à l'arrêt.

Le verdict d'une suite en fond se LIT puis se DÉCIDE, jamais `tail … && git push`. Une branche
`chantier/**` se pousse LIBREMENT ; après CHAQUE push, attendre son run EN FOND par `npm run ops:ci --
--attendre` (`Monitor`), `--echecs <run>` pour relire une course, jamais `gh run` ni `sleep` ; un rouge se
rejoue par `npm run gates -- --gates <noms>`. Un train `--detache` se suit par la commande `veille=`
qu'il imprime (`Monitor`, ré-armée par `--depuis <dernier #seq>`), jamais par un filtre de son log.
Migrations : le job `migrations` de `ci.yml` les joue sur la branche, aucun rejeu local.

**Portes à rejouer avant un juge et avant un push.** Un juge accepté ne rejoue ni la porte du commit ni
la CI : `cat <message> | npx tsx scripts/guards/comptes-plage.mts --index --base <base>` (code 0), puis
`GIT_EDITOR=: node scripts/git-hooks/commit-msg.mjs <copie du message aux trailers remplis>` (code 0,
aucun stock qui naît). Ces commandes vont dans le brief de tout codeur.
- `git commit --amend` juge la plage depuis HEAD : refaire par `git reset --soft HEAD~1`, puis commit.
- Le pre-push « références origin illisibles : preuve distante incomplète » est une lecture distante en
  panne : `git ls-remote origin`, puis relancer le push tel quel.
