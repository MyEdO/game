# Malepierre : reprise du chantier (31 décembre 2026)

Ticket: #5197, #5215

À lire en entier avant le premier geste. Ticket #5215, PR #8060 (brouillon), branche `chantier/project-thread-i88gnd`.
Tout le travail est dans cette branche ; rien d'utile n'est resté sur une machine. Clément a demandé cette passation le
31/12 à 9 h 54 UTC, son compte arrivant à la fin de son usage.

## 1. Où on en est

**Fini et dans la branche**
- Rangs de carrière, chevrons, lieutenants, archétypes, places par métier, mutations au choix, Destin, montures (achat, règles, prix), francs-tireurs, fouille, captifs, événements, trésors de menaces, seize compétences de faction.
- Corrections de l'audit du 31/12 (https://claude.ai/artifact/LLnxWXhVxXHanzkyDzznwx) : interdits d'achat, novices, mutations neuves, objets uniques, quartiers (Sigmar, Morr, Geôles, Fosse : accord de Clément « Oui, les quatre »), 33 événements, trouvailles.
- Achats contre des éclats de Malepierre à la forge de l'Eshin, armes maleforgées, lame suintante, tireur au jezaïl à louer.
- Un soigneur gratuit et différent par faction, dans le camp (`projets/malepierre/composition.json`, Activités `soins-*`).
- La page des pièces magiques sur commande est retirée ; la commande ordinaire au forgeron reste.
- Changer de rang demande une semaine au camp pour tous, bandes de l'ordinateur comprises (`src/noyau/affairesDuCamp.ts`, `verdictsDInterlude/carriere.ts` `pretAPasserDeNiveau`).
- Voie « Magister de Tzeentch » à l'embauche (`sorcier-du-chaos-tzeentch`), sort prêté pour la semaine.
- Tenues de la Recrue et du Champion collées dans `src/data/garde-robe.json`.

**Commencé, pas encore à l'écran** : la version 2 du plan (section 2). Le noyau et la couche hôte sont écrits, sans un seul appelant côté écran :
- `src/noyau/achatsEnVue.ts` : `ventesDesObjets`, `achatsEnVue(s, héros)`, `besoinsDeLaBande(s, compagnie)` : dans quel quartier, à qui il est, à quel prix.
- `src/hote/planEnScene.ts` : `suitUnPlan`, `progressionEnScene`, `achatsEnScene`, avec le geste d'achat complet quand la bande est au bon lieu.
- `src/hote/fiche.ts` `choseDeLEtape` ; textes `ecran.achats.*`.

**Contrôlé sur cette tête** : typecheck complet à 0, `npm run gen` à 0. **Pas joué** : la plupart des essais (section 4). La page ne s'est pas reconstruite depuis le 31/12 au matin.

## 2. Coder le plan, version 2 (maquette acceptée : elle fait foi)

Images : `maquettes/1-progression.jpg`, `2-achats.jpg`, `3-besoins-de-la-bande.jpg`, `4-telephone.jpg`. Leur code (HTML et CSS, classes `.q-*`, `.pl-*` à reprendre en `gs-*`) : `maquettes/maq-plan-page.js.txt`.
Accord de Clément, 31/12 9 h 34 UTC : « Pourquoi pas, au pire on reviendra dessus plus tard ». Ses deux reproches à la version 1 : ne pas mélanger argent et expérience, et nommer le quartier plutôt que l'échoppe.

