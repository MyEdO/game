---
paths:
  - "src/noyau/**"
  - "src/hote/**"
---

# Contrat du noyau avec ses hôtes

- Le noyau envoie des données, jamais leur affichage. Un flux émet `{ kind, ids d'acteur, de compétence et de difficulté, conséquences typées }`, jamais une chaîne composée ; un élément de `src/hote/elements.ts` sépare les valeurs typées des libellés traduits, que l'hôte dispose, et une valeur composée (« tour 1 sur 26 », « ≤ 48 », « DR +3 ») se décompose en champs. Un seul renderer par surface compose le texte depuis un catalogue de gabarits paramétrables ; la ligne de dénouement énonce la conséquence, pas l'outcome que la rangée de jet affiche déjà. Patron : `CombatEventKind` et ses `actorId`/`targetId` (`src/noyau/combatLog.ts`), dont l'entrée à texte composé (`EntreeDuJournal`, `src/engine/journal.ts`) se résorbe. Fiches `user-doctrine-flux-emet-structure-renderer-par-surface`, `user-doctrine-le-jeu-envoie-des-donnees-pas-leur-affichage`
- Le contrat générique, ses résolveurs et leurs preuves avancent sans attendre l'écran qui les montrera (#4574).
- Le noyau a un seul hôte de jet, qu'on nourrit : une séquence de N slots, N ≥ 1 (`src/noyau/cascade.ts`), le mono étant N = 1, jamais un cycle distinct. Un besoin neuf (séquencer, révéler, regrouper, tirer sur table) devient une capacité de cet hôte ; un état d'attente avec sa propre fenêtre hors du socle est un fork, refusé. Un jet silencieux légitime est une cadence baissée sur le même objet, et un mot recyclé ne justifie aucune structure. Fiche `user-doctrine-un-hote-jamais-duplique`
- Un besoin d'un projet entre au noyau par sa forme générique : avant d'ouvrir ou de coder le manque, inventorie les verbes (`src/hote/verbes.generated.ts`), ops et sélecteurs qui le couvrent en partie, puis étends et paramètre le plus général. Nom, arguments et tests disent le concept, jamais le projet ; un verbe ou un cas propre à un projet est un défaut que le juge refuse. Fiche `user-doctrine-noyau-generique-besoins-des-projets`
- La monnaie vit par héros, au champ `money` de l'`ItemInstance` du trapping `bourse` ; toute somme entrée ou sortie est une allocation par `src/noyau/bourseFlow.ts`, jamais une écriture directe, et une « Bourse » de groupe est dérivée. Fiche `user-arbitrage-bourse-personnelle-trapping`
- Inventaire, bourse et possessions passent par des intents par propriétaire (`intentAllowedFor`, `src/noyau/netOwnership.ts`) : seul le propriétaire aliène, l'hôte n'est qu'autorité technique. Un lieu raisonne sur les héros présents ; la vue reste partagée, un siège sans héros est spectateur, jamais un écran cassé ; un groupe scindé se joue en fils successifs (suspension de `src/noyau/cascade.ts`), jamais en fenêtres par siège. Fiche `user-arbitrage-coop-inventaire-par-proprietaire-bg3`
