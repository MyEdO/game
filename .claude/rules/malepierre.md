---
paths:
  - "projets/malepierre/**"
---

# Projet malepierre (`projets/malepierre/`)

- Contrat commun : `.claude/rules/projets.md`.
- Épique #5197 (label `projet:malepierre`).
- Ses outils : `npm run malepierre:construire` (la page de sa campagne, `page.ts` : une faction choisie, sa bande fondée, puis la cité semaine après semaine, sous `dist/malepierre/`, ignoré par git), `npm run malepierre:recette` (sa campagne jouée à la souris, et ses écrans d'ouverture et de table mesurés du téléphone au grand écran sur `scripts/recette/etats-de-malepierre.ts`, au job `pages` de la CI) et `npm test -- projets/malepierre` (sa suite).
- Un plateau de bataille se joue en étages, et `suites/plateaux.test.ts` le juge (#5217). À l'œil s'ajoute ce que Clément y demande (solde `.claude/soldes/5217.md`) : personnages, zones à tenir et décor se distinguent d'un coup d'œil ; une retouche n'ôte pas de malepierre à son quartier ; un marchand ou une enseigne se voit de l'entrée (`suites/quartiers.test.ts`).
