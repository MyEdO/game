# Les commandes au forgeron, et la pièce magique

Lis `brief-ecrans-commun.md` (même dossier) d'abord ; ce geste suit l'écran du comptoir (`comptoirDeScene`), qu'il prolonge. Audit :
`$S/audit-commandes.md`. Captures : `$S/commandes/`. Décisions : commentaire 8077662644 de #7875 (`$S/c7875.md`), paragraphes « Passer commande »
et « pièce magique ».

La RÈGLE existe : ne la réécris pas.
- Commande exotique ou épuisée : Activités `passer-commande` / `passer-commande-5e` (`resolver: commande`).
- Pièce magique : Activités `equipement-sur-mesure` / `-5e`, op `commanderUnOuvrage`, composition `ouvrageCompose`, `ouvrageACommander`,
  `prixDeLArtefactCommande`, refus `refusDeCommanderUnArtefact` (`src/noyau/verdictsDInterlude.ts:1838-1960`).
Vérifie chaque règle au Source (LDB 23 l.178-184, l.100 ; CRB 048 l.78-84, l.121-123 ; ADE II 04 l.25-36, l.79-102).

À faire :
- Le forgeron du camp EST le fournisseur connu : dans une campagne à la semaine, sa commande n'exige pas « Consulter un expert » d'abord.
  Donnée du projet ou du service, jamais un nom de projet dans le noyau. L'IA y a droit comme le joueur.
- Au comptoir, une ligne exotique ou épuisée porte « Sur commande » et le délai ; son bouton prend la commande au nom de qui la passe, coût en
  Activité et en couronnes dit avant. Seules les armes, munitions, armures et boucliers qu'un membre sait manier et porter, par défaut.
- « Commander une pièce magique » : l'ouvrage, puis sa capacité (ou son Sort, ou son Groupe), le prix, les semaines, les Activités et la Faveur
  dits avant de payer. Jamais une pièce existante (ADE II 04 l.100). Jamais de gromril ni d'ithilmar au forgeron.
- Les commandes en cours se lisent au comptoir et au bilan de la semaine : pour qui, quoi, quand.
- Mesure d'abord ce que l'écran d'interlude montre déjà de ces compositions et réemploie ses choix.
