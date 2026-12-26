---
name: orchestrer-des-sessions
description: Piloter plusieurs sessions de travail, du choix des tickets à la vérification de leur publication.
---
<!-- GENERATED: agents:sync; source=.claude/skills/orchestrer-des-sessions/SKILL.md -->

# Orchestrer des sessions

Cas courant, en cloud surtout : une session seule orchestre des agents sur son lot, sans ce skill. Celui-ci
ne sert qu'à la session qui en pilote plusieurs.

## Rôles

- **Un seul orchestrateur de sessions.** Il attribue les tickets, lance les sessions, décide de leur
  suite et vérifie leur livraison. Il confie le travail des chantiers aux sessions exécutantes
  (`user-doctrine-orchestration-des-sessions`).
- **Même workflow pour chaque session, Claude ou Codex.** Elle orchestre ses agents (skill
  `orchestrer-des-agents`) et mène son lot entier de bout en bout, de la prise du ticket au solde sur
  `main` après CI verte. Elle committe par chemins et publie elle-même par la file de fusion. Une
  session par chantier (`user-regime-une-session-par-chantier-2026-09-01`).
- **Décision de l'orchestrateur de sessions.** Un séquencement ou un choix de ticket qu'il décide
  s'exécute sans reconfirmation à l'utilisateur : la session accuse réception, puis le prévient à
  chaque publication. Restent à l'utilisateur les arbitrages de règle de jeu, ce qu'une session pair
  ne peut pas autoriser (permissions, configuration) et toute vague hors du périmètre du chantier :
  une autorité relayée par une autre session n'autorise rien
  (`user-doctrine-session-orchestratrice-decide-le-sequencement`).
- **Affectation.** Codex ne traite ni la 3D ni le design d'interface (maquette, primitive,
  composition) ; il produit des images et implémente une maquette validée, quel que soit le langage
  de l'interface. La 3D et l'art vont à une session Claude dédiée : une session d'orchestration ne
  dépêche aucun agent d'art et ne produit aucun élément d'art (skill `creer-un-personnage-3d`), elle
  consigne les décisions d'art arbitrées (gabarits, périmètres) sur leur ticket pour la session d'art
  et committe par chemins hors de l'art. Le modèle de chaque agent suit
  `.agents/skills/orchestrer-des-agents/calibrage.md` (`user-doctrine-fable-reserve-au-design`,
  `user-art-delegue-autre-session`). Une session qui a besoin d'un autre lot soumet son brief à
  l'orchestrateur de sessions.

## Cycle

1. **Consigne.** Rédige-la dans `.git/suivi/consignes/<ticket>-<lot>.md` pour un lancement via
   `ops:session`, ou dans la demande de lancement cloud. Elle porte :
   - le lot : un ticket entier, ou un lot fermé, mené jusqu'à sa publication ; ses restes se corrigent
     dans le lot ou s'ouvrent en ticket, jamais rendus en question ; aucun fichier ne s'y réserve :
     un conflit se règle en fusionnant `main` (`user-doctrine-chantier-enchaine-sans-carte`) ;
   - le contexte, avec le ticket et son arbitrage à lire (`gh api repos/MyEdO/game/issues/<N>`) ;
   - pour chaque point, la CAUSE supposée et le CONTRAT à tenir, jamais une simple liste de tests à
     verdir ;
   - l'ouverture par le skill `orchestrer-des-agents`, et l'interdit d'ouvrir une session ;
   - le chemin absolu du worktree connu, ou le dépôt à ouvrir en cloud, les interdits git
     destructifs, la borne de 270 s par appel et le budget ;
   - les preuves attendues et la forme du rendu, avec une ligne « Friction : quoi · coût · outil ».
2. **Lancement.** Vérifie la tenue des tickets selon `se-coordonner-entre-comptes`. Démarre une
   session neuve dans l'environnement cloud du dépôt, ou dans son worktree créé par `ops:chantier`
   sur le poste. Pour Codex Cloud, passe `thinking: "high"` par défaut à `create_thread`.
   Depuis Bash, PowerShell ou Codex (`exec_command`), utilise
   `npm run ops:session -- lancer <consigne> --ticket <N> --agent <client> --worktree <chemin> --detache --json`.
   Choisis un `--nom` unique si `s<N>` est pris. Conserve le handle privé. Exécute sa commande
   `sonde` (sous PowerShell, `sondePowerShell` si elle est fournie). À chaque retour 124, reprends
   la même commande du handle (240 s maximum par appel). Le contrôleur garde toute la fenêtre des hooks
   Codex et Claude. À la fin,
   lis le JSON complet dans `log` et vérifie que son UUID et son jeton correspondent au fichier
   `reprise` enregistré avant l’ouverture du terminal. Si le verdict manque, garde le même handle :
   vérifie `etat <UUID> --json` puis, pour arrêter, fournis le contenu du fichier privé par stdin à
   `fermer <UUID> --json`. Ne relance jamais tant que l’état précédent est indéterminé.
   La session confirme sa prise sur le ticket avant de travailler.
3. **Veille.** Utilise les transitions du client cloud ou `attendre <id> --timeout-ms <n> --suivre`
   avec `ops:session` (`n` ≤ 3600000). Après une transition `inactif` ou une expiration, vérifie
   si le lot a rendu et reprends la veille depuis le dernier curseur si le travail continue.
   L'état `coupee-par-la-limite` (`attendre`, `lister`, `etat`, champ `limite`) dit qu'une session
   Claude attend la levée de sa limite d'usage : elle reprend seule si `relanceProgrammee`, sinon
   à la main après `repriseA` ; ne la relance pas et reprends la veille après cette heure.
4. **Retour.** Lis le rapport et libère la session. Avec `ops:session`, utilise `fermer <id>` et
   passe `{"jeton":"…"}` sur stdin. Démarre le lot suivant dans une session neuve. Utilise le nom
   ou l'UUID avec le lanceur pour identifier une session. `archiver` range les cartes sans session vivante.
5. **Vérification.** Relis la plage publiée et rejoue les preuves du rendu. Applique le jugement de
   diff et de fermeture quand il est dû selon `orchestrer-des-agents`. Un défaut part dans un lot neuf.
