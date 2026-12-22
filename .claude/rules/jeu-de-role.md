---
paths:
  - "projets/jeu-de-role/**"
---

# Projet jeu de rôle (`projets/jeu-de-role/`)

- Contrat commun : `.claude/rules/projets.md`. Son contenu (campagnes manuscrites, scénarios, fiches de dossier, cadrages) et ses suites vivent sous `projets/jeu-de-role/` ; ses manques du moteur et du noyau vont sous l'épique #5003.
- Le contenu se remet par `projets/jeu-de-role/contenu.ts` (`contenu: ContenuDUnJeu`) ; `projets/jeu-de-role/godot.ts` démarre le pont sur lui, et l'hôte texte le reçoit par `--contenu` (`.mcp.json`).
- Ses outils : `npm run jeu-de-role:construire` (le pont sur son entrée), `jeu-de-role:ouvrir`, `jeu-de-role:editeur` (l'atelier sur ses paquets, servis par `hotes/godot/servir.mjs --depot <racine>`), `jeu-de-role:web` (l'export sous `dist/godot`), `jeu-de-role:bureau`, `jeu-de-role:recette` (son lot, `projets/jeu-de-role/recettes/lot.mjs`, entrée qui joue ses jeux en natif sur son entrée par `jouerLeLot` de `hotes/godot/lot-de-recettes.mjs` : une recette qui ouvre un id du jeu y passe ses ids, jamais en littéral sous `hotes/`) et `jeu-de-role:docs` (ses docs générées sous `docs/projets/jeu-de-role/` ; l'hôte texte reste documenté au commun, `docs/hote-texte.md`, ses outils ne lisant aucun contenu).
- La CI joue sa suite avec celle du dépôt, et sa construction puis son lot de recettes en file (job `jeu-de-role-recette` de `.github/workflows/ci.yml`) ; `deploy.yml` et `bureau.yml` bâtissent par ses scripts, `canari.yml` bâtit l'entrée commune (étalons et recettes du commun).
- Épique #5004 (label `projet:jeu-de-role`) : le jeu, ses lots et les arbitrages, en commentaires ou en fiche.
- Les distances, tarifs et durées d'une campagne sont ses valeurs d'adaptation. Authoring : skill `creer-une-campagne`, `docs/campagne-authoring.md`.
