# À solder dans ce fil avant de le dire fini (Gégé, 2026-12-23 : « En général un fil de laisse aucun reste »)
- [ ] `src/noyau/**/combatAuto.ts:538` `spectatorSeatOfModal` : appelé par les seuls tests, à retirer ou à brancher
- [ ] `ouverture.ambiance` : semble sans lecteur, à vérifier puis brancher ou retirer
- [ ] `scripts/test/partition.mjs:477` : durée périmée
- [ ] déclencheur `attitude` de `quartier-fosse` : prouver par un test qu'il ne part pas à tort
- [ ] exposition des blocs de malepierre (D6) : valeur d'adaptation à tracer sur #5215
- [ ] créatures : 24 sous par semaine et aucune progression, à régler
- [ ] rendu Godot des nouveaux motifs, décors et terrains : à regarder
- [ ] équilibre à huit factions, fins jamais atteintes (`cite-prise`, `cite-perdue`, `derniere-bande`)
- [ ] deux bandes humaines qui ne se rencontrent jamais (#6358)
- [ ] copies de travail à effacer du scratchpad ; PR privée ubersreik-prototype n° 1 à conclure
- [ ] `etal-renverse` remplacé par `etal-effondre` (dessin : wip/neuf.svg, généré par wip/etal.py) : svg, volume, 23 poses dans le paquet, modèle 3D, tests ; puis reprendre la capture de bataille
- [ ] #5325 : sauvegarde prise pendant le Test d'une échéance commune puis relue, à prouver ; feuille ramassée en combat à une table, à prouver

## Ajouts du 23 décembre, fin d'après-midi
- `etal-effondre` fait (patch `wip/etal.patch`, GLB `malepierre/3d/decor--etal-effondre.glb`, sha d7fdba53…) : à verser dans la Release en même temps que la demande de fusion ; varier les onze étals identiques du quartier du marché.
- Le nom d'un lieu peut passer sous le panneau du bas (`placeDuNom`).
- `src/noyau/monde/ai.ts:319-321,870,884` lit des traits sans catalogue.
- Table en ligne : deuxième bande attribuée à la main ; `quitter` refusé quand sa propre bande est trop pleine.
- Pression humaine en combat de rue : victoire adverse dès le Round 2 à 4 dans 7 cas sur 48.
- (2026-12-23) Graine 12 de « au bourg… » : l'interlude ne s'ouvre pas, cause à chercher.
- [x] Partage d'écran retiré, #5325 réécrit ; #6360 sans objet, à solder avec la PR.
- (2026-12-23) L'instantané envoyé à un invité révèle les ordres des autres sièges : à masquer au lot « tour en ligne ».
- (2026-12-23) Arbres jetables à retirer : `.wt-enligne`, `.wt-page`, `.wt-etal` ; anciens `.wt-7430/7431/7432/6463` à vérifier.

## 24 décembre, 1 h
- [x] Vente d'un butin porté par un franc-tireur : au profit de la bande (fait, chantier/5274).
- [ ] Francs-tireurs : un joueur qui quitte emporte son célèbre mort (il ne revient plus au monde ?) ; à trancher. Chercher un célèbre déjà engagé coûte la journée : à refuser d'avance.
- [ ] Solde sans carrière (ogre 5 CO, chevalier, Johann, Veskit 6 CO la semaine) : à vérifier au banc.
- [ ] Tests « deux joueurs cherchent Aenur au Havre » à étendre à la partie d'Anna quand le lot 2 est réuni (copie : scratchpad `ecarts/test-anna-marc.ts`).
- [ ] #5215 : tracer D6, exposition Modérée de l'éclat porté, valeurs d'adaptation (cours 100/60/45/40, vainqueur +10, prime 4/10 semaines, Bertha jamais chef, Aenur part après une bataille, Johann Difficile).

## 24 décembre, 13 h 40
- Équilibre : la campagne se gagne aussi en tête à Mittherbst (semaine 24) ; monde sans joueur, graine 1, renforts complets : les huit bandes vivent, 1 à 6 lieux, têtes Eshin 6, Possédés 5. Garder `renforts: liste.length` (le joueur peut lui aussi tout remplacer en une semaine). À refaire sur l'arbre réuni : graines 2 à 4, puis pression humaine.

## 24 décembre, 17 h 30 (état réel)
Soldé par les commits `6acbd4ea19` et la réunion : modale spectatrice, `ouverture.ambiance`, durée de partition, `attitude` de La Fosse, traits sans catalogue, sauvegarde d'échéance commune, feuille ramassée, graine 12, quitter, soldes sans carrière, onze étals, nom d'un lieu sous le panneau (`basDegage`), recherche d'Aenur à deux (drapeaux par bande).
Reste : rendu Godot (motifs, décors, terrains, étal), GLB de l'étal en Release, combat de rue perdu dès le Round 2 à 4 (7 sur 48), graines 3 et 4 du monde, traces dans `.claude/soldes/5215.md`, recettes 15 contre 15 lentes, ménage (arbres, scratchpad, PR privée n° 1).
- (24/12, réunion de main) Meneur de la bande et rang au départ (Devant / Derrière) : l'ancienne page les offrait, la page de campagne pas encore. À rendre au joueur (verbes `designerLeMeneur`, `affecterAuRang`, textes `exploration.mene/mener`, `formation.*`).
- (24/12) Graine du test « une bataille rendue au monde paie… » à remesurer après chaque réunion qui déplace les dés.

- 2026-12-26 : #7863 fusionnée (lot 55, 29f75710d0), en ligne https://myedo.github.io/game/malepierre/. AUCUN ticket fermé : la deuxième PR porte les soldes de #5274, #5215, #5325, #6356, #6357, #6358, #6359, #7875 (lire scripts/ops/fermer-depuis-main.mjs pour la forme). Relay : server/ inchangé, aucun déploiement à faire. #7710 (renseignement.ts, garnisons) est au tronc : l'éclaireur doit s'y accorder.
- Camps (rendu 2026-12-26) : métadonnées de `hostLine` (worldmap.ts) et `projet.ts:91` citent `src/ui/editor/…` disparu ; hospice du Havre nu ; Porte Sud 4 figures sur 5 ; fil d'un invité seulement à son premier pas ; journal de la carte non filtré pour l'hôte ; Lustrie : « Renforcer la garde » sans tenancier absent du pied ; libellé « Partir pour Tour de l'Horloge » sans article.

- 2026-12-26, 12 h 30 : la 2e PR ferme #5274, #5215, #5325, #6356 à #6360 par un commit de soldes « (corrige #N, …) ». Restent à l'épique : #7875 (3e PR), #7891 (magie), #5217 (ruines à étages, à reprendre : bloqué par #4106 et #4127, à vérifier).
- (26 déc., recette du duel, 1280×720) Fenêtre de jet en bataille : le bouton « Continuer » / « Appliquer » n'est pas centré sous le jet ; au Tableau des Oups !, la dernière ligne (« Arme simple 1 Dégât ») est coupée par le bas. Sans doute la pièce commune `#jet` : à voir avec les écrans de la 3e PR.
- Camps (26 déc.) : les orques passent un Test d'Animosité à chaque entrée dans LEUR camp (LDB 21 l.19 dit « chaque fois que vous rencontrez ») ; les gens du camp comptent comme la bande.
- Camps (26 déc.) : quartier perdu, la porte du camp se ferme jusqu'à la reprise et rien ne le dit au joueur.
- Baquet de trempe : le dessin 2D est refait ; le volume rond et le modèle Godot refait attendent un versement à la Release (`npm run godot:transfert`, pousse une branche `transfert/…`). Tout est dans `/mnt/project-files/malepierre/wip/baquet-3d/`.
- Les huit écarts relevés à la relecture de la fiche et de la bande (26 déc., 20 h 55) sont chez l'agent des écrans.
- Bandes de l'IA : leurs recrues ne touchent aucune solde (`piloteDesCompagnies.ts:144`, seuls les francs-tireurs sont à gages) alors que celles du joueur en touchent une. À trancher avec #5217 (équilibre), mesure à l'appui.
