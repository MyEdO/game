---
paths:
  - "projets/malepierre/**"
---

# Mordheim (projet `malepierre`, `projets/malepierre/`)

- Contrat commun : `.claude/rules/projets.md`.
- Épique #5197 (label `projet:malepierre`).
- Pour simuler ou filmer un combat dans les ruines sans parcourir la campagne, utiliser `npm run malepierre:bataille -- --liste` puis la procédure du skill `ajouter-un-effet` (« Simuler et filmer deux bandes »).
- Pour analyser le délai entre deux semaines ou le coût des décisions IA, voir « Mesurer les combats hors écran de Malepierre » du skill `ajouter-un-effet`. La commande `npm run malepierre:profiler -- --lire dist/profil-ia.json` relit un relevé sans lancer le jeu.
- Ses outils : `npm run malepierre:construire` (la page de sa campagne, `page.ts` : une faction choisie, sa bande fondée, puis la cité semaine après semaine, sous `dist/malepierre/`, ignoré par git), `npm run malepierre:recette` (sa campagne jouée à la souris, et ses écrans d'ouverture et de table mesurés du téléphone au grand écran sur `scripts/recette/etats-de-malepierre.ts`, au job `pages` de la CI) et `npm test -- projets/malepierre` (sa suite).
- Un plateau de bataille se joue en étages, et `suites/plateaux.test.ts` le juge (#5217). À l'œil s'ajoute ce que Clément y demande (solde `.claude/soldes/5217.md`) : personnages, zones à tenir et décor se distinguent d'un coup d'œil ; une retouche n'ôte pas de malepierre à son quartier ; un marchand ou une enseigne se voit de l'entrée (`suites/quartiers.test.ts`).
- Un quartier est une ruine jusqu'à ses bords : les maisons autour du terrain sont des `emprises` au bâtisseur `ruine` (`src/noyau/monde/bati/ruine.ts`), et parmi elles `hotes/pions/mursRompus.ts` rompt les murs du terrain selon leur matière, vide les fenêtres et sème les gravats, sans rien changer aux passages. Un mur de `z: 1` sans plancher se lit comme une haute façade, celui du sol monte jusqu'à lui. Un bord de carte levé n'a pas de contrebas : la ville continue à sa hauteur (`terrasseDuPlateau`).
