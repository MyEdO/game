---
paths:
  - "projets/chroniques/**"
---

# Projet chroniques (`projets/chroniques/`)

- Contrat commun : `.claude/rules/projets.md`.
- Épique #5580 (label `projet:chroniques`).
- Ses outils : `npm run chroniques:construire` (la page d'observation sous `dist/chroniques/`, ignoré par git, jouée par le job `roguelite-recette` de la CI) et `npm test -- projets/chroniques` (sa suite).
- Son seul affichage est sa page : la carte du monde dessinée par `pions` (`hotes/pions/carte.ts`), dans le kit.
- Sa carte du Reikland, ses lieux, ses routes, son décor, ses compagnies de départ, un plateau de rencontre par nature de lieu et de paysage, que chaque lieu et chaque route désigne (#6460) : son paquet MANUSCRIT `projets/chroniques/chroniques-projet.json` (#5631), sa seule campagne, que remet son contenu (`contenu.ts`) à sa partie (`partie.ts`, `paquetDuJeu`).
- Son temps ne passe que par le tour de campagne (`jouerLeTourDeCampagne`, `src/hote/tour.ts`), sous le profil et le réglage du tour que déclare `contenu.ts` (#5585).
- Un lieu que les livres disent clos porte en `assaut` (#7594) l'une des quatre enceintes de la fin des plateaux : `plateau-enceinte-de-ville` (murs de pierre), `plateau-enceinte-de-palissade` (pieux), `plateau-enceinte-de-chateau` (château, fort, forteresse), `plateau-enceinte-naine` (karak). Sans enceinte attestée au `Source/`, la carte laisse le lieu ouvert ; son tenant peut y bâtir une `fortification` (#6075), qui se défend sur `WorldMap.enceinteBatie`. Liste : `projets/chroniques/suites/places-fortes.test.ts` ; réfs de chacun : `.claude/soldes/7594.md`.
- Un lieu compte ses hommes (`MapPlace.effectif`, #7672) : ses soldats en `garnison`, sa `milice`, aux nombres du livre (MSRC 13 l.183-272 ; LSS 15 pour les karaks) ; une forteresse que le livre dit tenue sans la chiffrer porte une valeur d'adaptation. Une garnison n'est jamais une compagnie de départ.
