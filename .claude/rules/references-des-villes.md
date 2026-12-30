---
paths:
  - "src/scenes/villes/**"
  - "src/data/modeles-de-batiment.json"
  - "src/data/buildings.json"
  - "src/data/props.json"
  - "projets/ubersreik/**"
  - "projets/atelier-des-villes/**"
  - "scripts/personnage-3d/decor/**"
---

# Références des villes

- Bâtir, refaire, meubler ou peupler un lieu, ou en montrer une photo : skill `refaire-un-lieu`, dans l'ordre, un lieu à la fois.
- Un décor neuf déclare `REFERENCES` à son `donnees.py` ; `construire.py` le refuse sinon.
- Avant de tracer, meubler, identifier un bâtiment, créer un modèle, un décor ou un habitant d'une ville : lire son sujet dans le dépôt privé `MyEdO/ubersreik-prototype`, cloné hors de ce dépôt.
- `node chantier/references/registre/dossier.mjs <lieu | n° | bâtiment | quartier | secteur | modèle | décor | usage | métier> --depot <ce dépôt>` : textes, images, voisins et manques du sujet. Images à regarder, pas seulement leur légende. Page à suivre par tâche : `chantier/references/LISEZ-MOI.md`.
- Registre périmé (la commande le dit) : `python3 chantier/references/registre/construire.py --depot <ce dépôt>`, commité au dépôt privé.
- Chaque image rendue d'un lieu passe par `python3 chantier/references/registre/planche.py <sujet> --depot <ce dépôt> --rendu <png> --sortie <jpg>`, qui la met à côté des illustrations et du texte du livre : nommer les écarts, les corriger, refaire la planche. Le rendu se prend dans la vraie page de la ville, avec ses matières, jamais dans un banc à aplats. #7264
- La description et les images des livres font foi. Une illustration de `chantier/architecture/etudes/` est une interprétation libre : elle fixe le minimum à atteindre, sauf où elle trahit le livre. #7949
- L'Atelier ne sait pas faire ce que le lieu demande : étendre l'Atelier, d'un réglage général qui sert à toute ville ou village, jamais d'un cas propre au lieu, jamais renoncer. #7949
- Rien de faux : un trou perce, une fenêtre donne sur une pièce, une lumière vient d'une flamme posée, un volume accroché se visite. Un modèle qui fait semblant devient vrai ou quitte l'Atelier, code compris. #7949
- Le plan des joueurs, fond de l'Atelier, est dans `plan/`.
- Image, plan ou relevé de ce dépôt privé : jamais copié ici, ni dans une page publiée, un ticket ou une PR. Dépôt privé inaccessible : le dire, travailler sur les textes de `Source/`, ne rien inventer de visuel.
