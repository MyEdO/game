---
name: adapter-une-campagne
description: À utiliser pour adapter une campagne publiée en jeu (dossier de chapitre, table simulée, porte de goût) ou reprendre L'Ennemi Intérieur.
---
<!-- GENERATED: agents:sync; source=.claude/skills/adapter-une-campagne/SKILL.md -->

# Adapter une campagne publiée

La méthode fait foi dans le commentaire de pilotage de l'épique #665 (« ÉPIQUE campagne:EDO — « L'Ennemi
dans l'Ombre » jouable bout-en-bout (Tome 1 + Compagnon) ») :
https://github.com/MyEdO/game/issues/665#issuecomment-5849927764. Cette skill la ROUTE vers ses outils.

## But et répartition

- But : un jeu PLAISANT qui garde l'ESPRIT de la campagne — enquête et interaction plutôt que massacre,
  humour noir « grim & perilous », réseau de PNJ cohérent, l'ennemi est à l'intérieur — et des choix aux
  conséquences visibles.
- Les agents mesurent la fidélité, la couverture et les frictions. Seul l'utilisateur juge le plaisir,
  manette en main : aucun agent ne tranche le goût.

## Arbitrages portés par ce skill

Chaque consigne ci-dessous et dans la charte nomme la fiche qui garde le verbatim de son arbitrage ; une fiche
ne se lit que pour remettre cet arbitrage en cause.

- `user-doctrine-adaptation-livre-vers-jeu-regime-propre` : l'état de l'art des adaptations de module papier en
  CRPG est fait (grounding du pilotage) ; le découpage chapitre par chapitre (le média de chaque beat) se valide en
  goût à la porte de chaque acte, et aucune décision de contenu ne remonte à l'utilisateur hors de ces portes.
- `user-doctrine-adaptation-libre-imperatifs-du-livre` : les impératifs du livre sont des invariants, le
  reste se conçoit, tagué `maison`. Ce que le livre marque optionnel, le porteur du chapitre le tranche et
  consigne sa raison au ticket, sans question à l'utilisateur. La latitude porte sur le contenu narratif : les
  règles de jeu restent RAW (AGENTS.md règle 1), et la trame des cinq tomes (les états lus par le Tome 5) est
  intouchable.
- `user-doctrine-regle-5-campagne-repliques-et-narration-maison` : réplique absente du livre maison ;
  description destinée au MJ reformulée en texte lu à l'écran, même quand le livre la porte ; tout texte
  maison passe devant un juge esprit (étape 8) ; documents et règles verbatim.
- `user-doctrine-lecture-vo-campagne-pour-comprendre` : tomes, compagnons, journaux de dev VO et
  `Enemy Within Supplementary` (choix révisable, pas l'arbitrage) se lisent pour comprendre ; les sept `*.fr.md` du tome 5 et de son compagnon
  sont des traductions DeepL de l'utilisateur, ni VF publiée ni arbitrées.
- `user-doctrine-campagne-jamais-generee-par-script` : le paquet est manuscrit.
- `user-doctrine-cadence-portes-de-gout-une-par-acte` : une porte de goût par acte (arbitrage 3 du
  pilotage ci-dessus).

## Charte d'adaptation

Tirée des réponses de l'utilisateur au pilotage de #665 (issuecomment-5849927764), dont les fiches
ci-dessus gardent le verbatim. Elle ne se re-demande pas : une question qu'elle tranche ne monte à aucune porte.

- **Piliers de plaisir.** Le jeu doit être plaisant et respecter l’esprit du JDR et de la campagne (fiche `user-doctrine-adaptation-livre-vers-jeu-regime-propre`). La référence est le CRPG adapté d'un module papier : réactivité (chaque geste rend un
  retour visible), densité (chaque lieu offre quelque chose à faire ou à apprendre), et la réponse du
  genre quand le livre ne dit rien.
- **Politique de média.** Chaque beat reçoit un média : scène jouée, dialogue, interlude, résumé, coupé. Le
  découpage d'un acte se valide à sa porte : la séance groupe le jeu de la tranche livrée, la validation du découpage de l’acte suivant et les exceptions (fiche `user-doctrine-cadence-portes-de-gout-une-par-acte`). Les textes
  suivent la règle 5 de campagne (fiche `user-doctrine-regle-5-campagne-repliques-et-narration-maison`).
