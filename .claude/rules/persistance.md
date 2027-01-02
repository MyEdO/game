---
paths:
  - "src/noyau/persistance/**"
  - "src/hote/sauvegardes.ts"
---

# Formats persistés

- Mordheim (`malepierre`) est en ligne, ses joueurs y ont des parties : une sauvegarde d'une version précédente se reprend (`sauvegardeAuFormatCourant`, `src/noyau/persistance/relecture.ts`, MyEdO/game#7875), et celle qui ne va pas avec le jeu du jour se garde à côté de son emplacement, jamais effacée.
- Un type de `SaveGame` gagne un champ facultatif, un id, une variante sans rien écrire. Un champ rendu requis, renommé ou changé de type écrit dans le même commit sa reprise dans `sauvegardeAuFormatCourant`, entre la lecture du texte et le jugement de sa forme. Garde : `projets/malepierre/suites/parties-publiees.test.ts`, qui rouvre une vraie partie de chaque version publiée ; une version qui change la forme y ajoute la sienne.
- Un roster, un export de héros, un calque ou un projet de l'éditeur d'un autre format est refusé avec un message, jamais migré. Fiche `user-arbitrage-saves-reset-pas-migration` ; détail `docs/architecture.md` (`persistance/`).
- Aucun numéro de version écrit à la main : un format sans schéma porte le format dérivé de son type (`src/noyau/persistance/formats.generated.ts`, `scripts/gen-formats.mjs`, garde `scripts/guards/lib/versionsDerivees.mjs`) .
- Un dictionnaire persisté (préférences, règles maison) se relit par `lireDictionnaire` (`src/lib/stockage.ts`) et se valide entrée par entrée au registre du noyau, qui écarte ce qu'il refuse.
