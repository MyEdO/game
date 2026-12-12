# Configurer les écrans des six projets

Ticket: #5236

Le projet fournit des données typées et les actions de jeu. L’hôte monte la page, gère les événements du navigateur et interprète les choix. Le kit fournit les gabarits, les primitives et les styles. Les actions peuvent exécuter du TypeScript. Les tables de gabarits sont sérialisables.

## Choisir une page

| Projet | Configuration | Contrat ou fonction de montage | Thème |
| --- | --- | --- | --- |
| Chroniques | [page.ts](../../../projets/chroniques/page.ts) | [pageDeCampagne](../../../hotes/pions/pageDeCampagne.ts) | campagne |
| Ubersreik | [page.ts](../../../projets/ubersreik/page.ts) | pageDeCampagne | campagne |
| Malepierre | [page.ts](../../../projets/malepierre/page.ts) | [GestionDeCompagnie](../../../hotes/pions/partieDeGestion.ts) | gestion |
| Atelier des PNJ | [page.ts](../../../projets/atelier-pnj/page.ts) | [pageDAtelier](../../../hotes/pions/pageDAtelier.ts) | atelier-classique ou atelier |
| Lustrie (roguelite) | [lustrie.ts](../../../projets/roguelite/src/lustrie.ts) | [pageDeColonie](../../../hotes/pions/colonie.ts) | gestion |
| Grisefosse (ancienne aventure) | [main.ts](../../../projets/roguelite/src/main.ts) et [projections](../../../projets/roguelite/src/ui) | [compositionDAventure](../../../hotes/pions/compositionDAventure.ts) | aventure |
| Jeu de rôle | [godot.ts](../../../projets/jeu-de-role/godot.ts) | [demarrerLePont](../../../hotes/godot/pont/entree.ts) | thème natif Godot |

Le [relevé des écrans et des étalons](cibles.md) distingue les maquettes, les vues jouables et les preuves disponibles. Les deux hôtes utilisent les projections de `src/hote`. Godot les interprète dans ses scènes et ses composants natifs. Le kit web les rend dans le navigateur.

Exemple complet de Chroniques, à côté du module de partie du projet.

```ts
import { pageDeCampagne } from '../../hotes/pions/pageDeCampagne';
import { partie } from './partie';
import { contenu } from './contenu';

export const demarrer = pageDeCampagne({ partie, joueur: contenu, titre: 'Le Reikland', adresse: import.meta.url });

if (import.meta.main) demarrer();
```

Dans le script de construction du projet, passer à [construireUnePage](../../../scripts/web/construire-une-page.mjs) le dossier racine, la sortie, le module de façade, le point d’entrée, le titre et la clé de thème. La construction produit le document et ses feuilles de style. Le thème édition sert aussi à la recette de l’éditeur.

### Jouer depuis une campagne

Dans Chroniques et Ubersreik, ouvrir la fiche d’un lieu depuis la carte ou le registre. Choisir la partie joueur, recruter un personnage puis commencer. Le groupe démarre sur la carte initiale du projet. Les décisions du groupe ne modifient pas le monde en observation. Le retour à la carte conserve la chronique et le tour observé.

La propriété facultative `joueur` apporte le contenu de la partie. Chaque projet conserve sa propre sauvegarde joueur. Reprendre cette partie pour retrouver le groupe et ses activités. Les possibilités de fondation et de développement dépendent du lieu et des ressources du groupe.

Dans le menu de la partie, **Registres du groupe** affiche les lieux, les colonies et les entreprises dans leur état actuel pour ce groupe. **Reprendre** revient à l’activité en cours. **Sauvegardes** permet de conserver plusieurs étapes de la partie. Pour retrouver le monde observé, choisir **Retour à la carte**.

### Reprendre en Lustrie

Depuis l’accueil, ouvrir le menu de la partie puis **Sauvegardes** pour charger un emplacement manuel, même en l’absence de sauvegarde automatique. Pendant l’interlude, ouvrir le menu depuis le lieu. Les vues de la colonie, de la carte et du journal permettent de consulter la situation sans terminer l’activité en cours.

Dans la halle, sélectionner **Vendre** puis le lot de son porteur. Vérifier la quantité et l’estimation avant de négocier. Le transfert à un autre porteur et la vente à prix réduit ont leurs propres commandes.

## Ajouter une vue

