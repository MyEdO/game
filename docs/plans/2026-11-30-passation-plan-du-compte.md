# Passation du plan du compte Claude — 2026-11-30

Ticket: #5197

Ce document passe la suite du plan à un Claude d'un autre compte de Clément. Il ne voit ni le projet claude.ai d'origine, ni sa mémoire, ni ses fichiers partagés : tout ce qu'il lui faut est ici, aux tickets cités et dans le dépôt. GitHub est le seul canal commun (skill `se-coordonner-entre-comptes`).

Demande de Clément, 2026-11-30 : « Fourni moi un plan pour la suite en partant du faire que les 2 pr restant finissent intègre. La suite sera repris par un autre claude ».

La section « Passation » ci-dessous prime. Le plan du compte suit, recopié tel qu'il était tenu le 2026-11-30, colonnes « État » remises à jour à 15 h 30 UTC.

## Passation

### Point de départ

- **S2′** : #5410 (PR #5428) et #5411 (PR #5438) sont fusionnés et fermés. #5409 est en PR #5440, fusion automatique armée : le plan la suppose fusionnée. Vérifie-le avant tout ; si elle est sortie de la file, la mener au vert est ton premier geste.
- **Intermède 5e #5277** : la PR #5442 ne fusionne pas. Clément, 2026-11-30 : « On est à 100%, met le reste dans un wip et met à jour le ticket ». Le reste est sur la branche `chantier/5277` (PR #5442 en brouillon, en conflit avec `main`) ; ce qui manque est écrit au ticket.
- **Consigne du 2026-11-30** : aucun ticket neuf n'a été lancé jusqu'à cette passation. Elle tombe avec elle : tu suis l'ordre ci-dessous.
- Fusionnés le 2026-11-30, à retirer de toute attente : #5402 (lots A et B de #5274), #5425 (lot C1 de #5081), #5429 (#5079), #5431 et #5434 (#5075), #5422 (#5077), #5314 (#5302).

### Ordre conseillé

**1. Finir le commencé.** Chacun est une session neuve, menée jusqu'au solde sur `main`.

| Rang | Ticket | Reste | Débloque |
|---|---|---|---|
| 1a | #5277 intermède 5e | Merger `main` dans `chantier/5277`, finir le reste écrit au ticket (dont Dressage sur le chien du Ratier), passer #5442 en prête, fusion automatique | #5204 |
| 1b | #5251 bascule du roguelite (LA de #5199) | La moitié noyau est sur `main` (PR #5294). La bascule du roguelite sur une `SaveGame` n'est pas publiée ; la branche `chantier/5251-compagnies` n'a rien reçu depuis le 2026-11-29 à 19 h UTC | V3 lot B #5122, V4 #5213, V5 #5214, V6 #5222, donc la bataille de Malepierre #5203 |
| 1c | #5408 tenues de carrière et couvre-chefs | Cadré et jugé, aucun commit (pas de branche distante) | lot 2b de #5200 |
| 1d | #5200 lot 2b | Après #5408 | S3 #5220, L11 de #4903 |
| 1e | #5232 L2 (C4) | Design publié (PR #5376), L2 débloquée par #5405, non reprise. `valeurs.ts` attend #4932 (Codex, non tenu) | C3 #5235 au code |
| 1f | #5081 lot B (C5) | La PR #5429 de #5079 est fusionnée mais #5079 reste ouvert : relis son ticket avant de prendre le lot B | C6 #5068 |
| 1g | #4574 reste du lot 5 | Jets, puis combat et exploration | #5206 (Codex) |
| 1h | #5302 réserve d'une compagnie | La PR #5314 est fusionnée ; le ticket est ouvert et tenu. Prouve son DoD à `main` et solde-le, ou fais son reste | #5251 (« Débloque #5251 » au ticket) |
| 1i | #5274 (V7) | Lots A et B fusionnés ; reste la fouille après une bataille | après #5203 |

**2. Le chemin de Malepierre, second client.** #5222 (après #5251 et #5078 Codex) → #5203 et le reste de #5202 (coût d'une recrue) → #5204 (après #5277) → #5205. #5215 attend la conception de Clément.

**3. Les tickets non tenus que le plan attend.** #5223 bloque le lot C de #4907 (V10) ; #5210 bloque #5275 (V8). Tous deux sont libres : prends-les quand le rang 1 est bloqué. #5220 (S3) et #5068 (C6) suivent leurs blocages.

**4. La file de secours** du plan, en dessous.

### Parallélisme

Quatre couloirs tournent ensemble :

- **A** : #5277 → #5204.
- **B** : #5302 (solde) → #5251 → #5122 lot B, #5213, #5214 → #5222.
- **C** : #5408 → #5200 lot 2b → #5220.
- **D** : #5232 L2, #5081 lot B, #4574.

Croisements internes à sérialiser : #5251 et le lot 2b de #5200 touchent tous deux `projets/roguelite/src/jeu/expedition.ts` ; #5251 passe d'abord (ordre du § « Croisements » : #5199, puis #5200, puis #5206). Les croisements avec Codex sont au tableau du plan.

### CI et file de fusion

- #5041 : remesure de la file prévue mercredi 2026-12-02 (le ticket porte le protocole).
- #5416 reste ouvert, 7 tests du pont Godot sous surveillance (rouges intermittents au bord du délai de 15 s). Un rouge de ces tests en file se note au ticket.
- Runs longs (suite vitest entière, builds, plus de 10 minutes) : sur GitHub, en poussant la branche `chantier/<N>` et en lisant ses checks, pas dans le conteneur (choix de Clément sur carte, 2026-11-29).