1. **Onglet Progression : l'expérience seule.** En tête, chevrons et nom du rang, barre segmentée (une case par augmentation du rang, faites en or), chevrons et nom du rang suivant en pâle. Dessous, les PX à gauche, « Conseillé / Tout » à droite. Deux colonnes d'étapes numérotées dans l'ordre conseillé, nom et coût, pâles quand les PX ne suffisent plus ; dernière case : le rang suivant, son coût, sablier « 1 ». Panneau de droite : la chose, sa nature, son texte, « Apprendre, 100 PX ». « Tout » garde la liste complète actuelle.
2. **Onglet Achats : l'argent seul.** Bourse en tête, objets par rang (le suivant en pâle), et par ligne : icône, nom, quartier (tente = le camp, épingle = quartier accessible, écu = quartier tenu par une autre faction), prix, rouge s'il manque. Panneau : faits de l'objet, « Où la trouver », « Acheter, 9 or ». Un homme qui tient sa bourse n'a pas de bouton : « Il l'achètera à la fin de la semaine. »
3. **Page de la bande, « La bande / Leurs besoins ».** D'abord « Prêts à passer de rang », puis les objets par quartier avec les portraits de qui les veut. Panneau : « Qui la veut », qui peut la payer, « Où la trouver », « Aller à la forge ».
4. **Marchand, onglet « Recommandé »**, le premier : objets, portraits, cases cochées d'avance pour ceux qui en veulent, « Il vous restera… », « Acheter 2, 18 or ». Le joueur peut décocher.
5. **Téléphone** : mêmes pages en une colonne, bouton fixé en bas.

Où brancher :
- `src/hote/ficheEnScene.ts` (`ficheEnScene(etat, ouverte, onglet?)`) : ne calculer `progression` ou `achats` que sur leur onglet (25 à 40 ms chacun).
- `hotes/kit/ficheDeScene.ts` : `ONGLETS`, `PAGES`, `choseDOffice`, `enProgression`, `corpsDeLaFiche`, `auxPlaces`. « Tout » = `seance.deroule` par `data-a="presse"`. Une chose choisie qui n'est plus dans les étapes retombe sur la première. Hors plan (atelier, combat, non-membre), garder la liste actuelle.
- Appelants : `hotes/pions/joueurDeCampagne/{gestes,compagnie,rendu}.ts`, `hotes/pions/mainDuJoueur.ts`, `gestesDAtelier.ts`, `pageDAtelier/vue.ts`, `vueDAtelier.ts`.
- Page de la bande : `hotes/kit/compagnieDeScene.ts`. Marchand : `src/hote/comptoirEnScene.ts`, `hotes/kit/comptoirDeScene.ts`.
- `chevronsDeScene` dessine par combattant : il faut aussi une variante par numéro de rang.
- Icônes : sablier `temps/heure`, épingle `outil-de-carte/epingle`, tente `repos/campement`, `marchand/panier`. À faire : `objet/armure` (`src/data/schemas/icons/defs/objet.ts`) redessinée en cuirasse (tracé dans `maq-plan-page.js`), et `icon: "objet/bouclier"` aux quatre boucliers de `src/data/trappings.json`.
- On garde « PX » (le mot du jeu partout), alors que les images disent « XP » : le dire à Clément avec les captures.
- Les nouveaux exports du kit se déclarent dans `hotes/kit/planche.test.ts`. Tout texte, icône ou schéma changé demande `npm run gen`.

## 3. Le reste, dans l'ordre