1. Choisir la famille de page et fournir ses données, ses libellés, ses conditions de refus et ses actions. Dans une aventure, chaque emplacement composé attend une pièce opaque. Seul l’hôte en produit le rendu.
2. Si une zone manque, étendre le contrat de l’hôte et le [gabarit](../../../hotes/kit/gabarits.ts). Pour un nouveau dessin, ajouter la primitive et ses états à la [planche](../../../hotes/kit/planche.ts). Définir les variations graphiques dans le thème commun.
3. Vérifier les gestes du projet et le rendu de l’hôte séparément. Le contrôle des couches interdit l’import direct du kit par les projets. Les règles de lint contrôlent le balisage, la manipulation du DOM et les accès aux API du navigateur. Les [portes d’affichage](../../../scripts/guards/lib/couches.mjs) limitent aussi les imports, même indirects par réexportation, aux modules publics. Le [contrôle des ressources](../../../scripts/guards/lib/couches.test.mjs) recense tous les dossiers de projets et refuse les feuilles, les documents HTML et les scènes ou thèmes Godot locaux.

## Consulter et gérer les domaines

Sur la carte de [Chroniques](chroniques.jpg) et d’[Ubersreik](ubersreik.jpg), ouvrir **Lieux et colonies** ou **Établissements et entreprises**. Rechercher un nom, ouvrir la fiche et choisir **Sur la carte** pour recentrer la vue. La liste dépend des connaissances de la partie. Une ville ordinaire peut avoir des établissements sans être une colonie. Une boutique peut proposer des services sans appartenir au groupe.

Les deux campagnes démarrent en observation, sans groupe joueur (#5993). Les opérations dépendent de la présence du groupe, du lieu, de ses services et des activités disponibles (#6503, #6075). Le [roguelite de Lustrie](../6497/README.md) ouvre une campagne jouable. Le scénario de contrôle séparé permet de vérifier les opérations suivantes avec un groupe sur place.

1. Acheter du bois au port et vérifier les 10 Enc. de fret dans la [fiche de la colonie](colonie.jpg).
2. En interlude, choisir la fondation du service de coursiers, [saisir 240 sous de cuivre et choisir le créancier](financement.jpg).
3. Dans **Domaines**, contrôler l’apport, la dette de 9 couronnes et le revenu « Livraisons à pied » sur la [fiche de l’entreprise](entreprise.jpg) et [sur téléphone](entreprise-mobile.jpg).

## Rejouer les contrôles

Depuis la racine, avec les dépendances et Chromium de Playwright installés, lancer `node scripts/recette/kit-commun.mjs`. La commande construit les cinq projets puis joue les parcours suivants.

- Échec de chargement du module et reprise au clavier ou au clic sur les cinq projets web et la page historique à 320 px.
- [Éditeur](../6789/README.md) sur La Diligence, avec les documents narratifs et les réglages du projet dans `dist/recette-editeur/`.
- Atelier avec les deux thèmes, fiche courte et fiche longue dans `dist/impression-atelier/<thème>/`. Les deux thèmes partagent la charte imprimée.
- Placement et retrait d’un PNJ dans une rencontre, puis retour à l’Atelier, à 1280 et 390 px. Les captures sont dans `dist/recette-placement/`.
- Deux tours de chaque campagne avec les workers réels, journal, registres, sauvegardes du joueur et commandes sur mobile. Les captures sont dans `dist/chroniques/` et `dist/ubersreik/`.
- [Malepierre](../5742/README.md) avec fondation, sauvegardes, bataille et interlude. Les captures sont dans `dist/malepierre/`.
- Colonie de Lustrie sur le scénario de contrôle du noyau, avec achat de bois et fondation d’une entreprise.
- Lustrie avec interlude, départ, reprise dans les ruines, fouille, marché et retour au comptoir.
- Les six recettes de Grisefosse avec comparaison aux étalons dans le parcours images.

Pour inclure le projet natif, lancer `node scripts/recette/kit-commun.mjs --godot` avec les prérequis de Godot. La sonde de l’hôte et les trois parcours du jeu de rôle suivent la recette web.

Les captures de revue et les étalons approuvés restent distincts. La recette ne met pas à jour le registre de validation.

## Impression de l’Atelier

Extrait du haut du PDF A4 portrait de la recette à 144 ppp. Les douze caractéristiques sont sur une seule rangée. Les titres centrés, les filets et le fond gris-vert sont communs aux deux thèmes. La fiche longue utilise deux colonnes en paysage.

![Statbloc de Greta Holzmann, extrait de la fiche imprimée](statbloc.jpg)

## Retrouver un élément dans l’éditeur de campagne

Le [champ de recherche du volet](edition-recherche.jpg) filtre les scènes, les lieux, les routes ou les outils sans modifier la sélection sur le plan. Les termes peuvent être saisis dans le désordre, sans accents. Entrée place le focus sur le premier résultat disponible. Échap efface le filtre. Chaque volet conserve sa recherche pendant la session.