### Décisions de Clément à respecter

Chacune vit au ticket ou à la fiche cités ; ne les rouvre pas.

- **Priorité** séparation, composition, verbes, roguelite premier client : verbatim en tête du plan, et au [commentaire de #5197](https://github.com/MyEdO/game/issues/5197#issuecomment-7240140485) pour la reprise d'un ticket en sommeil.
- **Malepierre** : titre, conception validée, déroute et régime d'interlude 5e (« 5e, toutes Blessures rendues ») : section « Ce qui attend l'utilisateur » du plan, liens aux commentaires de #5197, #5201, #5216, #5277.
- **Mordheim** sert de comparaison de concepts, jamais de source de règles (Clément, 2026-11-29 : « On compare 2 systèmes de jeu »).
- **S2′** : « Enrichir la donnée d'abord », carte du 2026-11-30, consignée sur #5200.
- **#4585 et #4411** en sommeil jusqu'à #5236 (« Les mettre en sommeil »).
- **La 3D est hors plan** (« Pardon ne gere pas la 3D », 2026-11-28).
- **Fable** : seulement pour les illustrations et les nouvelles primitives (Clément, 2026-11-29 : « N utilise plus Fable sauf pour les illustrations et nouvelles primitives pour le moment ») ; juges, conseillers et codeurs sur Opus ou plus léger. Fiches `user-doctrine-fable-reserve-au-design` et `user-passage-fable-derives-opus`.
- **Fini sans reste** : fiche `user-doctrine-fini-sans-reste`. Recette web suspendue : `user-doctrine-recette-web-suspendue-migration-godot`. Un WIP voisin s'édite : `user-doctrine-wip-voisin-s-edite`.
- **Gestes autonomes** : branche, PR, mise au vert, fusion automatique. **Attend Clément** : production, push direct ou forcé sur `main`, suppression, message hors du dépôt, choix d'objectif que rien ne tranche.

### Champs « Tenu par » au 2026-11-30, 15 h 30 UTC

Relevé par l'appel du skill `se-coordonner-entre-comptes` (tickets ouverts dont `Statut` vaut `En cours`).

**Tenus par le projet claude.ai qui passe la main : à reprendre.** Clément confie leur suite (verbatim ci-dessus). Écris ta signature dans `Tenu par` et laisse au ticket un **Courrier** qui cite cette passation.

| Ticket | Branche inscrite | Geste |
|---|---|---|
| #5409 | `chantier/5409-armes-des-creatures` | Vérifier la fusion de #5440 et le solde ; vider s'il est fermé |
| #5408 | `chantier/5408-tenues` (absente au dépôt) | Reprendre (rang 1c) |
| #5200 | `chantier/5200-combat-commun` | Reprendre (rang 1d) |
| #5277 | `chantier/5277` | Reprendre (rang 1a) |
| #5251 | `chantier/5251-compagnies` | Reprendre (rang 1b) |
| #5302 | `chantier/5302-reserve` | Solder (rang 1h) |
| #5081 | `chantier/5081` | Reprendre (rang 1f) |
| #5041 | `chantier/5041` | Reprendre mercredi 2026-12-02 |
| #5274 | `chantier/5274` | Reprendre après #5203 (rang 1i) |
| #4574 | `chantier/4574-journal` | Reprendre (rang 1g) |
| #3173 | `chantier/3173` | 3D hors plan : vider `Statut` et `Tenu par` |

**En sommeil, tenus par d'anciennes sessions** : #4127, #4115, #4112, #4005 (file de secours, reprenables selon la règle 3 du plan) ; #4066 et #3945 (poste de Clément seulement).

**Ne pas toucher sans Courrier au ticket** : Codex tient #5079, #5077, #5075, #865, #4314. D'autres projets tiennent #4843, #4804, #4002, #3842. La 3D (#4413, #4379, #4351, #3280) est hors plan : ne la reprends pas, et ne supprime pas la branche de #3280.

---

## Plan du compte (recopié le 2026-11-30)

Texte du plan tenu depuis le 2026-11-28. « Tu » y désigne l'orchestrateur du compte Claude, désormais toi.

Tu es l'orchestrateur de ce compte sur le dépôt `MyEdO/game`. Ce plan te donne une file de tickets pour plusieurs jours. Un autre compte, Codex, suit son propre plan en parallèle. Les fichiers que vos deux files partagent sont **ordonnés** dans le § « Croisements » : respecte cet ordre.

### La priorité (décision de l'utilisateur, 2026-11-28)

> « Il faut privilégié ce qui va permettre aux projets de réellement exister (séparation entre jeu, hote, noyau) et les outils pour 'exprimer (limiter le contenu récupéré, pouvoir ajouter le leur), en plus des verbes manquant pour etre autonome sans devoir hacker l'outil. » Puis : « Premier client ? Le roguelite est aussi completement concerné ».

Dans l'ordre :

1. **La séparation** entre jeu, hôte et noyau.
2. **La composition** : un projet limite le contenu qu'il reprend, et ajoute le sien.
3. **Les verbes manquants** : ce qu'un projet doit pouvoir faire par la porte, sans contourner l'outil.

Le **roguelite** est le premier client de chacun de ces chantiers ; le jeu de bandes (#5197) est le second. Chaque capacité migre le roguelite dans le même chantier.

### Ce qui attend l'utilisateur (à lui rappeler au ticket, sans t'y bloquer)

- La validation de la conception du jeu de bandes (#5201), avec la cérémonie d'arbitrage de la déroute d'une bande. Conception écrite le 2026-11-29 ([commentaire de #5201](https://github.com/MyEdO/game/issues/5201#issuecomment-7261300035)), déroute jugée contre le `Source/` ; cartes posées à Clément le même jour ; **régime d'interlude tranché : 5e** (« 5e, toutes Blessures rendues », [commentaire de #5277](https://github.com/MyEdO/game/issues/5277#issuecomment-7261679762)), donc **#5277 bloque #5204** et passe sur le chemin de la V1 ; **déroute tranchée** (« Celle des scénarios, Test simple », [cérémonie au commentaire de #5201](https://github.com/MyEdO/game/issues/5201#issuecomment-7261689202)), implémentée au commun dans #5222 (V6), qui débloque donc #5203 ; **conception validée** le même jour (« Je valide la v2, pas besoin d'une version intermédiaire », [commentaire de #5201](https://github.com/MyEdO/game/issues/5201#issuecomment-7261711197)) : plus de V1 publiée, ses tickets restent des étapes vers #5215 ; fin de partie et équilibrage passent à #5215. Reste à l'utilisateur : la conception de la campagne (#5215), fil « Préparer tes validations en attente ».
- **Titre tranché le 2026-11-29 : « Malepierre »** ([commentaire de #5197](https://github.com/MyEdO/game/issues/5197#issuecomment-7261671042)) ; le dossier `projets/malepierre/` est né par #5201 (PR #5353), et le label est renommé `projet:malepierre` (Clément, 2026-11-29 : « C'est rénommé »). **Espèces propres validées** le même jour (« Les six proposées » : skaven, orc, gobelin, gor, ungor, goule ; [commentaire de #5216](https://github.com/MyEdO/game/issues/5216#issuecomment-7261680465)).
- ~~#4585 et #4411~~ : **en sommeil jusqu'à #5236** (choix de Clément sur carte, 2026-11-29 : « Les mettre en sommeil ») ; `Statut` et `Tenu par` vidés, verbatim aux deux tickets.

### Avant tout

1. **Lis le cadre.** Lis `.claude/credo.md`, `AGENTS.md`, puis l'épique [#5197](https://github.com/MyEdO/game/issues/5197) en entier, corps et commentaires. Sa **règle de chantier** s'applique à tous tes tickets :
   - un projet n'a que la `SaveGame` comme état durable, et zéro ouverture dans `COUCHES` ;
   - une capacité qui naît au noyau migre tous ses consommateurs et supprime leur copie **dans le même chantier** : inventaire `git grep` collé au ticket, sonde vide au DoD. Aucun lot ne fusionne la capacité sans sa migration ;
   - une mécanique part d'un système du moteur ou des livres ; le projet n'apporte que son contenu ;
   - l'interface se compose des primitives et gabarits existants, même non validés. Fable ne crée que les primitives (fiche `user-doctrine-fable-reserve-au-design`).
2. **Un ticket = une session neuve, menée de bout en bout** : prise du ticket, design jugé si demandé, code, preuves, publication par `npm run ops:publier -- --detache`, solde sur `main` après CI verte. Skills : `se-coordonner-entre-comptes` pour prendre le ticket, `orchestrer-des-agents` pour le travail. Jamais `gh issue close`.
3. **Prendre un ticket** : lis ses champs `Statut` et `Tenu par`.
   - Libre : écris-les à ta signature et ta branche `chantier/<N>…`, puis relis-les.
   - Tenu par un autre fil : reprends-le seulement s'il est **en sommeil**, au sens de la décision de l'utilisateur consignée le 2026-11-28 ([commentaire de #5197](https://github.com/MyEdO/game/issues/5197#issuecomment-7240140485)). Le dernier commit de la branche de `Tenu par`, la dernière activité de sa PR et le dernier commentaire du ticket datent alors tous de plus d'un jour ; ne te fie jamais à `updated_at`. Écris `Tenu par` et laisse au ticket un **Courrier** qui cite ce commentaire. Sinon, écris-lui un Courrier et passe au suivant.
4. **Bloqué, passe au suivant.** Un ticket qui attend un autre ticket, une fusion ou l'utilisateur ne t'immobilise pas : pose l'état au ticket et prends le suivant de ta file.
5. **Remesure avant d'agir.** Les numéros de ligne de ce plan datent du 2026-11-28 ; `main` a avancé depuis. Relis chaque site cité à `origin/main` avant de t'y fier.
6. **Si une publication tombe sur « GitHub GraphQL is not available »** à l'étape file, mets la PR en file par `gh api -X PUT repos/MyEdO/game/pulls/<n>/ccr/auto_merge` (défaut ouvert : #5234, au compte Codex).


### Ta file, dans l'ordre

Quatre couloirs peuvent tourner en parallèle si tu ouvres plusieurs sessions :
- **S** : la séparation ;
- **C** : la composition ;
- **V** : les verbes ;
- **H** : le harnais.

Leurs fichiers communs sont ordonnés dans la colonne « Bloqué par » et dans le § « Croisements ».

**Tes trois premières sessions : C2 (#5070, l'étape D d'abord), C3 (#5235) et le design de V1 (#5199).** Le compte Codex en attend une partie de ses familles du catalogue, ainsi que #5076 et #5075 : ne les fais pas passer derrière le couloir S.

#### Couloir S — la séparation entre jeu, hôte et noyau

| # | Ticket | État (2026-11-30) | Pourquoi | Bloqué par | Zone |
|---|---|---|---|---|---|
| S1 | [#5005](https://github.com/MyEdO/game/issues/5005) Le jeu de rôle ne lit le noyau que par sa porte | **Fait** : PR #5299 fusionnée, ticket fermé le 2026-11-29 | Ouverture `noyau: 5005` de la ligne `jeu-de-role`. Passe avant #5006 et #5007 (Codex), qui partagent six de ses fichiers (§ « Croisements ») | — | `projets/jeu-de-role/`, `src/noyau/index.ts` |
| S2 | [#5200](https://github.com/MyEdO/game/issues/5200) L8 : le combat commun et `pions` en `auto`, roguelite migré ; **absorbe #4904** | **En cours** : lots 1 et 2a fusionnés (PR #5401, #5406) ; le lot 2b attend S2′ | Le combat et son affichage sortent du roguelite. Lis les commentaires « carte tactique » et « Absorbe #4904 » ; la ligne `COUCHES` de `pions` s'écrit dans la forme de #5198 | #5098 (Codex) ; fusion de V3b-2 ; #5198 (Codex) pour la ligne `pions` | `src/hote/rencontre.ts`, `hotes/pions/` (il le crée), `projets/roguelite/src` (`cour.ts`, `figures.ts`, `noyau/combat.ts`, `jeu/expedition.ts`), `couches.mjs` |
| S2′ | Prérequis du lot 2b de #5200 : [#5408](https://github.com/MyEdO/game/issues/5408) tenues de carrière et couvre-chefs, [#5409](https://github.com/MyEdO/game/issues/5409) armes des créatures, [#5410](https://github.com/MyEdO/game/issues/5410) forme des bêtes dans la projection, [#5411](https://github.com/MyEdO/game/issues/5411) couleurs des races | **En cours** : #5410 (PR #5428) et #5411 (PR #5438) fusionnés ; #5409 en PR #5440, en file de fusion ; #5408 cadré et jugé, aucun commit | Les figurines de `pions` se dessinent depuis l'apparence commune. Clément a choisi de compléter la donnée d'abord (« Enrichir la donnée d'abord », carte du 2026-11-30, consignée sur #5200). Ils sont menés dans le fil de S2, et #5200 ne se rend qu'avec son lot 2b | — (#5408 recoupe les fils 3D #2972, #3086, #3116, libres le 2026-11-30) | `src/data/garde-robe.json`, `creatures.json`, `raceAppearance.json`, `planDeBestiaire.json`, `src/noyau/apparence/`, `src/hote/projection.ts` |
| S3 | [#5220](https://github.com/MyEdO/game/issues/5220) L7 : un seul kit d'interface, roguelite migré | **Bloqué** par #5200 ; pas commencé | Kit tiré des primitives et des gabarits existants, même non validés. **Le kit commun est l'union des composants du roguelite et des maquettes du jeu de rôle**, placé hors de `hotes/godot/`. Un concept présent des deux côtés devient une seule primitive, choisie par Fable, sans retour écran par écran, et le choix s'écrit au ticket. Une planche du kit remplace ces retours. Ni Godot ni les maquettes ne sont modifiés ; leur migration est #5236, non prioritaire (décisions du 2026-11-28, commentaires de #5220). DoD : une primitive modifiée dans un seul fichier se voit sur le roguelite et sur `pions` | #5200 | `projets/roguelite/src/kit.ts` et `ui/`, la place neutre du kit commun, `hotes/pions/` |
| S4 | [#5233](https://github.com/MyEdO/game/issues/5233) L9 : créer un projet par le geste outillé | **Fait** : PR #5312 fusionnée, ticket fermé le 2026-11-29 (Malepierre né par PR #5353) | Un projet neuf naît sans structure parallèle | #5198 (Codex) | `scripts/`, `projets/`, `couches.mjs` |
| S5 | [#4574](https://github.com/MyEdO/game/issues/4574) étapes 3b et 3c : les faits en liste unique, `Applique = EntreeDuJournal[]`, `texteDuFait` à l'hôte | **Fait** pour 3b et 3c : PR #5356 et #5383 fusionnées le 2026-11-30. Le ticket reste ouvert : le reste du lot 5 (jets, puis combat et exploration) n'est pas commencé | Le noyau projette des données et l'hôte rédige. #5206 (Codex) l'attend. Fais juger d'abord les quatre questions de forme du commentaire 7239384377 | — | `src/engine/journal.ts`, `faits.ts`, `conditions.ts`, `src/hote/journal.ts` |
| S6 | Le reste de #4903 : L10 (l'Atelier des PNJ sous `projets/atelier-pnj/`, depuis la branche de #3633) et L11 (une rencontre de l'atelier par la capacité commune de combat) | **Pas commencé** : aucun ticket ouvert pour L10 ni L11 ; L11 bloqué par #5200 | Ces lots n'ont pas de ticket : ouvre-les sous #4903 avant de les prendre (plan `docs/plans/2026-11-24-restructuration-multi-projets.md`, l.470-471) | L11 : #5200 | `projets/atelier-pnj/` |

#### Couloir C — la composition : limiter le contenu repris, ajouter le sien

| # | Ticket | État (2026-11-30) | Pourquoi | Bloqué par | Zone |
|---|---|---|---|---|---|
| C1 | [#5063](https://github.com/MyEdO/game/issues/5063) et [#5069](https://github.com/MyEdO/game/issues/5069) : le design accepté et le socle | **Fait** : PR #5331 fusionnée, #5063 et #5069 fermés le 2026-11-29 | Ils sont livrés au code pour l'essentiel : `composer`, `catalogueDeTest`, `Partie.recomposer`, lots S1 à S4. Prouve chaque case de leur DoD à `main`, puis solde-les ou fais leur reste. Ils ne bloquent plus les familles | — | `src/data/schemas/catalogue/`, `src/noyau/partie.ts` |
| C2 | [#5070](https://github.com/MyEdO/game/issues/5070) le reste de la grammaire : l'étape D (`porteLeMarqueur(…, cat)`, `refusDeSpec`, `entreeOuverte`, la mort de `lireLEspace` et `idsVivants`), le lot C (collision d'id narratif), puis l'étape E (le fossile 8, `parserSousCatalogue`, `schemas` qui n'importe plus `data`) | **Fait** : étapes D, C et E fusionnées (dernières PR #5253, #5254, #5259 ; #5344 côté Codex), ticket fermé le 2026-11-29 | Débloque #5072, #5075, #5076 et #5079 (Codex). L'étape E ferme les imports `grammaire/valeurs.ts:16` (`apparencesObjets`) et `:60` (`saisons`) avant #5075 et #5077 | pour l'étape E : `couches.mjs`, après #5198 | `src/data/schemas/`, `src/data/index.ts`, `src/noyau/narratifEdit.ts`, `sceneEdit.ts`, `edition/session.ts` |
| C3 | [#5235](https://github.com/MyEdO/game/issues/5235) le schéma de composition : retenir un livre, retenir ou exclure un élément, modifier une entrée en place | **Design fait** : jugé, décisions de Clément du 2026-11-29 au ticket ; son code passe par #5232. Ticket ouvert, non tenu | « limiter le contenu récupéré ». C'est le porteur des gestes P3 et des refus P4 | — | `src/data/schemas/catalogue/` |
| C4 | [#5232](https://github.com/MyEdO/game/issues/5232) Premier client : le roguelite compose son catalogue, et `valeurs.ts` ne garde rien de ce qui touche au noyau | **Commencé, à l'arrêt** : design jugé et publié (PR #5376) ; L2 débloquée par la fusion de #5405 le 2026-11-30, non reprise ; non tenu. #4932 (Codex, non tenu) bloque toujours `valeurs.ts` | Commence par vérifier quelle famille porte « la famille d'armes » (#5075 ou #5078), puis écris-le au ticket | #5235 ; #4932 (Codex) pour `valeurs.ts` | `projets/roguelite/src/jeu/valeurs.ts`, `.claude/rules/roguelite.md` |
| C5 | [#5081](https://github.com/MyEdO/game/issues/5081) Le Compendium et les hôtes : un atelier pur, l'hôte compose et recompose | **En cours** : lots A et C1 fusionnés (PR #5405, #5425) ; lot B attend #5079 (Codex : PR #5429 fusionnée, ticket encore ouvert) | Le Compendium édite la composition et le contenu d'un projet | #5079 (Codex) ; après #5124, #5123 et #5118 (Codex) sur `projets/roguelite/src/noyau` | Compendium, hôtes, la ligne `hote` de `couches.mjs` |
| C6 | [#5068](https://github.com/MyEdO/game/issues/5068) La bascule : `COUCHES` ferme `data` au moteur, au noyau et aux scènes | **Bloqué** par les familles (#5072, #5073, #5075 à #5080) et #5081 ; pas commencé | Ferme la classe. Après elle, #5007 (Codex) retire la clé `data` de la ligne `jeu-de-role` | toutes les familles, #5080 (Codex) et #5081 | `couches.mjs`, les lecteurs restants |
| C7 | [#5218](https://github.com/MyEdO/game/issues/5218) Le livre d'un projet : un projet ajoute son propre contenu aux schémas de la base | **Bloqué** par #5235 et #5068 ; pas commencé | « pouvoir ajouter le leur » | #5235, #5068 | `src/data/schemas/`, composition |

#### Couloir V — les verbes manquants (roguelite migré dans chaque chantier)

| # | Ticket | État (2026-11-30) | Pourquoi | Bloqué par | Zone |
|---|---|---|---|---|---|
| V1 | [#5199](https://github.com/MyEdO/game/issues/5199) Compagnies de 5 à 15, camp adverse fait de héros, roguelite migré sur une `SaveGame` | **En cours** : design jugé ; L1 #5250 et LB #5252 faits (PR #5357) ; LA #5251 en cours : moitié noyau fusionnée (PR #5294), bascule du roguelite non publiée (branche sans commit depuis le 2026-11-29 à 19 h UTC) | La première session rend le design jugé et ouvre ses lots en sous-tickets. Le design fixe la forme de la bourse (monnaie par héros) et **désigne le chantier qui retire `Etat.or` et `payer`**, puis l'écrit à #5199 et à #5219 (commentaire « Ordre avec #5219 »). Formes à reprendre : hommes de main (`LDB 75`), gages de MDG. Passe avant #5072 et #5076 (Codex), qui partagent les sites de `PARTY_MAX` | design jugé | `src/noyau` (roster, `partyFlow`, `sieges`, `monde/seating.ts`, `sceneEdit.ts`, `monde/encounterAuthoring.ts`), `src/hote/roster.ts`, `src/hote/editeur.ts`, `projets/roguelite/src/jeu` |
| V2 | [#5219](https://github.com/MyEdO/game/issues/5219) Acheter et vendre hors scène par la bourse d'un héros, avec la migration des boutiques du roguelite (#5207 s'y solde) | **Fait** : PR #5285 fusionnée, ticket fermé le 2026-11-29 | Lis le commentaire « Correction du périmètre » : environ 17 sites de `payFromGroup`, dont `medicFlow.ts:198` et `restFlow.ts:826` (avant #5073) et `seaVoyageFlow.ts:2645` (après #4111) | design de #5199 ; fusion de #5178 ; #4111 (Codex) | `src/noyau/merchantFlow.ts`, `bourseFlow.ts`, sites de `payFromGroup`, `projets/roguelite/src/jeu/boutiques.ts` |
| V3 | [#5122](https://github.com/MyEdO/game/issues/5122) le lot C (= [#5166](https://github.com/MyEdO/game/issues/5166)), puis le lot B (roguelite) | Lot A **fait** (PR #5178) ; lot C = #5166 **fait** (PR #5335, #5351) ; lot B **bloqué** par #5251 | Le lot B se rejuge après #5199 (commentaire du 2026-11-28) et remesure #4963. Il retire `soins.ts:29-32` et `index.ts:17` (`purgerEtats`) des imports du moteur du roguelite (#4932) | fusion de #5178 ; pour le lot B : #5199 | `src/noyau/medicFlow.ts`, `acteDeSoin.ts`, `projets/roguelite/src/noyau/soins.ts`, `index.ts`, `jeu/soins.ts`, `ui/services.ts` |
| V4 | [#5213](https://github.com/MyEdO/game/issues/5213) Un objectif se solde par une Condition, et les quêtes du roguelite migrent | **Bloqué** par #5251 ; pas commencé | Le roguelite ne recode plus son suivi | #5199 | `src/noyau/etat.ts`, `projets/roguelite/src/jeu/quete.ts` |
| V5 | [#5214](https://github.com/MyEdO/game/issues/5214) Une compagnie de l'IA hors combat, et le plan d'achats du roguelite migre | **Bloqué** par #5199 ; pas commencé | Le blocage par #5205 est levé (commentaire du 2026-11-28). Les ordres de campagne forment un lot à part, après #5221 | #5199 | `src/noyau`, `projets/roguelite/src/noyau/carriere.ts`, `jeu/carrieres.ts` |
| V6 | [#5222](https://github.com/MyEdO/game/issues/5222) Les mercenaires de `LDB 75 l.5-7` : gages, danger, fuite | **Bloqué** par #5199, puis #5077 et #5078 (Codex) ; pas commencé (l'Atlas de la paie est posé par PR #5381, la déroute est tranchée) | Règle de jeu : cérémonie d'arbitrage pour ce que le livre laisse au MJ | #5199, #5219 ; après #5077 et #5078 (Codex), sur `crewMorale.ts`, `portFlow.ts`, `shipCrew.ts` et `possession.ts` | ces fichiers |
| V7 | [#5274](https://github.com/MyEdO/game/issues/5274) Explorer une ruine après la bataille, par le système de pillage de *Lustria* (`Lustria 13 l.675-786`) ; ajouté le 2026-11-29 | **En cours** : lots A et B fusionnés (PR #5402) ; reste la fouille après une bataille, après #5203 | Le quartier tenu rapporte « revenu, exploration ou butin » (#5197) : l'exploration n'avait pas de ticket. Le système ne suppose aucune entrée ; les tables du jeu de bandes vont à son livre (#5218) | #5224 (Codex) ; prérequis partagé avec #5064 et #5223 | `src/noyau`, données, `projets/malepierre/` (configuration) |
| V8 | [#5275](https://github.com/MyEdO/game/issues/5275) La relation entre deux camps change en cours de partie (alliance, trêve, rupture) ; ajouté le 2026-11-29 | **Bloqué** par #5210 (non tenu) ; pas commencé | #5210 ne prévoit que des camps hostiles, et #5212 des relations fixes : aucune alliance ne peut se rompre en combat | #5210 ; prérequis partagé avec #5212 et #5211 | `src/noyau/combatFlow.ts` (croisement : après #5210 et #5211, sérialisé), ciblage, IA |
| V9 | [#5278](https://github.com/MyEdO/game/issues/5278) Un objectif de campagne caché aux autres sièges ; ajouté le 2026-11-29 | **Bloqué** par #5213 et #5221 ; pas commencé | Option multijoueur de #5197 : objectifs secrets par compagnie, soldés par une Condition | #5213, #5221 | `src/noyau/etat.ts`, `src/hote/projection.ts` |
| V10 | [#4907](https://github.com/MyEdO/game/issues/4907) Hommes de main : un lien de patron stable entre héros d'une compagnie, et la moitié des PX de `LDB 75 l.11` (`CRB 101` en 5e) ; ajouté le 2026-11-30 comme **prérequis de #5276** ; lots A et B fusionnés le 2026-11-30 (PR #5381, #5390), lot C (moitié des PX) bloqué par #5223 | Lots A et B **faits** (PR #5381, #5390) ; lot C **bloqué** par #5223 (non tenu) | Le chef d'une bande est le patron de ses hommes de main (conception de #5201, § 1 et § 7) ; sa succession en dépend ([design jugé de #5276](https://github.com/MyEdO/game/issues/5276#issuecomment-7266007249)). Règle de jeu : cérémonie pour ce que le livre laisse au MJ | — | `src/noyau` (compagnies, PX), `src/engine`, Atlas `docs/raw/` |

#### Couloir H — le harnais

| # | Ticket | État (2026-11-30) | Pourquoi | Bloqué par | Zone |
|---|---|---|---|---|---|
| H1 | [#5231](https://github.com/MyEdO/game/issues/5231) Mémoire → porteurs : chaque doctrine devient la consigne de son déclencheur, et la fiche ne garde que le verbatim | **Fait** : PR #5339 et #5342 fusionnées, ticket fermé le 2026-11-29 | La mémoire coûte cher en contexte, et ne doit plus servir de poubelle | — | `.claude/`, `AGENTS.md`, `scripts/guards/memoire-forme.mjs`, `scripts/docs/build-doctrines.mjs` |

#### Ensuite — le jeu de bandes, second client

Le jeu de bandes avance quand ses blocages tombent :
1. [#5201](https://github.com/MyEdO/game/issues/5201) : le projet naît par #5233, sous `projets/malepierre/`. Conception validée le 2026-11-29 ; **plus de V1 publiée** (« Je valide la v2, pas besoin d'une version intermédiaire ») : les étapes 1 et 2 ci-dessous mènent à #5215, première version publiée.
2. [#5202](https://github.com/MyEdO/game/issues/5202), puis [#5203](https://github.com/MyEdO/game/issues/5203), [#5204](https://github.com/MyEdO/game/issues/5204) et [#5205](https://github.com/MyEdO/game/issues/5205).
3. Les designs de sa V2 : [#5212](https://github.com/MyEdO/game/issues/5212) avec [#5064](https://github.com/MyEdO/game/issues/5064), puis [#5221](https://github.com/MyEdO/game/issues/5221) et [#5210](https://github.com/MyEdO/game/issues/5210). Le design de #5221 intègre le découpage monde et bande et les quatre phases du tour de [#5325](https://github.com/MyEdO/game/issues/5325) (ajouté le 2026-11-29 : chaque joueur mène sa bande dans sa propre partie, design jugé). Les lots de #5325 se découpent à son démarrage, après #5221, #5212, #5210 et #5214 ; ils font partie de la V2 (Clément, 2026-11-29 : « Dans la V2 »), en fin de son chemin critique, après #5215.
4. [#5276](https://github.com/MyEdO/game/issues/5276) (ajouté le 2026-11-29) : la mort du chef et sa succession, valeur d'adaptation du projet ; il complète #5204. Design jugé le 2026-11-30 : bloqué par #4907 (V10), le lien de patron que le chef porte ; ce lien est sur `main` depuis le 2026-11-30 (PR #5390). **Livré le 2026-11-30** (PR #5392 : `successionDuPatron` déclaré par le jeu, Malepierre au Commandement) ; solde en PR #5394, qui ferme le ticket ; la bande sans successeur passe à #5215.

### File de secours (si tout est bloqué)

- [#4127](https://github.com/MyEdO/game/issues/4127) : le mouvement en mètres par case, après V3b-2.
- [#4115](https://github.com/MyEdO/game/issues/4115) : le péril d'auteur qui change de scène.
- [#4112](https://github.com/MyEdO/game/issues/4112) : après #4111 (Codex) et #5219.
- [#4005](https://github.com/MyEdO/game/issues/4005) : le lot R1-d.
- [#5166](https://github.com/MyEdO/game/issues/5166) (V3 lot C) et [#2333](https://github.com/MyEdO/game/issues/2333) faits le 2026-11-30 (PR #5335 et #5351 fusionnées) : un PNJ de scène prie hors combat, sa fiche se garde au registre des PNJ de scène, et ses compteurs par rencontre se remettent à la sortie de la scène (arbitrage de Clément du 2026-11-29). Suites ouvertes : [#5350](https://github.com/MyEdO/game/issues/5350) (Tests différés des PNJ du registre), [#5336](https://github.com/MyEdO/game/issues/5336), [#5337](https://github.com/MyEdO/game/issues/5337), [#5332](https://github.com/MyEdO/game/issues/5332). Le lot B de #5122 (roguelite) reste bloqué par #5251.
- [#5350](https://github.com/MyEdO/game/issues/5350) fait le 2026-11-30 (PR #5393 fusionnée) : les PNJ gardés au registre vivent les Tests de nuit, les maladies et l'agonie hors combat, quelle que soit leur scène. Suites ouvertes : [#5385](https://github.com/MyEdO/game/issues/5385) (prolongation d'une durée « + » hors combat), [#5403](https://github.com/MyEdO/game/issues/5403) (données authorées qui désignent un héros par id).
- [#5173](https://github.com/MyEdO/game/issues/5173), [#5223](https://github.com/MyEdO/game/issues/5223) et [#5225](https://github.com/MyEdO/game/issues/5225).
- [#5295](https://github.com/MyEdO/game/issues/5295) (ajouté le 2026-11-29), prérequis partagé avec #5223 : la fin de séance déclenchée par le scénario seul, PX décidés par le scénario (arbitrages de Clément au ticket). Fait le 2026-11-29 (PR #5321 fusionnée).
- [#4804](https://github.com/MyEdO/game/issues/4804) : ouvre en tickets ses cinq restes, puis solde-le.
- [#5277](https://github.com/MyEdO/game/issues/5277) (ajouté le 2026-11-29) : l'intermède de la 5e (`CRB 044-048`), fiche d'Atlas puis événements, Endeavours et guérison totale (`CRB 044 l.19`). Clément a choisi le régime 5e pour le jeu de bandes le 2026-11-29 : il bloque #5204. Le 2026-11-30, son reste est mis en WIP sur `chantier/5277` (PR #5442 en brouillon) : voir la Passation.

### Tickets en sommeil (mesurés le 2026-11-28)

Décision de l'utilisateur, 2026-11-28 : « Ton plan doit contenir les tickets en sommeil oui ».

- **Déjà dans ta file** : #4127, #4115, #4112, #4005 et #4804.
- **Au compte Codex** : #865, #4111, #4314, le ménage, et les épiques #3935, #3009 et #3005.
- **En sommeil jusqu'à #5236** (Clément, 2026-11-29) : [#4585](https://github.com/MyEdO/game/issues/4585) et [#4411](https://github.com/MyEdO/game/issues/4411).
- **Sur son poste seulement** (Godot ou Windows en local) : [#4066](https://github.com/MyEdO/game/issues/4066) et [#3945](https://github.com/MyEdO/game/issues/3945).
- **La 3D n'est dans aucun plan** (« Pardon ne gere pas la 3D », 2026-11-28). Ne reprends pas [#4379](https://github.com/MyEdO/game/issues/4379), [#4413](https://github.com/MyEdO/game/issues/4413), [#3280](https://github.com/MyEdO/game/issues/3280), [#3173](https://github.com/MyEdO/game/issues/3173), [#4002](https://github.com/MyEdO/game/issues/4002), [#3842](https://github.com/MyEdO/game/issues/3842) ni [#4351](https://github.com/MyEdO/game/issues/4351). La branche de #3280 a 2 commits d'avance sur `main` : ne la supprime pas.

### Croisements avec le compte Codex (ordre à tenir)

| Fichier ou zone | Codex | Toi | Ordre |
|---|---|---|---|
| `scripts/guards/lib/couches.mjs` | #5198, #4932, #5006, #5007 | #5233, #5200 (ligne `pions`), #5070 (étape E), #5005, #5081 (ligne `hote`), #5068 | #5198 d'abord ; ensuite un seul chantier à la fois, annoncé par Courrier |
| les six fichiers communs du jeu de rôle (`scenarios/ecuries-clayonnage.ts`, `96-presets-edo.ts`, `documents-edo.ts`, `diligence-salle-pleine.ts`, `campagnes/lib.mjs`, `loup-et-saumure/generate.mjs`) et `src/noyau/index.ts` | #5006, #5007 | #5005, #5081 (`campagnes/lib.mjs:28`) | #5005, puis #5006, puis #5007 ; #5081 par Courrier |
| `src/noyau/horlogeVirtuelle.ts`, `src/hote/rencontre.ts` | #5098 | #5200 | #5098 d'abord |
| `porteLeMarqueur`, `refusDeSpec`, `entreeOuverte` (16 fichiers) | #5072, #5075, #5076, #5079 | #5070 (étape D) | #5070 d'abord |
| `sceneEdit.ts`, `edition/session.ts`, `worldMap.ts`, `mapSpec.ts` | #5072 | #5070 (lot C et étape E), #5199 | #5070, puis #5199, puis #5072 |
| `grammaire/valeurs.ts` (`apparencesObjets`, `saisons`) | #5075, #5077 | #5070 (étape E) | #5070 d'abord |
| `merchantFlow.ts`, `weaponGroup.ts`, `items` | #5075 | #5219 | #5219 d'abord |
| `PARTY_MAX` (`monde/seating.ts`, `sceneEdit.ts`, `partyFlow.ts`, `src/hote/editeur.ts`), `persistance/roster.ts`, `careerSlots` | #5072, #5076 | #5199 | #5199 d'abord |
| `medicFlow.ts`, `restFlow.ts` | #5073 | #5122, #5219 | toi d'abord |
| `combatFlow.ts`, `ops.ts` | #5098, #5078, la V4 de #5042 | #5200 | #5098 d'abord ; ensuite #5200 et #5078 par Courrier s'ils touchent les mêmes sites |
| `crewMorale.ts`, `portFlow.ts`, `shipCrew.ts`, `possession.ts` | #5077, #5078 | #5222 | Codex d'abord |
| `src/noyau/seaVoyageFlow.ts` | #4111, #5077 | #5219, #4112 | #4111, puis #5219, puis #5077, puis #4112 |
| imports du moteur du roguelite (`noyau/carriere.ts`, `equipement.ts`, `heros.ts`, `soins.ts`, `index.ts`) | #5124, #5123, #5118, #4932 | #5122 (`soins.ts`, `index.ts`), #5081 | #5124, #5123 et #5118 d'abord ; puis #5122 ; #4932 ferme ce qui reste ; #5081 après |
| `projets/roguelite/src/jeu/expedition.ts` | #5206 | #5199, #5200, #5122 (lot B) | toi d'abord, #5206 en dernier |
| `projets/roguelite/src/jeu/valeurs.ts` | #4932 | #5232 | #4932 d'abord |

### Ce qui n'est pas pour toi

- **Le compte Codex tient** : #5234, #5198, #4111, #5098, #5006, #5007, les familles #5071 à #5080, #5124, #5123, #5118, #4950, #4932, #5206, #5042 (V4), #5016, #5111, #4981, #5037, #5224, #865, #4314, #5195, #5192, #5176, #5177, le ménage et les épiques en sommeil. N'y touche pas sans un Courrier au ticket.
- **Fable crée les primitives d'interface.** Un écran se compose sans elle.

### Rendu attendu à chaque ticket

Au ticket : ce qui est prouvé (commandes et sorties), ce qui reste, et une ligne « Friction : quoi · coût · outil ». Un reste se corrige dans le lot, ou s'ouvre en ticket sous son épique ; jamais en question.
