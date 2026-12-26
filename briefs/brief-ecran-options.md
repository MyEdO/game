# Écrans : les options, le menu et les sauvegardes

Lis `brief-ecrans-commun.md` (même dossier) d'abord. Maquettes : `3-options-v2.jpg`, `4-menu-v2.jpg` et leurs `-1920-v2.jpg`.
Audit : `$S/audit-options.md`. Captures : `$S/options/`.

- `optionsDeScene` remplace, en scène, le gabarit `options` (`hotes/kit/options.ts`, zones `reglages.*` de `src/hote/reglages.ts`).
  À gauche les familles (le confort, puis chaque famille de règles, son nombre de règles, celles qu'on a changées) ; au milieu les
  règles en tuiles, sections à la suite, la famille cliquée vient en vue ; à droite la règle choisie : son texte entier, ses
  valeurs et ce que chacune fait, le retour au livre. « Chercher une règle » (touche F) filtre par nom et par texte.
  Jamais de texte doré sur or. Le libellé ENTIER d'une règle se lit : il se replie, il ne se coupe pas.
- `menuDeScene` remplace, en scène, les gabarits `menu` et `sauvegardes` (`hotes/kit/ouverture.ts`, `hotes/kit/sauvegardes.ts`) : la
  rue reste visible derrière ; à gauche Reprendre, Garder ce moment, Options, Signaler un problème, Revenir à l'écran titre ; à droite
  « Vos sauvegardes », chacune à l'image de son lieu, avec le lieu, la date de jeu, la semaine, la bande et le moment réel ; charger,
  écraser et effacer demandent une fois quand on y perd quelque chose, comme aujourd'hui.
- « Signaler un problème » est DANS la liste (Gégé ne le trouvait pas) ; il garde le geste d'aujourd'hui.
- L'image d'un lieu : le dessin de son plateau que l'hôte sait déjà faire, réduit ; aucune image gardée dans la sauvegarde.
