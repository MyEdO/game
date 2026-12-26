# Écran : le comptoir de toute échoppe

Lis `brief-ecrans-commun.md` (même dossier) d'abord. Maquettes : la forge, dans `/mnt/project-files/malepierre/ecran/semaine-de-la-bande/`
(la plus haute version). Audit : `$S/audit-comptoir.md`. Captures : `$S/comptoir/`. Règles tranchées : commentaire 8077662644 de #7875
(`$S/c7875.md`), sections « forgeron » et « pièce magique ».

- `comptoirDeScene` remplace, en scène, le gabarit `echoppe` (`hotes/kit/echoppe.ts`) et couvre CHAQUE choix de `choixDuMarchand`
  (`src/noyau/merchantFlow.ts`) : panier et quantités, vider, répartir, qui paie, remise d'interlude, chercher la disponibilité,
  marchander à l'achat et à la vente, lot pris à plusieurs porteurs, brader ou monter le prix, évaluer, entraîner son œil, réparer,
  troquer, prix du prochain exemplaire. L'audit en dresse la table : choix, où il est aujourd'hui, où il va.
- Modes Acheter, Vendre, Réparer ; onglets par famille de l'étal ; « Pour qui ? » avec, pour la chose choisie, le score de chacun, le
  changement de dégâts, la charge avant et après ; la bourse, et ce qu'il en reste écrit au-dessus du bouton qui paie.
- La commande (exotique, épuisé, pièce magique) n'est PAS dans ce geste : c'est de la règle, elle a son brief.
- « Pour qui ? » ouvre sur le chef et les lieutenants ; un homme de main s'équipe seul (`brief-solde-des-hommes.md`), et ne se
  propose pas (utilisateur, 2026-12-26 : « Les hommes de mains s'auto gerent »). La bourse montrée est celle de la bande, sans celles des hommes de main.