1. **Signe « prêt à monter »** : chevrons verts lumineux sur portraits et figurines (`pretAPasserDeNiveau`), bulle du guide la première fois, mission « Passer de rang » choisie d'avance. Clément, 31/12 8 h 33 et 8 h 34 : « mettre une indication quand une unité est prête pour passer de rang », « une indication du guide à ce moment la ».
2. **Éprouver l'IA au camp** : après une semaine et 900 PX, sept bandes sur huit restent au camp quand un tiers des hommes sont prêts ; les montées et les soins effectifs sur deux ou trois semaines ne sont pas encore vus (sonde `sondes/ang.mts 3`, seule sur la machine).
3. **Essais** : jouer et écrire ceux de la section 4.
4. **Reconstruire la page** (`npm run malepierre:construire`, sortie `dist/malepierre`). Dernière tentative : 4 503 773 octets pour un plafond de 4 500 000 ; le retrait des pièces magiques devrait suffire. Sinon, retirer les créatures inutiles du livre Malepierre (`possede`, `ame-damnee`, `sorcier-eshin`, `rebut`, `costaud-orc`), jamais toucher au plafond.
5. **Regarder tous les écrans**, ordinateur et téléphone, dont captifs et fouille jamais revus ; montrer des images à Clément.
6. **Rejouer le guide en entier**, chaque bulle et son ancre (demande de Clément, 30/12 22 h 23).
7. **Montures** : le dessin est sur `main` depuis la PR #8092 (`CombattantProjete.monture` ; corps `cheval`, `cheval-de-guerre`, `destrier-du-chaos`, `cauchemar`, `sanglier`) ; le brancher sur nos bêtes après la réunion de `main`. À vérifier : plateaux à étages, nourriture, mort du propriétaire, IA à cheval, deux bêtes pour un homme.
8. **Document d'audit à corriger** : la ligne « Livre saint : Tous, sauf Sœurs et Répurgateurs » est fausse (seules les forges du cloître et du gibet le vendent) ; « Chien de guerre / Eshin » n'a pas été vérifié. Y dire ce qui n'est pas repris, avec la raison : fontaine de sang, champions des dieux de l'orage, boule de foudre qui fige, pestiférés, horreur dans la maison, colporteur de fin de bataille, prisonnier qui rejoint la bande.
9. **Matériel restant** : `assortiment-d-herbes` et `fleau-encensoir` ont un prix mais aucun rayon ; livre de cuisine halfling, tarots, familier, longue-vue, outils de crochetage, torche, poudre aveuglante : ajouter ceux qui ont un effet réel, dire les autres. Successeur des Sœurs et du Culte qui apprend la magie ; nécromancien qui rend la place à un nouveau vampire.
10. **Créatures inutiles** et leurs renvois, puis lint, `npm run gen`, contrôles.
11. **Réunir les branches**, dans cet ordre : celle de #8069 (`main` ne se réunit pas avant qu'elle soit « prête »), puis `chantier/project-thread-tfidkq` (quatre scénarios, tête `eb882f814b`). Dans #8069 des fichiers sont scindés : y reporter `partyFlow.ts` (`gainsDePx`, `recrutement`), `hitModifiers.ts` (`seuilsContreLeSort`) et les effets des schémas.
12. **Livrer #8060** : corps de PR à jour, push groupé, sortie du brouillon, commentaire « **Réponse** » avec « prête à <sha> » et les preuves. Prévenir #8074, les fils des scénarios, des plateaux et des figurines (tenues par faction, archétypes et objets neufs).
13. **Équilibrage, dans une PR à part, après** (Clément, 31/12 9 h 18 : « ouvrir ta pr quand tu aura s fini mais avant tes tests d équilibrage »). Duels des huit factions, campagnes entières, morts par bataille, semaine de victoire, temps d'attente d'une semaine. Dernier relevé (21 duels chacune, avant les armes neuves) : Mordheim 18, Marienburg 15, Peaux-vertes 14, Sœurs 11, Répurgateurs 9, Culte 8, Morts-vivants 7, Eshin 2 ; avec quatre hommes de plus, l'Eshin gagne 6 fois sur 14. Avant de changer un chiffre, regarder si l'IA se sert des bonus.

