# Bénéfices gagnés entre deux aventures (#7696, #7649, #7084)

Plan daté, jugé avant le code (ronde 1 intégrée). Trois Activités de l'interlude ne laissent aujourd'hui qu'une ligne de journal, ou
un bénéfice qui ne sait pas sur qui il porte. Le socle qui porte un bénéfice d'aventure existe : `ActiveEffect` à
`duration.scale === 'adventure'`, posé par `pourLaProchaineAventure`, purgé par `purgeAdventureEffects`.

## Inventaire

| Règle | Ce qui manque |
|---|---|
| LDB 23 l.218, CRB 048 l.212 (Observer une cible) | la cible ; le tri des Tests qui la concernent ; les informations selon le DR |
| LDB 23 l.244-248, CRB 048 l.133-137 (Semer la dissension) | la cible ; la foule pendant l'aventure ; la cible différente |
| AA 12 l.33-43 (Alcatani) | les destinataires ; le plafond ; Exaltant (LDB 10 l.419-440) ; les deux rangs exigés |
| LDB 10 l.275-279 (Coude-à-coude) | l'Avantage conservé, que le rang prêté sert : sans effet au cœur 4e |
| AA 12 l.7-20 (Fanmaris) | le Tir parfait en combat |
| AA 12 l.22-30 (Leitdorf) | la Défense de Leitdorf en combat |

## 1. La cible désignée

- `CibleDesignee` (`src/data/schemas/grammaire/cibleDesignee.ts`) : `{ personne: { scene, entite } } | { lieu } | { faction }`, et
  `CibleNommee`, la même avec son nom au moment de la désigner.
- Champ d'Activité `designe: ('personne' | 'lieu' | 'faction')[]`. L'axe `cible` de la composition (`POSE_DE_L_AXE`,
  `CiblesChoisies.cible`, `CibleDeLaComposition`) offre les personnes déjà vues et nommées (`personnesVues`, hors des héros), les lieux
  connus (`visiblePlaces`), les factions présentes au lieu du héros (`factionsPresentes`), selon `designe` ; `choixAFaire` sans elle.
- Une op `aDesigner` reçoit la cible de `flowDeLActivite`. `confierUneActivite.cible` la nomme en donnée, requise si et seulement si
  l'Activité `designe`.
- Une personne est l'entité d'une scène. La même personne posée dans deux scènes se reconnaît à son preset (`presetId`) ; sans
  preset, à la seule entité désignée.

## 2. Observer une cible (#7649)

- Op `grantReverseToken { aDesigner }` ; le jeton porte sa `CibleNommee`. `ReverseQuery.concerne(cible)`, rempli par `requeteDuTesteur`, dit
  si le Test la concerne ; absent, le jeton ciblé se refuse (`tokenMatches`).
- Personne : l'autre partie du Test. Liste fermée : l'adversaire, la cible ou la source des attentes à deux parties de l'état, l'étape opposée
  de la cascade, l'interlocuteur du dialogue. Un test par attente la prouve. Lieu : celui où se tient le testeur.
- Difficulté du Test : la valeur de base du livre, Intermédiaire. « Peut être modifiée » : aucune table n'est donnée, la cible n'a aucune
  donnée qui la règle, et l'Activité s'édite ; tag `maison` sur l'entrée.
- 5e, cible lieu : l'Avantage est facultatif (« you may »). Le jeton d'Avantage ciblé sur un lieu ne se dépense pas d'office : il
  s'offre comme les autres sources facultatives du Test.
- Informations selon le DR : op du monde `renseignerSurLaCible { aDesigner }`, tirée de la fiche de la cible, `maison`. Paliers de l'édition
  (`getTestPolicy(cat).paliers`). Personne : Succès, sa Carrière ou sa nature ; Impressionnant, sa meilleure Caractéristique ; Stupéfiant,
  la plus faible. Lieu : ses factions ; ses établissements ; les personnes déjà vues qui s'y trouvent. Échec Impressionnant : une fausse
  information, dite comme une vraie. Fait de journal `renseignement`, données et ids seuls.

## 3. Semer la dissension (#7084)

- `semer-dissension-emeute` et sa variante 5e `designe` personne, lieu ou faction. La réussite pose l'op passive `fouleMobilisable { cible }`,
  `pourLaProchaineAventure`.
- Champ de `lieux-services.json` `foule: <Difficulté>`, `maison` : une foule s'y rassemble, à la Difficulté que lui donne sa constitution
  (l.244). Taverne, Accessible ; place et marché, Intermédiaire ; auberge, Complexe.
- Pendant l'aventure, ces établissements offrent « Rassembler la foule », offre synthétisée comme `offresDesMandats` : contre la cible
  d'origine, ou contre une cible différente désignable, +2 Niveaux de Difficulté (l.248). Un Test contre la première ; une seule cible
  différente par aventure (singulier de l.248).
