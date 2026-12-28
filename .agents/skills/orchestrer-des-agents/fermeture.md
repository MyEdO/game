<!-- GENERATED: agents:sync; source=.claude/skills/orchestrer-des-agents/fermeture.md -->
# Fermeture

Annexe du skill `orchestrer-des-agents` (`.agents/skills/orchestrer-des-agents/SKILL.md`).

**8. Fermeture.** Une vague qui tranche une règle de jeu, un socle ou une structure se termine par une **passe de
réfutation NON demandée** AVANT toute annonce ; toute autre vague, par ma relecture des mêmes points contre la preuve
exécutée (#3223). L'annonce porte les VERDICTS (TIENT / FRAGILE / RÉFUTÉ), jamais un score.
Périmètre : fermetures, splits, claims d'agents, écarts non ticketés, ABSTENTIONS (« bloqué » → « prouve
que le blocage n'existe pas », étage `verif-mecanique`) et MES PROPRES COMMITS. Ces règles se DURCISSENT sous pression de temps, elles ne s'y suspendent pas.
- **Le juge de fermeture est NEUF quand le ticket tranche une règle de jeu, un socle ou une structure** :
  brief = DoD, diff, tests, et le `verdict:` du solde est SA sortie. Sinon, le `verdict:` est ma relecture
  du DoD contre la preuve exécutée (#3223).
  Un DoD ou un solde QUANTIFIÉ (« tout », « jamais », « chaque ») porte l'ÉNUMÉRATION de sa classe :
  commande et sortie, jamais une liste de mémoire (#1561).
- **Clôture d'une phase qui pose un socle ou une structure : juge « ARCHITECTURE À REBOURS »** — partant de zéro,
  cette couture existerait-elle ?
- **C'est le TRAVAIL qui se ferme.** Une clause de DoD portée par un ticket ouvert n'est pas soldée
  (« FERMABLE SOUS DÉCISION » = « NON FERMABLE » ; #925) ; l'objectif suivant ne raccourcit jamais le DoD. Un
  reste que le chantier peut solder lui-même (« limite », « à vérifier », « suite » de son objectif) se solde
  avant l'annonce : le lot GROSSIT ou le ticket RESTE OUVERT, aucun ticket de reste ne naît. Ne reste
  ouvert que ce qui attend l'utilisateur (irréversible, choix d'objectif, son poste) ou un autre fil que
  le ticket nomme (`Tenu par`), rattaché à une VAGUE NOMMÉE, et l'annonce le dit en tête avec ce qui
  bloque ; « LIVRÉ » exige des restes soldés ou GELÉS par arbitrage utilisateur daté. Le poison hors
  périmètre relevé en route garde sa voie (credo) : ce n'est pas un reste
  (`user-doctrine-fini-sans-reste`).
- **Un fil ne se dit terminé qu'après avoir relu sur GitHub chaque ticket de son lot et chaque ticket
  qu'il a ouvert en route.** Chacun est fermé par son solde (PR fusionnée, `fermetures.yml` passé : une PR
  encore en file ne ferme rien), ou ouvert avec, en dernier commentaire, la raison écrite qui le garde : ce
  qu'il attend, et de qui. Un seul ticket ouvert sans raison écrite et le fil n'est pas terminé
  (`user-doctrine-fini-sans-reste`).
- **Le stock se pilote au solde.** Une vague ferme au moins autant qu'elle ouvre, et un commit fait
  naître au plus un ticket. Une petite dette relevée en route se corrige dans le lot ; hors sujet, elle
  devient une ligne d'inventaire ou une sous-issue d'un sujet global existant, jamais un ticket isolé.
  Un sujet global refait son inventaire contre le code à son démarrage. Des lots de solde s'intercalent
  pour fermer plusieurs petits tickets d'un coup, chacun cité `corrige #N`, et chaque point d'étape
  montre le solde ouverts/fermés du chantier. #2561 porte le bilan du ménage et le label de réouverture
  (`user-doctrine-fermer-plus-qu-ouvrir`, `user-regime-une-session-par-chantier-2026-09-01`).
- **Un ticket qui porte un arbitrage utilisateur** ne reçoit aucune action GitHub sans son accord ; un
  ticket ne se ferme pas sans sa preuve, preuve d'écran comprise quand il change un écran
  (`user-mandat-chef-de-produit`).
- Un ticket que J'ÉCRIS sur un socle porte son `## Invariant` ; une question qu'il pose se confronte
  D'ABORD aux invariants (tickets-programmes, doctrines) : si une doctrine répond, le ticket ÉNONCE.
