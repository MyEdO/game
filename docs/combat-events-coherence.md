# Cohérence du système d'événements de combat — doctrine & état

> Référence vivante : doctrine de frontière donnée/machinerie (§3/§3bis, socle du dispatcher unique
> `fireTriggers`) + état actuel du bus d'événements de combat (`emitCombatEvent`). Boussole :
> data-driven (GameOp/Trigger) · zéro doublon/legacy/dette · respect du RAW.

## 3. Doctrine de frontière (anti-dette) — donnée vs machinerie

Le test qui tranche, **insensible à la paresse** :

> « Un designer pourrait-il vouloir une version DIFFÉRENTE de ça, attachée à un monstre/objet/sort/État
> précis, éditable au Codex ? » — **OUI → donnée** (obligatoire ; si pénible, on **étend le
> vocabulaire**, jamais on ne recule vers le code). **NON, même règle universelle pour tous →
> machinerie.**

**Engagement** : « difficile à exprimer » n'est JAMAIS une raison de mettre en machinerie.

L'axe correct n'est **pas** « est-ce dans la table LDB ? » mais « est-ce un état/effet POSSÉDÉ par une
entité, qui suit ses propres règles ? ». `etats.json` = foyer de **tout** état de combattant (LDB **ou**
interne moteur). Presque tout se **dédouble** : `(donnée = le flag/effet possédé)` + `(machinerie =
l'algorithme générique qui le lit)`.

**Restent machinerie légitime** (ne nomment aucune entité, itèrent génériquement) : décrément des
durées, `tick-death` (règle de mort), `clear-psych-of-dead`, `purge-expired-summons`,
ré-ordonnancement d'initiative, surnombre (la règle ; les exemptions sont des traits = donnée),
`suffocationTick` (règle environnementale universelle, gatée par le drapeau d'effet éditable
`suffocates`/`noBreath`).

**Garde-fou** : `src/combat-hardcode-guard.test.ts` scanne `PORTEE_HARDCODE` (`scripts/guards/lib/hardcode.mjs`) et
échoue si une branche réactive nomme un État/trait/talent/qualité précis (`hasCondition('sonne')`,
`traitId==='infecte'`…). La dette devient un test qui rougit, pas un jugement.

## 3bis. FAIT — Le **dispatcher unique** (orchestrateur · machinerie · data-driven)

> C'est **le socle** réclamé : « peu importe le KIND (maladie, talent, trait, sort, état, mutation…), un
> Trigger doit fonctionner sans code spécifique à chacun. »

Trois rôles, séparés nettement :

| Rôle | Qui | Responsabilité |
|---|---|---|
| **Orchestrateur** | les points d'émission (`emitCombatEvent` + sites `fireTriggers` de cycle) | *QUAND* un événement canonique se produit |
| **Dispatcher unique** | **`fireTriggers(get, actor, trigger, ctx)`** | *À QUI* : réunit TOUTES les sources d'effets du combattant et joue celles qui matchent — **sans brancher par kind** |
| **Machinerie** | les hooks (table `crochetsDeCombat`, `order`) | Règles universelles de l'arène qui ne nomment AUCUNE entité |

**Le dispatcher (`fireTriggers`) réunit toutes les sources** : `effectsOf` (Traits + Talents +
Atouts d'arme) **ET** `declenchesDesSorts` (`declenches` des sorts dont dépend l'événement) **ET** `fireConditionEffects`
(États, avec leurs pions). Conséquence : un **État**
authoré avec `effects:[{trigger:'onHit'|'onKill'|'onTurnStart'|'onWoundLoss'|'onRoundStart'|…}]` réagit
**partout** où le trigger est émis, **exactement comme un Trait** — plus aucun câblage par-trigger à se
rappeler. **Maladies/Mutations** réagissent par **composition** (elles octroient un Trait/État, déjà
couvert). Ajouter une source = l'ajouter **dans `fireTriggers`**, jamais un nouveau chemin de dispatch.

**Contrat des effets.** Le schéma de `TriggeredEffect` compose le déclencheur, sa cible et un `Flow`.
Les branches conditionnelles de ce flux composent `Condition`. Ses feuilles mécaniques contiennent des
`GameOp`, dont les charges strictes sont déclarées dans `OP_DEFS`. Le formulaire de l’éditeur lit les
variantes et les champs de ces mêmes schémas. Le catalogue est généré dans
`docs/vocabulaire-mecanique.md`.

