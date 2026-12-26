# Écran : la semaine au camp, et son bilan

Lis `brief-ecrans-commun.md` (même dossier) d'abord. Maquettes : `/mnt/project-files/malepierre/ecran/semaine-de-la-bande/`,
`1-la-semaine-v7.jpg`, `2-les-hommes-de-main-v6.jpg`, `6-le-bilan.jpg` (validées par délégation, 2026-12-26 ; `semaine.mjs`).
Audit : `$S/audit-semaine.md`. Captures : `$S/semaine-ecran/`. Règles : commentaire 8077662644 de #7875 (`$S/c7875.md`).

- `semaineDeScene` remplace, en scène, le gabarit d'interlude. TOUTES les Activités et tous les gestes de l'interlude d'aujourd'hui
  restent atteignables : l'audit en dresse la table (geste, où il est, où il va), Entreprises, dépôts, achats et ventes compris là où
  la composition du jeu les garde.
- Tout est réglé d'avance, validé d'un geste. Préremplissage, à l'hôte (`src/hote`) sur les offres du noyau, jamais une règle neuve :
  blessé ou souffrant, l'Activité de soin offerte ; en 5e, qui peut passer de niveau ou de carrière, cette Activité
  (CRB 048 l.43-45, l.70-72) ; sinon l'entraînement gratuit (LDB 23 l.205, CRB 048 l.74). Valeurs maison, dites en donnée du projet.
- En tête, le chef et ses lieutenants (rang rendu par la projection : couronne, étoile, une seule pièce du kit), chacun sa carte :
  portrait, score sous le nom, santé, « PX » à dépenser, son Activité, le geste pour la changer.
- « Les hommes de main, dix » : regroupés à l'affichage par même Activité, jamais une unité fixe ; un ordre se change pour le groupe
  ou pour un seul homme, qui sort alors du groupe. Leur nombre en toutes lettres.
- La bourse en grand (pièce du kit), les gages de la semaine dessous, le nombre d'hommes prêts à se battre après ces choix, les
  alertes en une ligne chacune (gages impayables, séquelle, malepierre gardée et qui s'y expose).
- Les Tests d'Activité qui n'ont pas besoin du joueur se jouent d'un trait ; un Test du chef ou d'un lieutenant suit sa cadence de jet.
- « La semaine a passé » : écran de bilan, une ligne par effet, chacune au nom de qui l'a vécu, groupées ; gains, pertes, argent avant et
  après ; un seul bouton pour repartir en ville. Il lit le journal du noyau, il ne calcule rien.
- Sous 1100 px de large, deux colonnes ; au téléphone, une.
- En ligne, chacun règle sa bande sur son écran ; l'attente des autres se dit là où elle se dit aujourd'hui.
