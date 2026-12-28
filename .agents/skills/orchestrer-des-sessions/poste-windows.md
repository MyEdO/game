<!-- GENERATED: agents:sync; source=.claude/skills/orchestrer-des-sessions/poste-windows.md -->
# Poste Windows

Annexe du skill `orchestrer-des-sessions`, renvoyée par `.claude/rules/outils.md` : sans objet en cloud.

- **Git Bash** : `\\` arrive en `\`, même entre apostrophes ou en heredoc cité : écris le texte par Write au scratchpad et lance-le par son chemin, ou passe par PowerShell (#2603). MSYS réécrit `<rév>:<chemin>` : `MSYS_NO_PATHCONV=1`, ou `git ls-tree <rév> -- <f>`.
- **PowerShell** : aucune cmdlet d'écriture (`Set-Content`, `Out-File`, `Add-Content`) sur un fichier du dépôt (CRLF, `.gitattributes`). Suite rouge sans diff : `git ls-files --eol`.
- `Measure-Object -Line` ignore les lignes vides.
- **Veille** : durée aberrante, agents figés : lis Kernel-Power 506/507 du jour (`Get-WinEvent`, System), relance la commande coupée (`npm run ops:publier -- --reprendre`), préviens les sessions ; toute durée chiffrée la déduit.
- **Session bloquée sur un modal** : son `claude.exe` (sans `--bg-pty-host`), `AttachConsole` + `ReadConsoleOutputCharacterW` sur `CONOUT$`, touche par `WriteConsoleInput` sur `CONIN$` (outil PowerShell). Montre le modal à l'utilisateur ; `taskkill` en dernier recours.
