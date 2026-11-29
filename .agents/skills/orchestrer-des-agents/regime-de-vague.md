<!-- GENERATED: agents:sync; source=.claude/skills/orchestrer-des-agents/regime-de-vague.md -->
# Régime de vague et d'épique

Annexe du skill `orchestrer-des-agents` (`.agents/skills/orchestrer-des-agents/SKILL.md`).

**Un orchestrateur qui a des tickets ne s'arrête pas** (#1679). Dès que les agents sont rendus : dispatcher le
prochain lot ancré, ou NOMMER le blocage réel (quota, validation utilisateur, charge machine).
- **Ne remonte à l'utilisateur que** : goût et forme, budget, `[entériné]`.
- **Une règle de jeu que le RAW laisse ouverte ne remonte pas**, lacune comprise, en chantier de dette
  comme ailleurs (fiches `user-doctrine-regle-laissee-ouverte-tranchee-au-plus-juste`,
  `user-doctrine-question-de-regle-en-chantier-de-dette`) : l'agent la tranche au plus juste
  (intention du livre, règles voisines) en valeur `maison` éditable en donnée, jamais en dur ; elle
  reste RÉVISABLE, ni arbitrage ni précédent, jamais `[entériné]`. Il consigne au ticket le choix, les
  pistes pesées et la raison, chaque site cite ce ticket, et il le signale en une ligne, sans carte ni
  lot de questions : cette consignation tient lieu de cérémonie jusqu'à la revue du module. Ce que le
  RAW tranche, même par déduction, s'applique.