- **Points au MJ.** Les éléments importants, indices et impératifs du livre cadrent le travail d’adaptation (fiche `user-doctrine-adaptation-libre-imperatifs-du-livre`).
  Trois familles :
  - les **impératifs** du livre (éléments importants, indices, « doivent absolument ») sont des
    INVARIANTS, cités au `Source/` et implémentés ;
  - une **règle de jeu** laissée au MJ reçoit un arbitrage EXPLICITE (AGENTS.md règle 7) : donnée maison
    éditable, ou choix du joueur, avec la cérémonie du credo (verbatim et date au ticket) ;
  - le **reste narratif** se conçoit comme un MJ, en puisant dans les compagnons (fiche `user-doctrine-adaptation-libre-imperatifs-du-livre`), et chaque ajout est tagué `maison`.
- **Budget d'art.** Aucune vague d’art sans demande (skill `creer-un-personnage-3d`). C'est un
  défaut : l'utilisateur le lève quand il le veut.

## Les étapes et leurs outils

0. **Cadre** — doctrines consignées ; skill `creer-une-campagne` ; la charte d'adaptation ci-dessus.
1. **Ré-ancrage de l'épique** — tri des tickets ouverts du label de campagne, commentaire de pilotage ;
   ni code ni salve de tickets.
2. **Trame des cinq tomes, avant tout chapitre** — fils transversaux, états et compteurs de campagne lus
   en aval, chapitre propriétaire de chaque état ; déclarés DANS le paquet de campagne.
3. **Dossier de chapitre** — la moitié LIVRE, en donnée commitée : la fiche `projets/jeu-de-role/dossiers/<ABBR>/<NN>.json`,
   au schéma unique `ficheDeDossier` (`src/data/schemas/source/dossier.ts`).
   - Lecture : workflow `dossier-de-chapitre`, args projetés par
     `node scripts/raw/workflow-args.mjs dossier-de-chapitre <ABBR> <NN> --fichiers <NN>[-<NN>] --worktree <abs> --date <AAAA-MM-JJ> [--compagnons <ABBR>-<NN>,…]`
     (fichiers du chapitre, tête de l'arbre lu, familles, formes et définitions d'entrée de la fiche).
     Tout agent lit par Read/Grep et exécute par `ctx_shell` (poste) ou Bash, chemins absolus sous l'arbre, une commande simple
     par appel, un seul appel par message, et n'écrit aucun fichier. Lentilles parallèles au `Source/` — impératifs, beats, points au MJ,
     indices, secrets et DÉCLENCHEURS (événements à l'initiative d'un PNJ ou du monde) ; PNJ, lieux,
     textes ; tests, rencontres, durée et difficulté, récompenses, états ; matière des compagnons si
     fournis. Le script pose chaque id, `<préfixe><rang>`.
   - Complétude : un juge relit le chapitre et rend ses corrections — oubli, réf fausse, contenu faux
     (tout attribut de l'entrée hors réf, classement compris) —, chacune visée par famille et id, que le
     schéma du juge restreint aux ids de la fiche et à la forme de chaque attribut. Le script les APPLIQUE :
     la fiche rendue est la fiche CORRIGÉE, `corrections` en est la trace. Un rendu qui corrige deux fois
     la même cible est renvoyé au juge (prompt, sortie fautive, anomalies), 2 fois au plus ; restée, la
     seconde correction ne s'applique pas et `anomaliesDeCorrection` la nomme.
   - Verdicts : dérivés de `trous`, une liste par espèce, chaque agent sans rendu avec sa cause.
     `DOSSIER` (toutes vides) ; sinon la première espèce trouée le nomme — `LECTURE INCOMPLÈTE`
     (`lentillesSansRendu`), `DOSSIER SANS COMPLÉTUDE` (`completudeSansRendu`), `CORRECTIONS
     INAPPLICABLES` (`anomaliesDeCorrection`). `ARRÊT` : argument manquant. Un verdict autre que
     `DOSSIER` se refait.
   - Fiche : `node scripts/raw/workflow-args.mjs ecrire-fiche <rendu.json>` écrit la fiche d'un run au
     verdict `DOSSIER`, validée par le schéma et les gardes du chargeur (`chargerDossiers`), et refuse
     tout autre run : personne n'écrit ce JSON à la main. Puis `npm run test:raw` (gardes des fiches et des
     réfs citées), et commit de la fiche.
   - État des lieux : dans l'éditeur, chaque élément du paquet de campagne pose `couvre` (les entrées de
     fiche qu'il couvre, `<ABBR>-<NN>#<id>`), et le narratif tient `ecartes` (une entrée écartée, avec son
     motif : adaptation libre, jamais une dette). L'état couvert / écarté / non couvert se lit sur la
     sortie standard de `npm run jeu-de-role:docs`.
