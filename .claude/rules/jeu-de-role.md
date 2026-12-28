---
paths:
  - "projets/jeu-de-role/**"
---

# Projet jeu de rôle (`projets/jeu-de-role/`)

- Contrat commun : `.claude/rules/projets.md`. Son contenu (campagnes manuscrites, scénarios, fiches de dossier, cadrages) et ses suites vivent sous `projets/jeu-de-role/` ; ses manques du moteur et du noyau vont sous l'épique #5003.
- **Godot est abandonné, le jeu se joue sur l'hôte web 2D** (`hotes/pions/`), la 3D par `hotes/immersion/` là où un lieu en a une (fiche `user-doctrine-godot-abandonne-pour-l-hote-web`). Rien ne s'ajoute à `hotes/godot/pont`, à ses scènes ni à ses recettes : ce qui en sert encore (modèles, textures, sons et leurs outils sous `hotes/godot/asset/`) est l'outillage 3D commun.
- Le contenu se remet par `projets/jeu-de-role/contenu.ts` (`contenu: ContenuDUnJeu`) ; l'hôte texte le reçoit par `--contenu` (`.mcp.json`). `npm run jeu-de-role:docs` écrit ses docs générées sous `docs/projets/jeu-de-role/` ; l'hôte texte reste documenté au commun, `docs/hote-texte.md`.
- Sa page : `page.ts` (le choix de la campagne, puis `pageDeCampagne` sur la partie de `partie.ts`), construite par `npm run jeu-de-role:construire` sous `dist/jeu-de-role/`.
- Les données s'éditent au Compendium (`npm run compendium:ouvrir`), les campagnes manuscrites de tout projet à l'éditeur (`npm run editeur:ouvrir`) : deux pages de `hotes/pions` servies sur le dépôt, qu'elles écrivent.
- Épique #5004 (label `projet:jeu-de-role`) : le jeu, ses lots et les arbitrages, en commentaires ou en fiche.
- Les distances, tarifs et durées d'une campagne sont ses valeurs d'adaptation. Authoring : skill `creer-une-campagne`, `docs/campagne-authoring.md`.