- Op du monde `rassemblerLaFoule { cible }` sur les deux branches du Test : elle consomme l'essai et dit l'issue. Succès : accostée ;
  Succès Impressionnant ou mieux, lynchage ou incendie ; échec : pas de révolte ; Échec Impressionnant : la cible l'apprend (`maison`,
  l.246 « plusieurs DR » ; CRB 048 l.135). L'issue pose le drapeau de campagne `foule:<cible>:<issue>`, que lit la Condition `flag` des
  scènes et des dialogues.

## 4. Méthode Alcatani (#7696)

- L'offre exige deux rangs de Coude-à-coude, pour toute Classe (titre l.33 et l.5). Au cœur 5e le Talent est borné à un rang : l'Activité ne
  s'y offre jamais.
- Op du monde `preterUnTalent { talent }` : DR × multiplicateur d'Exaltant destinataires au plus (`combat.auditoire` du Talent, 4e seule : 5, 10, 20, 50,
  100, 200, 500, 1000) ; chacun reçoit `grantTalent { enPlus: 1, pourLaProchaineAventure }`, l'op qui existe. Le nœud `repartition` ne convient pas : il
  répartit des points sur la carte pendant un lancer.
- Destinataires : les Personnages à fiche de la compagnie, recrues comprises, vivants, dont le rang est sous celui de l'enseignant et qui
  n'ont pas déjà reçu ce prêt (`enPlus` ne se cumule pas). Assez de rangs pour tous : tous. Sinon le joueur choisit, un par un, à la
  porte (`choiceStep`). Un succès à DR 0 ne donne rien.
- LDB 10 l.279 : capacité `gardeLAvantagePerdu` de Coude-à-coude (4e, hors Avantage de groupe) : quand un ennemi lui fait perdre des Avantages,
  au contact d'un allié actif qui a le Talent, le porteur en garde un par rang.

## 5. Tir parfait et Défense de Leitdorf (#7696)

- Deux entrées de `maneuvers.json` (`tir-parfait-de-fanmaris`, `defense-de-leitdorf`), genre `technique`. Aucune ne passe par `grantsManeuvers` : l'attaque
  naturelle synthétise son arme et son Test, tandis que ces deux-là se déclarent sur l'attaque d'arme ordinaire. D'où un champ
  `declaree`, sur la manœuvre : `{ apres: 'visee' | 'engagement', mod?, paliersDeDR?, defenseNue?, revers? }`.
- Op passive `manoeuvreEnReserve { manoeuvre: { id } }`, `pourLaProchaineAventure`, posée par l'Activité ; un effet par réussite, donc plusieurs
  usages de Fanmaris.
- Déclaration : réglage `manoeuvre` de l'attaque en attente (`ReglagesDuJet.attaque`, avant le dé), offert seulement quand elle est ouverte ; patron
  de `tourbillon`. L'attaque figée porte la manœuvre ; elle est consommée au jet, réussi ou non. Ni la seconde frappe, ni le
  balayage, ni une attaque gratuite ne la portent. Un combattant de l'IA ne la déclare pas : elle vient d'un interlude.
- `apres: 'visee'` : visée tenue depuis un Round passé sur cette cible. Au cœur 4e, `aiming` ne retient pas de cible : le porteur
  d'une manœuvre `visee` la retient. `apres: 'engagement'` : Engagé avec cette cible au début de son Tour ; `engageAuDebutDuTour` retient les
  adversaires, pas le seul porteur.
- Tir parfait : lu au DR du Test de Projectiles de l'attaque qui touche, aux seuils écrits du livre. 1, la Localisation au choix, après le
  dé et avant les Dégâts ; 2, Perforante, ou +2 Dégâts si l'arme l'est déjà ; 4, Coup Critique, un seul même sur un double ;
  6, Dévastatrice, ou Percutante si l'arme l'est déjà.
- Défense de Leitdorf : −10 ; la défense se compte sans Talents ni Augmentations, à la Caractéristique nue, le départage compris. Gagnée :
  1d10 Dégâts à l'attaquant, moins son Bonus d'Endurance, sans Armure. Perdue : l'adversaire inflige un Coup Critique. Égalité : rien.

## 6. La fiche

La fiche du héros montre chaque bénéfice en attente : jeton et sa cible, foule et sa cible, manœuvre en réserve, rang prêté. Un test
par bénéfice.

## Preuves

Tests écrits depuis les passages, sur fixtures ; les entrées `4e/activites#activites-de-guerrier-aa-annexe-ii` et
`4e/activites#semer-la-dissension-citadins-ruraux` sortent de `raw.manifest.json` ; typecheck complet, `test:perimetre`, `docs:check`.
