---
paths:
  - "projets/ubersreik/**"
---

# Projet ubersreik (`projets/ubersreik/`)

- Contrat commun : `.claude/rules/projets.md`.
- Épique #5993 (label `projet:ubersreik`).
- Deux cadres, la ville et son duché, et rien au-delà (#7553) : la région à plan `ubersreik` dans la carte du monde du projet ; ni Altdorf ni le reste du Reikland, qui sont à Chroniques.
- Ni le plan de la ville, ni la carte du duché, ni un blason du livre n'entrent au dépôt public : ils se redessinent dans `ubersreik-projet.json`. La ville est relevée en pixels sur le plan des Aventures à Ubersreik (illustrations des fichiers du projet Claude) et placée d'après le texte du guide ; le duché l'est sur la carte des aides de jeu, aux distances du texte (`Source/Warhammer v4 - Boite d'Initiation Guide d'Ubersreik/21 - Le duche d'Ubersreik.md`). Ce que ni la carte ni le texte ne situent est une valeur d'adaptation tracée sur l'épique.
- Un fief est une région à chef-lieu (`Region.chefLieu`, #7563), le siège de sa maison (`factions.json`) ; tous ses lieux tenus portent le tenant de ce siège. Chaque faction du projet déclare sa `couleur`. Un lieu que personne ne tient (ruine, repaire) n'en porte pas.
- Un lieu que le livre dit fortifié (`21 - Le duche d'Ubersreik.md`) porte en `assaut` (#7566) `plateau-enceinte-de-ville` s'il est une ville (Neufaljung, Graustadt), `plateau-enceinte-de-chateau` sinon ; Karstadt et Aschaffen restent ouverts.
- Un lieu compte ses hommes (`MapPlace.effectif`, #7672) : ses soldats en `garnison`, sa `milice` ; les nombres sont ceux du livre (table des garnisons du duché, BIU 21, MSRC 40 l.176-263). Une garnison n'est jamais une compagnie de départ : une compagnie est une troupe en campagne, dont les hommes viennent de la garnison du lieu où elle se tient.
- Le régiment et la forte troupe du duché ont un bélier (`engins` de leur profil, #7632) ; la troupe de six, que son équipe prendrait entière, n'en a pas.
