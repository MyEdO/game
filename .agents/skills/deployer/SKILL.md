---
name: deployer
description: Publier les pages web du dépôt (accueil, jeux, ateliers, guide) et vérifier la publication.
---
<!-- GENERATED: agents:sync; source=.claude/skills/deployer/SKILL.md -->

# Publier les pages web (`pages.yml`)

https://myedo.github.io/game/ : l'accueil et chaque page de `PAGES` (`scripts/web/accueil/accueil.ts`), celle de chaque
projet, le guide des règles tiré de l'Atlas (`guide-des-regles/`), la planche du kit (`kit/`) et la galerie des pions (`pions/`) et la planche avant/après des pions et décors (`pions-avant-apres/`), construites par `node scripts/web/construire-le-site.mjs` sous `dist/site/`. `pages.yml` les publie sur GitHub Pages à
chaque push sur `main`, sans accord à demander : seul le dépôt committé part, jamais une illustration des livres, avec
les sons d'effet du registre (CC0), une fois sous `sons/`, tirés de leur Release par la voie des fichiers épinglés
(`recupererEpingles`, `deposerLesSons`), et l'image de chaque plateau de combat, une fois sous `images-des-plateaux/`,
photographiée par le navigateur épinglé (`deposerLesPlateaux`). Ce que plusieurs pages portent (textes longs, polices,
textures, modèles) va une fois sous `communs/` (`scripts/web/communs.mjs`), et la construction dit le poids du site, dossier par dossier. Le
réglage du dépôt Settings → Pages → Source vaut « GitHub Actions ».

Une page neuve entre au site par sa ligne de `PAGES` ; rien d'autre ne la publie. Un geste qui la relance à la main
(`gh workflow run pages.yml`) attend la confirmation de l'utilisateur
(`user-mandat-chef-de-produit`).

## Suivre le run

Le run se suit par l'outil `Monitor`, que la garde `commande-piege` exige hors de l'interrupteur
`CLAUDE_CODE_DISABLE_BG_SHELL_PRESSURE_REAP` (#2603) : `gh run watch <id> --exit-status > /dev/null; echo "pages : code $?"`.
Puis ouvrir la page publiée.

## La visite d'une ville en Artifact

Privée à qui la crée, à jour sans attendre `main` : la page `immersion` construite, en un seul Artifact.

1. `node hotes/pions/immersion/construire.mjs`, puis `node scripts/web/ensacher-une-visite.mjs dist/immersion <sortie>
   <scénario de vues/> "<titre>" <images.json>`. `images.json` lie le sha256 d'une texture à son adresse `/_blob/…`,
   que rend `upload_asset` (25 par appel) : les textures déposées ne pèsent plus sur la version (256 Mio au plus).
2. « 0 fichiers laissés dehors », sinon déposer d'autres textures : un dessin resté dehors laisse sa maison à une vue plus lointaine.
   La place dite à la fin va aux textures compressées pour la carte graphique : `node scripts/web/textures-compressees.mjs
   dist/immersion/textures <Mo>`, puis ensacher de nouveau.
3. Essayer `<sortie>` par un serveur local, puis `publish_files` par appels de 64 Mio, l’ancien lot de sacs retiré (`remove`)
   au premier et envoyer `index.html`, `sac.js` et les `.js` au dernier.