**Attend une décision de Clément, ne pas coder** : garde du repaire (gardes qui défendent un camp en l'absence de sa bande) ; victoire par la Malepierre propre à chaque faction (proposée, sans oui explicite) ; neuvième bande (« on verra plus tard »).

## 4. Essais

**Rouges connus**
- `src/noyau/monde/ai-los*` « que personne ne voit » : attend un geste offert, reçoit `fin`.
- `src/compendium-field-editability-guard.test.ts -t factions` : `captifs.renvoie` et `captifs.voies` ne s'éditent qu'en JSON.
- `migrations:replay` et deux essais de `test:corpus`.
- Chez #8069, déjà corrigés là : `label-logic-guard`, `formes-de-notion`, `engine/grid`, taille des fichiers.

**Corrigés, à rejouer** : `quartiers`, `fondation`, `valeurs-de-champ` ; à compléter : `projets/malepierre/suites/factions.test.ts` (la novice des Sœurs). À rejouer seuls (dépassements de 120 s sous charge) : `ia-se-sert-des-sorts-4e-1/2/4`, `-5e-2`, `ia-se-sert-des-gestes-offerts-4e-1`, `ia-se-sert-des-manoeuvres-4e-1`.

**À jouer** : tous ceux de `projets/malepierre/suites`, puis comptoir, marchand, fiche, plan, interlude, carrières, `piloteDesCompagnies`, `camps`, `forces`, mutations, magie, icônes, `ai*`, `deploiement`, `se-cacher`.

**À écrire** : les huit soigneurs (chaque issue, réservés à leur faction, une fois par semaine, IA soignée), prothèse et opération, rang de l'ordinateur au camp, signe « prêt », `achatsEnVue` et `planEnScene`, onglets (DOM), présélection du marchand, Tzeentch, `nAchetePas`, `horsDesRangs`, `rollMutation.parmi`, mutations et objets neufs, descente dans la Fosse, ration du troll, chaque événement neuf, breuvage, jezaïl louable, `enPlus`, infiltration groupée.

## 5. Règles du chantier

- Mordheim est la source de l'histoire et de la fidélité des unités, pas des règles (WFRP 4e et 5e). Ses textes et ceux des livres ne vont jamais dans ce dépôt public.
- Ce qui vient de Mordheim va dans `projets/malepierre/{composition,troupes,reglages}.json`, jamais dans `src/data`. Tout en données, rien en dur.
- Écrans : une chose par ligne avec son icône, l'argent en pièces, pas de texte pour un compteur, le détail au survol, jamais d'explication de l'interface en toutes lettres, pas de prévision de victoire.
- Clément juge sur téléphone et préfère une image à un plan écrit. Contenu d'abord, équilibre ensuite.
- File de fusion : ne pas armer, ne pas entrer en file, ne pas lancer `ci.yml`. Brouillon jusqu'à la fin, pushs groupés.
- Ne pas toucher à Grisefosse ni aux autres jeux.

## 6. Outils

`sondes/` : scripts `npx tsx` (retirer le `.txt`), écrits pour un arbre posé en `/tmp/wt-r` (chemins à remplacer).
`duels.mts <graine> <sortie.jsonl> [factions]` (25 à 50 s par duel), lu par `lire-duels.py` et `stat.py` ; `camp.sh <graine> <semaines>` joue une campagne entière, lue par `lire-camp.py` et `morts.py` ; `ang.mts <semaines>` montre les ordres et montées de l'IA ; `vend.mts [faction]` les besoins et prix ; `so2.mts` les soigneurs ; `verifr.mts` relit composition, projet et jeu.

Pièges : `npm run gen` échoue (code 79) si une source change pendant qu'il tourne ; typecheck (6 Go) et vitest jamais ensemble sur 16 Go ; après `faireRapporter` dans un essai, jouer les fenêtres de dé par `jouerLesGestesAttendus`.

## 7. À dire à Clément à la livraison

Les nouveautés de la section 1, et : « PX » gardé ; seuil de victoire 75 éclats gardés une semaine ; bourse de départ 100 couronnes, 75 à la Cité maudite ; PX gagnés doublés ; bandes rivales de sept à onze hommes (six à la Découverte, quatorze à la Cité maudite), Eshin quatre de plus ; seuls les francs-tireurs ont une solde ; un homme achète seul les armures de ses rangs suivants, jamais une qui l'écraserait ; six à sept engagés sur cent meurent par bataille (à remesurer) ; pèlerinage à la Fosse, trois éclats et une semaine, six issues dont la mort ; sort du clan Pestilens « lame de corruption » non repris ; ce que Mordheim ou la carte des fans prévoit et que nous ne reprenons pas (section 3, point 8).

Ce dossier se supprime dans le commit qui livre le dernier point.
