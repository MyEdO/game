# Warhammer Fantasy — RPG tactique au tour par tour

Jeu de rôle vidéoludique en français, web d’abord, basé sur Warhammer Fantasy Roleplay.
Un groupe de quatre aventuriers traverse la campagne impériale *L’Ennemi Intérieur*.
Les pages web portent les jeux, avec la création de personnages, les sauvegardes,
la coop en ligne et l’éditeur de campagne.

Les règles sont vérifiées dans les livres autorisés sous `Source/`. La base de jeu vit
dans `src/data/`. [Sources VF](docs/sources-vf.md)

## Démarrage

```bash
npm ci
npm run roguelite:construire && npx vite dist/roguelite
```

`npm test` joue la suite de tests. `npm run typecheck` vérifie les types.
`npm run docs:build` produit les références générées et `npm run docs:check` les vérifie.

Sous Linux, les commandes supervisées de push et de publication s’appuient sur `python3`
et sa bibliothèque standard. Sous Windows, elles utilisent Windows PowerShell.

## Architecture

| Chemin | Rôle |
|---|---|
| `hotes/pions/`, `hotes/immersion/`, `hotes/kit/` | Pages web 2D, rendu 3D et kit d’interface |
| `src/engine/` | Règles WFRP pures |
| `src/noyau/` | Orchestration du jeu, modèle du monde et édition de campagne |
| `src/hote/` | Projections et services communs, dont sauvegardes et coop |
| `src/data/` et `src/scenes/` | Données du jeu et documents de campagne |
| `server/` | Relais WebSocket de la coop |

[Architecture du dépôt](docs/architecture.md)