**Ciblage à dé.** Un rayon à dé (`on.radiusM`) et une cible au hasard (`on.auHasard`) ouvrent leur dé à la porte de la
cascade, au porteur de l'effet (étape `ciblesDeLEffet`, `ouvrirLeDeDuCiblage`) : l'effet se joue une fois, à la chute du
dernier. Le schéma refuse ce ciblage à `onRoundEnd`, aux `DECLENCHEURS_SANS_STORE` et à une attaque gratuite.

**Le bus** : `emitCombatEvent(event, ctx)` (`src/noyau/combatEvents.ts`) — à chaque moment canonique,
(a) joue les abonnés MACHINERIE (table `crochetsDeCombat`, lue par `combatHooks`, ordonnés par `order`) PUIS (b) diffuse
l'événement aux TRIGGERS DE DONNÉES de `ctx.audience` via `fireTriggers`. Les deux journalisent via le
même `sink`. `ctx.battle` est nullable : hors bataille (coup encaissé hors bataille, #3984), (a) ne joue
pas, (b) joue.

**Mise hors de combat — un seul balayage (#5347).** `onZeroWounds`, `onSlain`, `onKill` et `onDeath` ne s'émettent qu'au
balayage `constaterLesMisesHorsDeCombat` (`src/noyau/combat/finDeCombat.ts`), qui lit l'état et non le chemin : il est
appelé par `checkBattleOver`, avant le calcul de victoire, et à la fin de chaque verbe de premier niveau chez l'hôte
(`appeler`, `src/noyau/partie.ts`), hors bataille compris. `onZeroWounds` part le premier, une fois par chute à 0 Blessure,
hors de combat ou non (garde `zeroNotifie`, réarmée quand les Blessures remontent, #5578). `onSlain` part une fois par bascule de `isOutOfAction`
(garde `slainNotified`, fuite, reddition et Destin compris) ; `onKill` part en même temps sur son auteur
(`Combatant.misHorsDeCombatPar`) s'il est debout et adversaire (`effectivelyHostile`), qui note la victime
(`Combatant.misHorsDeCombat`, lu par le terme de `Formula` `{ misHorsDeCombat }`), et porte le type d'attaque du coup
d'arme de cet auteur (`Combatant.dernierCoup`, `marquerLeCoup`), qu'un effet filtre par `attackType` ; un sort n'en a pas ; `onDeath` part une fois au passage
à `dead` (garde `mortNotifiee`), sans `onKill`. L'auteur s'écrit par la primitive de bascule
(`basculerHorsDeCombat`, `src/engine/poseDesEtats.ts`), que composent `loseWounds`, `applyZeroWounds`,
`constaterDeces`, `poserLEtat`, `sortirDeLaRencontre` et les ops `kill`/`banish`/`reduceToZero`
(`OpsCtx.caster`, ou la source de l'État qui joue les ops) : chaque appelant passe son auteur, ou `null`.
Le balayage lit les combattants de la rencontre, le groupe et sa réserve, les acteurs de la scène et les bêtes du
registre, où qu'elles soient. Il offre aussi le Destin d'une mort en suspens (`Combatant.mortEnSuspens`, inscrit par
`fateSaveOrDie`) : une fenêtre pour un héros qu'un humain tient, la dépense d'office sinon ; jusqu'à ce choix, le porteur ne vit
ni Round, ni nuit, ni jour (`attendSonDestin`), et la fin de partie attend (`checkPartyWiped`). LDB 17 l.29-32

**Lien de vie (ADE3 70 l.49).** Après l'`onDeath` d'un propriétaire, `eprouverLeLien` (`src/noyau/combat/critique.ts`) émet
`onMortDuMaitre` sur ses bêtes ; l'`onDeath` d'une bête atteint son propriétaire par la cible `maitre`. Les deux lisent
l'autre bout du lien par `autresDuLien` (`src/noyau/monde/combatants.ts`), en rencontre ou non. Le Trait qui porte
`capabilities.lienDeVie` y ajoute le Trauma du survivant, sauf d'une mort par maladie (`Combatant.deces`), et, pour la
bête, le choix de sa survie. Au naufrage, la bête sombre quand le sort de son maître est joué
(`src/noyau/shipwreck.ts`) : noyés tous deux, aucun n'est éprouvé. La bête dont un Trait porte
`capabilities.lienAuMaitre` sans `lienDeVie` ne survit pas à son propriétaire : elle quitte la rencontre et le registre
(`detruireLaPossession`), sans déclencheur ni Trauma (VDM 83 l.15).

**Réduit à 0 Blessure, Mutation gagnée, `declenches` d'un Sort (#6249).** `onZeroWounds` part du même balayage, avant
`onSlain`, une fois par chute des Blessures à 0 (`Combatant.reduitAZero`, que `basculerHorsDeCombat` écrit avec la source
que son appelant lui passe et que `notifySlain` consomme), Destin tranché ; il ne demande pas la mise hors de combat.
`onMutation` part de `finishMutation` (`src/noyau/corruptionFlow.ts`), une fois la mutation de Corruption attachée ; la
source du gain y voyage par `SuiteDeCorruption`, du Test de seuil (étape
`seuilDeCorruption`), puis de `renierLaMutation`, à l'étape de table (`PendingMutationStep`). Pour ces deux événements et `onDeath`, `TriggerCtx.cause`
porte le sort lancé (`EffectSource.lancer`) qui les cause.
Les `declenches` d'un Sort (`src/data/schemas/defs/magie/spells.ts`) n'ont pas de porteur : `fireTriggers` les réunit par
`declenchesDesSorts` (`src/noyau/declenchement.ts`), pour le sort qui cause l'événement et pour ceux à qui un pion d'État
du combattant est dû (`sortsDesEtatsDe`, `src/engine/actorView.ts`), chacun une fois par lanceur, au DR de son lancer, le
lanceur pour référent et auteur. La Condition `parCeSort` dit lequel des deux liens joue : sans `etat`, la cause de
l'événement ; avec, l'État dû à ce sort.

**Cadavre rencontré (#5576).** `onCorpseFound` part à la fin du tour du porteur, juste avant `onTurnEnd`
(`fireTurnEndTriggers`, `src/noyau/combat/turnHooks.ts`), une fois par tour, quand il finit au contact
(`distanceDeContact` de `combatGeomOf`) d'au moins un combattant `dead` qu'il n'a ni déjà rencontré
(`Combatant.cadavresRencontres`, vidé à l'entrée en rencontre) ni mis lui-même hors de combat
(`Combatant.misHorsDeCombat`, déjà servi par `onKill`) ; tous ces cadavres sont alors notés rencontrés. « Récent » est
la règle maison `combat-cadavre-recent` (`src/data/reglesOptionnelles.json`) : mort pendant la rencontre en cours.

**Attaques gratuites — un seul émetteur, kind-agnostique.** Un Flow qui porte `grantFreeAttack`
(`flowHasFreeAttack`) est SAUTÉ par le bus (`applyTriggeredEffects`) et joué ENTIER par
`resolveFreeAttacks`, une fois par déclencheur (LDB 10 l.498). Celui-ci itère `freeAttackSourcesOf(actor,
arme)` (les sources d'`effectSourcesOf`, arme de la touche comprise, chacune taguée `key`/`cap`) et lit la MÊME
enveloppe d'effet que le bus (`ciblesDeLEffet` : `condition`/`attackType`/`coupCritique`/`optional`/hors
de combat, cible `on`). Sites : `onCharged` → `subirLaCharge`, appelé par `declarerLaCharge`, déclaration UNIQUE
d'une Charge de l'IA comme du joueur (recette `charge` : `subirLaCharge` sans déplacement) ;
`onHit` → la suite du coup PRINCIPAL (`gratuitesALaTouche`, héros et IA). Les effets de manœuvre et de
Domaine (`applyTriggeredEffects` hors bus) ne portent aucun `grantFreeAttack` : leur grammaire le refuse
(`src/data/schemas/defs/creatures/maneuvers.ts`, `src/data/schemas/defs/magie/domains.ts`).
Un **Trait/État** de créature qui riposte `onCharged`/`onHit` fonctionne comme un talent, sans chemin
spécifique.

**FAIT (#316) — le bus est l'UNIQUE porte.** Tous les sites de dispatch DIRECT de production ont migré
vers `emitCombatEvent` (`onHit`/`onCrit`/`onWoundLoss`/`onZeroWounds`/`onSlain`/`onKill`/`onDeath`/`onStartled`/`onGainCondition`/`onEtatPsychologique` ;
`onRoundEnd`/`onTurnStart` au site MÉTIER ; `onRoundStart` par combattant, au Round 1 comme au franchissement, par `fireRoundStartTriggers`). Les boucles internes `fireTriggers` par combattant des
événements de CYCLE (`combat/roundHooks.ts`, `combat/turnHooks.ts`) sont la MACHINERIE DU BUS : elles
restent des hooks ordonnés (interleave par `order`, y compris le cross-phase `onRoundStart`-depuis-un-hook-
`onRoundEnd`) et sont whitelistées « bus-owned ». Verrous :
- **Quarantaine d'import** (`combat-event-port-guard.test.ts`) : `fireTriggers`/`runCombatHooks`
  importables UNIQUEMENT par `combatEvents.ts`, les deux définisseurs et les modules bus-owned — le
  dispatch direct est INEXPRIMABLE (fail-closed, preuve par fichier fictif).
- **Complétude d'émission** (`combat-event-emission-coverage.test.ts`) : chaque `EffectTrigger` du schéma
  d'authoring (`effectTriggerSchema`, dont `EffectTrigger` est la sortie) a ≥1 point d'émission — zéro
  affordance morte.

Triggers DÉFENSEURS (#6026, #6089) : `onHitTaken` (le visé est touché) et `onAttacked` (le visé d'une attaque d'arme
résolue, touché ou non) partent sur le visé, audience lui seul, l'attaquant en `victime` et les faits de son arme à plat
(`faitsDeLArmeAdverse`), jamais l'arme elle-même.

Triggers de l'ACTE HOSTILE : `jouerLAgression` émet `onAgression` sur l'agresseur, puis `onAgresse` sur chaque visé, l'agresseur en
`victime`, que l'acte porte ou non.

Triggers du LANCEUR (#7492) : `onSonSortDissipe` part quand son Sort est dissipé, à son lancer (`applyCast`) comme plus tard
(`appliquerLaDissipation`), `onRituelRompu` quand son Rituel finit sans être lancé (`poursuivreLeRituel`) ; un Rituel dissipé n'émet
que le second. `CombatEventCtx.attributs` leur joint les effets du Domaine du Sort (`effetsDesAttributs`), que `applyCast` joue aussi
à `onHit` et `onCastResolved`, la marge sur le NI (`margeSurLeNi`) et les Blessures infligées en contexte. Les trois partent hors
combat comme en combat : `battle` nul n'y tait que la machinerie. TOS 27 l.19.
`onSortAdverse` part sur chaque adversaire du lanceur dont une source le porte, avant que le Sort acquis se joue, une fois par Sort
(`eprouverLeSortAcquis`), le lanceur en `victime` et le Sort en `sortLance`. VDM 96 l.101.
`onInvocation` part sur l'invocateur à l'arrivée de chaque créature née de son Sort, la créature en `victime`, en combat comme hors combat
(`accueillirLesInvoques`) ; `on:'invocation'` n'y vise qu'elle.
`onSortSubi` part de `applyCast` sur chaque cible d'un Sort lancé et non dissipé, le lanceur en `victime` ; une Prière n'est pas un
Sort. TT 11 l.108.

Trigger de l'ATTAQUANT qui perd (#7696) : `onAttaquePerdue` part sur lui après `onAttackResolved`, quand sa cible remporte le
Test opposé ; une égalité n'émet rien.
`TriggerCtx.issue` est l'issue du jet du PORTEUR de l'effet (`issueDeTest`) : verdict, DR net signé vu de lui, Maladresse de
son propre dé. À `onHit` et `onAttackResolved`, le jet d'attaque ; à `onHitTaken` et `onAttacked`, la défense du visé, sans
Maladresse quand il n'a rien jeté ; à `onOwnTestFailed`, le Test raté, à son propre DR. Une Maladresse que le porteur
ignore (`maladresseIgnoree`) n'y est pas dite.

Triggers CÂBLÉS par #316 (jadis orphelins) : `onAttackResolved` (fin de résolution d'attaque),
`onCastResolved` (post-`runCastFlow`/`applyCast`), `onMiscast` (`applyMiscast`), `onCharged`
(`subirLaCharge`, par `declarerLaCharge` — les Flows `grantFreeAttack` sont sautés par le bus, la Frappe réactive
part de `resolveFreeAttacks`). **7bis** : un Coup Critique OPPOSÉ
(LDB 14 l.7) / dévié (`applyCoupCritiqueSec`, `resolveDeviation` mode `self`) émet désormais `onCrit` via le
bus, avec l'arme RÉELLE de l'attaquant (`DeviationCtx.weaponObj`) → les Atouts « sur Critique » (Taillade →
Hémorragique) s'appliquent aussi sur ces Critiques. `onCrit` part à chaque Blessure critique non létale, avec
`triggerCtx.origine` ; un effet `coupCritique: true` (Empaleuse, Poings d'ignominie) ne réagit qu'au Coup Critique
(`estUnCoupCritique`), les autres (Taillade) à toute Blessure critique. Une Blessure déviée ou ignorée n'émet rien.
Qui subit la Blessure la reçoit d'abord en `onCritSubi`, audience lui seul, l'attaquant en `victime` et sa Localisation au contexte.
Le Critique refusé par une coque routière (issue `aucune`, EDOC 047 l.25 ; #4202) émet `onCrit` avec
`triggerCtx.sansBlessureCritique` : seuls les effets `coupCritique` s'exercent, sans Frappe blessante. `applyCoupCritiqueSec` reste MACHINERIE (ne nomme
aucune entité, §3) — elle ÉMET l'événement, elle n'est pas convertie en hook (un hook de phase ne porte pas
le contexte d'attaque riche — roll/arme/attaquant — qu'exige la résolution du Critique opposé).

**Psychologie de combat — deux passes de Round, un collecteur par passe.** `collectRoundStartPsych` et
`collectRoundEndPsych` (`noyau/combat/psychologie.ts`) énumèrent les Tests dus à tout combattant debout, face
aux sources qu'une passe lit une fois (`sourcesPsyEnVue` : combattants en Ligne de Vue, étiquette de la
scène) ; `passeDePsy` route chaque rangée par `surfaceRow` : surfacée, elle rejoint une bande de la cascade ; sinon
son jet sans pilote est résolu sur-le-champ par la même `resolveCombatPsychRow` (patron
`deferInteractiveTest`). Le moment dépend de l'entrée (`retestAt` de `psychology.json`), jamais du porteur ;
aucun hook `onTurnStart` ne joue la psychologie. Le Round concerné voyage sur la déclaration de bande
(`psychologieDeCombat.round`). `LDB 21 l.9`, `l.19`, `l.25`, `l.39`, `l.48`.

**Reste à faire pour « un seul bus » complet** : #315 (exécuteur unique — `runPureFlowLines` à
supprimer + garde de double-exécution).

## 4. « Punching-ball à 0 PB » + intégrité hors-combat

### 4a. Conforme au RAW : acharnement sur un héros à 0 PB pendant plusieurs rounds

> **Constat (#1595, 2026-10-16).** Un héros à 0 PB, conscient, est À Terre et reste une cible : `LDB 18 l.15` ;
> `LDB 16 l.35` (+20 pour le toucher en mêlée). Il perd connaissance après BE Rounds (`LDB 18 l.15`) ; il
> meurt Inconscient à 0 quand ses Blessures critiques dépassent son BE (`LDB 18 l.34`), ou par une ligne
> mortelle du Tableau des Critiques (`LDB 18 l.38`). L'oubli « dans le tumulte du combat » vise ceux qui
> sont « au sol, apparemment morts » (`LDB 18 l.36`), donc l'Inconscient ; sa mise à mort par un adversaire Engagé (`LDB 18 l.36`) : #2660.

Modèle de mort (RAW LDB 18, `engine/conditions.ts`, `engine/poseDesEtats.ts`) :
- 0 PB → À Terre, **conscient**, `isOutOfAction` FAUX.
- Passage Inconscient seulement quand `roundsAtZero > BE`, compteur avancé **1×/round** dans `tickDeath`,
  dans les deux modes de `combat-aa-blessures` (#1595 c.6219559935) ; jamais pour un objet inanimé (`isInanimate`).
- Mort finalisée seulement si **Inconscient + 0 PB + `criticalWounds > BE`** (`inDeathCondition`),
  vérifiée au franchissement de round (`resolveRoundBoundary`, `noyau/combat/passageDuTour.ts`).

Côté IA (`noyau/monde/ai.ts`, `noyau/combat/decisionDuTour.ts`, `noyau/combat/tourDeLIA.ts`) :
- Le filtre `heroes` (`combat/tourDeLIA.ts`) n'exclut que `!isOutOfAction` → un héros à
  0 PB **conscient y reste** une cible valide.
- L'IA cible par **menace composite** (`targetThreat`, `noyau/monde/ai/frappe.ts` : atteignabilité × fragilité ×
  danger — PAS un tri simple par PB). La fragilité (`1 + (PBmax−PBcourant)/PBmax`) double le score
  d'un héros déjà entamé, ce qui le remet en tête de cible **sans mécanisme de répartition explicite**
  entre ennemis.

⇒ Un héros tombé à 0 reste conscient ~**BE rounds** (3-4), focalisé par **tous** les ennemis, chacun
incrémentant `target.criticalWounds` (`noyau/combat/`), **sans mourir** tant que la porte
(Inconscient ET `crit > BE`) n'est pas franchie, hors ligne mortelle du Tableau des Critiques.

### 4b. Suspecté (non clos par lecture statique) : « X est hors combat » puis ils continuent (#2661)
- Le journal dit la mise hors de combat par les faits d'État de la cible (À Terre, Inconscient,
  `poserLEtat`), et `isOutOfAction(target)` la dérive.
- Un héros à Destin : `finalizeHeroDeath` ouvre sa fenêtre (`ouvrirLaFenetreDuDestin` : le slot `pendingFateSave`, ou son
  rang dans `fateSaveQueue`) et **suspend** sans tuer.
- Or Inconscient ⇒ `isOutOfAction` ⇒ devrait être filtré du ciblage. **S'ils continuent**, un invariant
  casse (gate IA vs `pendingFateSave` vs désync d'objet combattant).
- Épingler une reproduction à graine fixe avec le banc du noyau (`src/noyau/banc.testkit.ts`).
  Relever l’état de combat et le journal à chaque round avant de corriger.

### 4c. Le maximum des Blessures suit ses porteurs, à toute écriture (#1463)

Le maximum des Blessures vaut `effectiveMaxWounds` (`engine/characteristics.ts`) : la formule du profil
COURANT (Taille courante `tailleCourante`, Taille accordée par un effet comprise ; Fabriqué ; Endurant)
plus l'écart du livre posé à la naissance (`wounds.ecart`, requis : B d'une créature type moins la
formule ; 0 pour un héros ou une formule), le tout × 5 sous le Trait Nuée (`isSwarm`, LDB 85 l.253), plus
les `attrMod` de Blessures de tout porteur de `passiveMods` et des effets actifs. Il se recalcule quand ce qui le porte change (`LDB 06 l.682`,
`LDB 48 l.23`) ; les Points perdus demeurent, plancher 0 (`LDB 48 l.27`), la part sous 0 gardée dans
`wounds.perduesSousZero` tant que le courant est 0 et éteinte par la réconciliation dès qu'il remonte. Une seule primitive, pure et idempotente,
`blessuresReconciliees`, à trois étages :
- **moteur** : fin d'`applyOps`, `applyActiveEffect`, `removeActiveEffects` ;
- **constructeur** : le spawn d'un porteur né mutant (`noyau/monde/spawn.ts`), lu hors de l'état
  (`summonValue`, fiches de PNJ) ;
- **état** : `transitionDuJeu` (`noyau/transitionDuJeu.ts`), observée par le store web et par le
  propriétaire du noyau après chaque écriture : tout champ de premier niveau remplacé voit chacun de ses
  combattants réconcilié, aux chemins de `CHEMINS_DES_COMBATTANTS` (`noyau/combattantsDeLEtat.generated.ts`,
  dérivé du type `EtatDeJeu` par `scripts/gen-combattants-de-l-etat.mjs`). Un flux qui mute un acteur en
  place et le notifie (`touchActors`) n'a rien à recalculer.

Un combattant dont le maximum bouge est **copié** (copie sur écriture, le long de son chemin) : une
référence prise avant un `set` désigne l'ancien objet, et une écriture faite à travers elle n'atteint plus
l'état. Après tout `set`, un acteur se **relit par son id** (`actorIn`, `ecrireActeur`). Le maximum lui-même
est une marque de type, `MaximumDesBlessures` (`engine/types.ts`), forgée par `blessuresPosees` (porteur
né, profil en main) et `blessuresReconciliees` ; la fixture `blessuresDeBase` (`engine/combattantDeTest.testkit.ts`)
passe par `blessuresPosees` sur le profil de son porteur. Sont refusés : le nombre posé à la main (littéral,
spread sans cast) et l'affectation (`readonly`), au type ; le cast qui nomme la marque
(`as MaximumDesBlessures`, `<MaximumDesBlessures>`, alias), au lint (`murs/marques`, `oxlint.config.mjs`).
Ne sont PAS murés, limites assumées au site de la marque : `Object.assign(c.wounds, { max })`, et le cast
par type indexé (`as Combatant['wounds']`, `as Combatant['wounds']['max']`).

## 5. Liens
- Voir aussi : `docs/systeme-passifs.md`, `docs/ajouter-une-mecanique.md`.