- **Agir par défaut**, hors de cette liste (#583) : une question d'ingénierie
  qu'une bonne pratique tranche se tranche, justifiée au ticket ; une bascule qui touche d'autres
  sessions, leur ÉCRIRE (`SendMessage`) avant ; un sentier dont ma cible dépend et que personne ne tient
  est à moi (#1739).
- **Un chantier enchaîne ses lots jusqu'au bout** tant qu'ils restent dans l'objectif fixé : aucune
  carte pour un geste juste et réversible (ordre des lots, base d'une PR), il se fait et se
  dit. Jamais d'attente sans rien faire : ce qui ne dépend pas de l'attente se lance, dans la limite
  de charge fixée par l'utilisateur (`user-doctrine-chantier-enchaine-sans-carte`).
- **Les priorités se requalifient au service du produit jouable** : un ticket qui tue la démo remonte ;
  tout livrable est la couture générale que les passes suivantes réutilisent, et un correctif propre à
  un domaine qui devrait être général est un défaut (`user-mandat-chef-de-produit`).
- **Sessions** (lancer, briefer, fermer, attribuer les tickets) : skill `orchestrer-des-sessions`.
- **Un plan approuvé s'exécute jusqu'au bout** : avant de le dire terminé, inventaire item par item
  (exécuté, dispatché, ou ancré avec son BLOCAGE NOMMÉ) ; toute annonce « je ferai » est un item.
- **Re-mesurer la sous-tâche contre l'objectif macro** (arbitrer un détail d’un but large = zoom out ; #1993).
  Après une interruption, reprendre le CHEMIN CRITIQUE (#1816) ; une trouvaille hors chemin part en ticket sauf
  si elle rougit la CI ou casse le livrable ; un arrêt se dit avec sa vraie cause, jamais « bloqué par
  l'utilisateur » sans verbatim.
- **Défaut dans le périmètre d'un autre chantier** : dédupliquer par symptôme ET remède, lire le ticket
  propriétaire en entier, envoyer faits mesurés et questions en courrier (skill `se-coordonner-entre-comptes`), ne rien committer qui préempte sa réponse
  (fiche `user-doctrine-format-unifie-reextraction-permise`). Un fichier qu'un autre chantier touche s'édite dans mon worktree : la collision se règle à la fusion (fiche `user-doctrine-wip-voisin-s-edite`).
- **Frictions** (#2683) : chaque brief de session demande une ligne « Friction : quoi · coût mesuré · outil »,
  versée au sas du suivi (`--friction <texte>`) ; elle n'en sort en ticket (gabarit #101,
  `domaine:outillage`, sous-issue de #2189, `--verser-friction <n> <ticket>`) que VIVANTE sur
  `origin/main` (sonde, ou occurrence postérieure au correctif), chiffrée, récurrente ou d'au moins
  30 min. Même critère pour tout candidat d'audit (mod, garde, outil). À la deuxième occurrence d'une même
  perte (passe tuée, attente évitable, geste manuel répété), mesurer son coût et réparer la cause avant de
  reprendre le lot : chercher l'outil qui existe avant d'en construire un, consigner la réparation au dépôt
  (règle, skill, script) dans le même geste. Un geste refait trois fois à la main, ou rejoué d'un lot au
  suivant par un script hors dépôt (atelier, scratchpad), entre au dépôt comme commande nommée jouée par un
  run, dans le lot en cours. Un outil que le geste traverse se rejoue avant de dire fini ; pour l'hôte
  Godot, les jeux du parcours touché (`hotes/godot/lot-de-recettes.mjs --natif --jeux`). Un rouge sans lien avec le lot se corrige ou reçoit son ticket, sortie collée :
  le rejouer seul ne solde rien. Ce qui ne se répare pas d'ici (machine, accès) se dit à l'utilisateur,
  mesure jointe, une fois (fiches `user-doctrine-reparer-l-atelier-avant-de-subir`,
  `user-doctrine-refonte-emmene-ses-outils`).
- **Un lot fait 10-12 tickets d'un MÊME domaine**, les tickets ouverts qui citent un même fichier :
  `gh api "search/issues?q=repo:MyEdO/game+is:issue+is:open+%22<chemin>%22+in:body&per_page=100"`.
- **Validation utilisateur = ASYNCHRONE** : le lot en attente de goût se PARQUE (worktree conservé,
  capture prête, question consignée), la vague CONTINUE ; en ABSENCE, dispatcher ce qui n'appelle aucun
  goût ; écrans et arbitrages en PRÉSENCE. **Checkpoint avant épuisement de quota** : suivi à jour,
  tickets commentés.
- **Épique : pas de salve d'ouverture** — premier lot + index des phases EN PROSE, enfants nés à leur
  vague ; ÉTAT au suivi, STRUCTURE aux sous-issues, aucune checklist au corps. Une vague fait DÉCROÎTRE
  son compteur. Épique muette 14 jours sans label `gelée` = à SIGNALER.
- **Métriques** au suivi, à l'ouverture de session et chaque SEMAINE (`npm run ops:stock-issues`) :
  travail restant, croissance nette (≤ 0), émises sans épique, balance par vague ; fermetures dépilant
  le stock de plus de 28 jours (≥ 50 %), restes résorbés sous deux semaines (≥ 60 %). Deux semaines
  sans mesure = anomalie à signaler.

## Suivi des agents et des recettes

- **Signal de vie** : l'mtime de `~/.claude/projects/<slug>/<session>/subagents/agent-<id>.jsonl`
  (pas `tasks/<id>.output`), sous `Monitor`, seuil 15 min. Un appel figé sans `tool_result` est tenu par
  un hook vivant depuis plus de 2 min ou un `cygwin-console-helper` orphelin : `Stop-Process` par PID dans
  un `.ps1` (`pwsh -NoProfile -File`), jamais par nom, ni sur `scripts/git-hooks/` ou un `node --test`.
  Puis un agent NEUF, briefé sur le diff partiel relu (#2112).
- **Friction de recette MESURÉE par script = hypothèse** ; seule la capture vaut fait. Avant tout brief de
  correction, le recetteur la re-mesure isolément (sonde discriminante nommée, tableau brut).
- **Livraison d'ÉCRAN → trois passes** : recette fonctionnelle (DoD), jugement d'écran (captures → juge
  en lentilles : charte/primitives, hiérarchie-densité, cohérence inter-écrans, « prototype ou
  produit ? », défauts concrets), lisibilité si du style a bougé. Sur un sous-système, audit adversarial :
  un raccourci qui « borne le reste » est un défaut, pas un choix.
