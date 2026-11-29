---
paths:
  - "src/noyau/persistance/**"
  - "src/hote/sauvegardes.ts"
---

# Formats persistés

- Tant que l'application n'est pas en production, aucune migration de chargement : une sauvegarde, un roster, un export de héros, un calque ou un projet de l'éditeur d'un autre format est refusé avec un message (`ObsoleteCause`, `refusDeSauvegarde`), jamais migré. Fiche `user-arbitrage-saves-reset-pas-migration` ; détail `docs/architecture.md` (`persistance/`).
- Aucun numéro de version écrit à la main : un format sans schéma porte le format dérivé de son type (`src/noyau/persistance/formats.generated.ts`, `scripts/gen-formats.mjs`, garde `scripts/guards/lib/versionsDerivees.mjs`) ; un projet de l'éditeur se valide par son schéma zod seul (`savedProjectSchema`, `src/noyau/persistance/bibliotheque.ts`).
- Un dictionnaire persisté (préférences, règles maison) se relit par `lireDictionnaire` (`src/lib/stockage.ts`) et se valide entrée par entrée au registre du noyau, qui écarte ce qu'il refuse.
