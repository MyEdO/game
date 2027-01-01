# Inspecter une créature 3D dans le jeu

L'[inventaire](bestiaire.mjs) relie le catalogue au [plan du bestiaire](../../src/data/planDeBestiaire.json) et aux manifestes de base du dossier choisi. Depuis la racine du jeu, avec Node et les dépendances du projet, commencer par le bilan.

```sh
node scripts/personnage-3d/bestiaire.mjs | jq '.bilan, .fichiers'
```

Pour isoler une fiche, remplacer les deux variables dans l'exemple ci-dessous. Le dossier contient les GLB et leurs manifestes voisins. Utiliser l’id stable de la créature.

```sh
node scripts/personnage-3d/bestiaire.mjs --modeles "$dossier" |
  jq --arg id "$id" '.profils[] | select(.id == $id)'
```

Vérifier `plan`, `corps` ou `race`, `echelleDArt` et `etat`. Une espèce peut passer par un autre id de plan.

- Sur corps, une base [dédiée à la fiche](../../src/lib/variantesDeModele.ts) prime sur la base partagée, même si sa validation échoue. Vérifier `base` et `modele`.
- Sur race, l’état `a-assembler` indique que la fiche dépend d’un assemblage individuel dans l’Atelier des habitants. La race de rendu, si elle est renseignée, remplace celle du plan. Le rapport JSON omet `base` et `modele` pour ces fiches.

Le bilan technique des bases et l’inventaire des fichiers restent indépendants des fiches. Un état `base-valide` concerne les octets et le manifeste. Pour compter les portraits, vérifier en plus quel assemblage le jeu a effectivement chargé pour chaque id et chaque variante d'apparence.

## Mesurer un fichier

L'[évaluateur](../../hotes/godot/asset/evaluer.mjs) utilise les clips et les surfaces animées du GLB. Les options de la commande figurent en tête de son fichier source. Contrôler les gestes pertinents sur la base complète et enregistrer le rapport hors des sources.

```sh
npm run godot:evaluer -- "$glb" --manifeste "$manifeste" --json "$rapport"
```

Lire les écarts par maillage, instant et rôle. Pour reproduire un pli très bref, diviser le temps de l'écart par la durée du clip avant de l'observer dans l'hôte. Une phase de 1 désigne la fin du geste. Conserver le même GLB entre la mesure et l'observation.

### Choisir les appuis

Avec des pieds, énumérer les os porteurs dans `appuis.pieds`. Pour les autres anatomies, fournir une liste vide, sans zone `Pieds` ni gabarit, et choisir un seul champ du [manifeste](../../hotes/godot/asset/manifesteDeBase.ts). Sa valeur nomme une entrée de `chaines`. Les os d’une chaîne sont distincts et ordonnés depuis son origine.

| Champ dans `appuis` | Construction | Défaut à rechercher dans le GLB animé |
| --- | --- | --- |
| `chaineDeReptation` | Au moins cinq os, zone `Abdomen` | Le ventre glisse d’un seul bloc, sans onde de flexion entre les trois sections intérieures. |
| `chaineDeNage` | Au moins deux os, zone `Nageoires` ou `Flancs` | La tête tourne et la surface propulsive reste rigide. |
| `chaineFixe` | Au moins deux os, zone `Ancrage` ou `Abdomen`, `vitesseAuSol` nulle | Le pied de la souche dérive ou son extrémité reste figée. |
| `chaineDeSuspension` | Au moins deux os, corps dégagé du sol | La rotation de la racine entraîne seule le sujet suspendu. |

Pour les modes qui avancent, vérifier une vitesse strictement positive et comparer la trajectoire à celle de la racine. Examiner la jointure entre la fin et le début du cycle. Les [contrôles de locomotion](../../hotes/godot/asset/evaluateur/gardes/locomotion.ts) suivent les os et la peau déformée.

## Relire le rendu de l'hôte

Ajouter l'une de ces requêtes à la [page d'immersion](../../hotes/pions/immersion.ts) construite avec le catalogue à examiner. Remplacer les ids entre chevrons. Le choix du dossier dans l'inventaire ne modifie pas les modèles servis par la page.

```text
?scenario=bestiaire&profil=<id>&vue=trois-quarts
?scenario=bestiaire&profil=<id>&vue=face&coeur=5e
?scenario=bestiaire&profil=<id>&vue=profil&geste=marche
?scenario=bestiaire&profil=<id>&vue=profil&geste=marche&phase=0.25
?scenario=bestiaire&profil=<id>&comparer=<autre-id>&vue=face
```

- `coeur=4e` (par défaut) ou `coeur=5e` choisit le catalogue de la partie. Quand la fiche indique un nombre de têtes, la planche cherche d’abord `<corps>--profil--<id>--tetes-<nombre>`, puis l’assemblage du profil et enfin le corps partagé. Les blessures en combat ne changent pas ce choix.
- Avec `geste` seul, le clip tourne en boucle. La mort se joue une fois et garde sa pose finale. Ajouter `phase` pour figer le geste à une fraction de sa durée, de `0` (début) à `1` (fin).
- Vérifier les [cadrages](../../hotes/pions/immersion/vues/bestiaire.json) de face, de trois quarts, de profil et de dos sur la même phase. Observer les appuis, les raccords et les éventuelles occultations.
- Examiner en mouvement les déformations que la pose de repos ne révèle pas. Pour une nuée, vérifier aussi la composition du groupe. Pour l'échelle relative, utiliser la comparaison dans la même scène.
- Noter les écarts visuels par id. Après une modification de la géométrie, des clips ou du rendu, reprendre les mesures et les vues concernées. Le [scénario nominatif](../../hotes/pions/plancheBestiaire.test.ts) permet l'inspection d'un porteur invisible en partie sans changer ses règles.