4. **Table papier simulée** (chapitres à forte ambiguïté ; Tome 1 : 1, 2, 6, 8) — workflow
   `table-simulee`, APRÈS le dossier, qu'elle consomme : args
   `{ livre, chapitre, fichiers, dossier, typeDePointAuMJ, seed, maxEchanges?, personas?, worktree, date }`
   projetés par
   `node scripts/raw/workflow-args.mjs table-simulee <ABBR> <NN> --worktree <abs> --date <AAAA-MM-JJ> --seed <graine>`
   (`--max-echanges`, `--personas` facultatifs) : `dossier` = l'objet de la fiche commitée du chapitre,
   chargé et gardé par le lanceur ; sans fiche, le lanceur refuse. `typeDePointAuMJ` = la forme projetée
   du type d'un point au MJ : les catégories d'IMPRO en dérivent, plus `hors-livre`.
   `maxEchanges` absent = 3 échanges par beat du dossier (mesure #1993 : ≈2 par beat atteint) ; chaque
   échange coûte ≈ 5 agents (1 MJ + 4 joueurs). Explicite, il prime (entier ≥ 1, sinon `ARRÊT`).
   - Préparation : fiches des 4 PJ par un lecteur qui ignore le chapitre (un id de PJ vide ou en double
     = `ARRÊT`) ; sosie désigné sur le dossier et la liste des PJ — `motif` toujours renseigné (pourquoi ce
     PJ, ou pourquoi aucun), `ref` vide sans sosie ; la fiche du MJ est TIRÉE de la fiche commitée.
   - Partie : MJ agent (`mj-de-table`) qui cite le livre ou déclare IMPRO, résout chaque intention et rend
     le sort de chaque déclencheur en attente (joué, non échu, écarté), 4 joueurs cloisonnés à personas,
     dés tirés par le moteur (une commande simple par jet, par `ctx_shell` ou Bash, chemin absolu de l'outil). Le MJ ignore
     le plafond `maxEchanges` : `fin` = le chapitre est clos selon le livre. Un rendu du MJ à tirage hors
     suite ou à déclencheur non joué sans motif lui est renvoyé (prompt, sortie fautive, anomalies), 2 fois
     au plus.
   - Analyse : un juge (`juge-de-source`) reçoit le journal PROJETÉ — les sorties de la partie, ni l'état
     privé du MJ ni son classement de ses résolutions —, classe chaque intention et chaque déclencheur
     non joué ou écarté, sait si la partie s'est arrêtée au plafond, et relève chaque fuite de secret (narration du MJ qui révèle
     un secret du dossier sans indice trouvé qui y mène). Un test réussi sur une piste qu'aucun indice du
     dossier ne couvre n'est pas un indice trouvé : le secret qu'en tire la narration reste une fuite.
   - Schémas : toute sortie d'agent qui désigne un membre d'un ensemble fermé (PJ, déclencheur en
     attente, beat, persona, secret, échange, id du sosie, catégorie d'IMPRO selon la source) est contrainte
     par le schéma de son appel — `enum`, branche par cas, ou objet dont les clés sont exactement les
     membres qui doivent chacun recevoir une entrée ;
     le script ne re-vérifie pas ce que le schéma garantit, et ne redemande pas ce qu'il sait (la réf
     d'une fuite est celle de son secret au dossier).
   - Retour : `trous`, journal complet (anomalies de sosie, de tirage, de déclencheur ; `interrompue`,
     `plafondAtteint`), analyse (besoins `retenu`, fuites), déclencheurs non joués et écartés.
   - Verdicts : dérivés de `trous`, une liste par espèce, chaque agent sans rendu avec sa cause ; un agent
     qui échoue en partie ou à l'analyse ne coupe pas le run, en préparation (fiches des PJ, sosie) il
     l'ARRÊTE, sa cause aux `manques`. `SIGNAL` ou `THÉÂTRE` (les adverses n'ont pas
     joué : le run ne prouve rien) quand toutes sont vides ; sinon la première espèce trouée le nomme —
     `INTERROMPU` (MJ sans rendu, à tout échange), `PARTIE INCOMPLÈTE` (joueur sans rendu), `PARTIE ANOMALE`
     (sosie à id vide qui cite un passage, tirage hors suite ou déclencheur non joué sans motif restés
     après les renvois, fuite de secret), `SANS ANALYSE` (juge sans rendu). `ARRÊT` avant la partie.
5. **Maquette grise jouable** — briques existantes seules, sans art ni système neuf, jouée par
   l'utilisateur AVANT toute production ; les systèmes manquants s'ordonnent sur la friction mesurée.
6. **Porte G1** — une page, 10 décisions au plus : charte, découpage des premiers chapitres, maquette
   grise, budget visuel.
7. **Systèmes et cohérence** — tout système récurrent a son design jugé : un agent `juge` dépêché le
   juge, les cas des tomes suivants comme cas canoniques, et son rendu est cité au brief (skill
   `orchestrer-des-agents`) ; on ne construit que ce que le tome courant exige ; gardes :
   propriétaire unique d'un id, drapeau lu → producteur, réfs canoniques.
8. **Production par tranche verticale** — contenu posé à la main dans le paquet : skill
   `creer-une-campagne` ; cartes : skill `creer-une-map` ; créature ou PNJ neuf : skill
   `ajouter-une-donnee` (statbloc au bestiaire) ; rencontres à difficulté ciblée ; intégration.
   - Textes : répliques maison taguées, descriptions au MJ reformulées à l'écran, documents et règles
     verbatim.
   - Juge esprit : un `juge` (opus) par lot de textes maison, réplique comme narration reformulée ; il
     reçoit chaque texte, la réf du passage dont il dérive et le passage lu au `Source/`, et rend tient /
     ne tient pas avec motif. Un texte qui ne tient pas se réécrit.
9. **Parties en jeu** — recette dans la page du jeu, avec une preuve puis un parcours de joueur. Chaque intention
   de la table simulée se classe « offerte / refusée dans la fiction / porte fermée en silence (défaut) » ;
   sauvegarde-reprise aux frontières de beat ; coop ; retours en THÈMES.
10. **Porte d'acte** (arbitrage 3) — l'utilisateur joue la tranche, valide le découpage de l'acte suivant,
    tranche les exceptions ; son verdict se consigne verbatim avec sa date au ticket de la tranche.

## Règles de lecture

- Un dossier se relit au `Source/`, jamais au grounding d'un agent. Cas réel : un agent a affirmé que le
  sosie de Kastor n'était documenté qu'au Tome 2 ; il l'est au Tome 1, `EDO 14 l.29`.
- Une intention de table devient un BESOIN si deux personas DE LA TABLE l'ont eue, ou si le livre la
  prévoit.
  L'improvisation du MJ est matière de conception, taguée `maison`.
- Toute table porte ses deux personas adverses : saboteur et hors-cadre.
- La VO se lit pour comprendre (`user-doctrine-lecture-vo-campagne-pour-comprendre`). Un livre présent
  en VF se cite en VF (choix révisable, pas l'arbitrage). Une donnée de jeu n'en sort que mécanique et absente de la VF
  (`.claude/rules/donnees-catalogue.md`) ; le reste se tranche avec l'utilisateur au démarrage des
  tomes 4 et 5.

## Où vit quoi

- **État du chantier** : le dernier commentaire de pilotage de l'épique.
- **Dossiers de chapitre** : fiches commitées `projets/jeu-de-role/dossiers/<ABBR>/<NN>.json` ; leur état des lieux sur les
  paquets du jeu de rôle, la sortie standard de `npm run jeu-de-role:docs`.
- **Journaux de table, verdicts de goût** : commentaires de ticket.
- **Contenu** : le paquet de campagne manuscrit `projets/jeu-de-role/campagnes/<campagne>/<campagne>-projet.json`, états de
  campagne compris.

## Chapitre terminé

- Entrées de la fiche couvertes (`couvre`), ou écartées avec motif (`ecartes`) : aucune « non couverte » dans
  la sortie de `npm run jeu-de-role:docs`.
- Média de chaque beat décidé.
- Gardes et recette PREUVE vertes, console à 0 erreur.
- 0 porte fermée en silence ; 0 thème « m'aurait fait quitter ».
- Durée et difficulté dans la cible.
- Verdict de l'utilisateur consigné verbatim avec sa date au ticket de la tranche.

## Tome terminé

- Export de l'état du monde lu par le tome suivant.
