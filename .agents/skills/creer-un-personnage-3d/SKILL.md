---
name: creer-un-personnage-3d
description: Produire un élément 3D du jeu (GLB, manifeste schéma 3) : sur base, véhicule ou décor. Pas pour les règles.
---
<!-- GENERATED: agents:sync; source=.claude/skills/creer-un-personnage-3d/SKILL.md -->

# Produire un élément 3D

Lire et suivre **`references/procedure.md`** : prérequis mesurés, choix catégorie/clé,
fichier de données, construction, export, validation du manifeste, évaluateur et revue.
Les contrats exécutables sont `hotes/godot/asset/element.ts` et
`hotes/godot/asset/manifesteDeBase.ts`.

Valider le manifeste et son GLB par **`npm run godot:valider -- <element.json> <base.json> <element.glb>`** ;
un décor, un véhicule ou une Amélioration, sans base, par **`npm run godot:valider -- <element.json> <element.glb>`** (#2987).
Un élément sur base se construit dans le dépôt, `scripts/personnage-3d/element/<base>/<categorie>--<valeur>/`
(`donnees.py`, `modele.py`), par le constructeur commun `element/construire.py` : section 3 de la procédure.
Un véhicule (navire, engin de siège, coque terrestre) se construit par `scripts/personnage-3d/construire.py vehicule/<type>` : chapitre 9
de la procédure ; un décor de `src/data/props.json`, par `construire.py decor/<modele>`, dans le gabarit de sa recette :
chapitre 10 ; les pièces d'arête d'un kit (mur, porte, fenêtre, brèche, échelle), par `construire.py arete/<kit>` :
chapitre 11 ; les pièces d'escalier d'un kit (limon, rampe), par `construire.py escalier/<famille>` : chapitre 12 ;
la faîtière d'un kit de toit, par `construire.py toit/<couverture>` : chapitre 13.
Mesurer la tenue montée par **`npm run godot:evaluer -- <element.glb>... --base <base.glb> --manifeste <base.json>`**,
chaque GLB à côté de son manifeste d'élément, pour que la traversée des couches se mesure ;
utiliser `--facteurs sl=1,legs=1,arms=1,head=1,st=1` et `--silhouettes feminin=1,corpulence=1`
avec les valeurs de la matrice requise. La procédure précise les commandes et leurs limites.

Produire **un GLB et un manifeste schéma 3 par (base, clé)**, avec source éditable et provenance.
La base et ses clips doivent avoir passé leur porte d'animation avant construction. Ne jamais
substituer un rig personnel, morpher un corps par personnage ou réparer la base dans un élément.
Construire avec `scripts/personnage-3d/`, une pièce à la fois ; interroger le porteur et emprunter
ses poids. Les requêtes Blender servent à construire ; seule la mesure Node valide.

Pour un personnage, répartir trois agents `modeleur` à fichiers et sorties disjoints : tête/pilosité ;
corps/vêtements/armure ; rigides/accessoires. Borne de chaque build : moins de 270 s.
Après deux échecs du même défaut, changer de méthode avant une troisième retouche.

Interdits : générateur image → 3D, retopologie automatique, illustration projetée en texture,
coque moulée pour un vêtement de silhouette, couleur cuite, emblème modelé ou peint, mouvement des
chaînes recalculé par l'hôte. Une couleur appartient à la palette, jamais à une
variante de géométrie ; un emblème se pose au montage sur une surface `blason`, neutre, déclarée
`blason: true` au manifeste et dépliée sur le carré UV (#3111). Un symbole religieux n'est pas un emblème : il a
la forme de son dieu, une apparence de l'objet par dieu (#3867).

Un geste d'art unitaire est libre ; une vague d'art (plusieurs éléments refaits d'un même lot) exige une demande
explicite de l'utilisateur et un étalon refait puis validé par des juges en aveugle avant elle ; la barre est celle
des juges en aveugle. Un brief d'art porte une cible perceptuelle, jamais un adjectif (fiche
`user-barre-art-relevee-2026-07-16`).

Une référence d'art manque : la licence ChatGPT de l'utilisateur peut générer l'image, sur un prompt que la session
formule, calé sur la direction d'art en vigueur, et que l'utilisateur colle ; l'image se dépose dans `art-ref/` et se
lit avant de modeler l'élément. Cette licence n'est jamais un canal de contre-jugement ni de reprise de travail
(fiche `user-ressource-licence-chatgpt`).

Statut **NON VÉRIFIÉ par défaut**. Un juge neuf statue par signe identitaire ; la revue utilisateur
se consigne verbatim et datée au ticket, et son pointeur dans la provenance, avant d’entériner l’élément ;
une consigne qui en naît va à son porteur (cette procédure, une règle, un agent), et une fiche
`.claude/memory/user-*.md` n'en garde que le verbatim, avec sa ligne `Porteur :`. Ni un rendu Blender,
ni un évaluateur vert sur ses seules gardes présentes ne prouvent le fini dans Godot.
Pour un défaut visible, lire le cas ciblé dans [diagnostics](references/diagnostics.md).
