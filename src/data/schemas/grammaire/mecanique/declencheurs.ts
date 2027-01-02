import { nommerChamps, variante } from '../meta';
import { z } from 'zod';
import { enumNomme } from '../valeurs/enums';
import { formulaSchema } from '../valeurs/formules';
import { ref, refs } from '../ref';
import { conditionSurLaVue } from './conditions';
import { SUJETS_DU_REGARD } from './regimes';
import { famillesDEnginSchema, FAMILLES_DENGIN } from './valeursDOp';

/** CIBLE simple d'un effet déclenché — la branche chaîne de `EffectTargeting` (les deux autres sont
 *  des géométries, pas un univers de valeurs). */
export const effectOnSchema = enumNomme({
  soi: 'soi-même',
  victime: 'l’autre partie de l’événement',
  engages: 'les adversaires engagés',
  empoigne: 'la victime empoignée (absorbée)',
  maitre: 'le propriétaire de la bête, où qu’il soit, ou l’invocateur de la créature',
  cavalier: 'celui qui le monte',
  temoins: 'les adversaires qui le voient',
  invocation: 'les créatures que le même sort a invoquées',
  aBord: 'les autres occupants de son véhicule',
  sonVehicule: 'le véhicule dont il tient une station, ou lui-même s’il en est un',
  porteurs: 'ceux que le même sort affecte',
});

/** CIBLE(S) d'un effet déclenché : le porteur (`soi`), l'autre partie de l'événement (`victime` : la victime touchée,
 *  le chargeur d'`onCharged`, l'attaquant qui touche d'`onHitTaken`), les adversaires
 *  Engagés (`engages`), le propriétaire vivant de la bête porteuse, même hors de combat, ou l'invocateur de la créature (`maitre`, ADE3 70 l.49 ; HEPG 42 l.181), qui monte le porteur (`cavalier`, SWC 06 l.83, l.113), les adversaires que le porteur EMPOIGNE actuellement (`empoigne`, = ses
 *  `grapplingWith` — la « victime absorbée » de l'Absorption pour la digestion/redirection), les adversaires qui le voient
 *  (`temoins`, ADE II 21 l.254), les créatures que le porteur
 *  a invoquées par le sort source de l'effet (`invocation`, LSS 55 l.49), ceux qui tiennent une station à bord du véhicule du
 *  porteur, sauf lui et les bêtes qui le tirent (`aBord`, SWC 05 l.107), ce véhicule lui-même (`sonVehicule`, EW 18 l.9) — d'un porteur qui est un véhicule,
 *  ses gens et lui (DPG 30 l.117) —, ceux que ce sort affecte (`porteurs`, HEPG 42 l.197), ou —
 *  géométrie — TOUS les combattants à `radiusM` d'un centre (l'arc d'Azyr :
 *  `{ near: 'victime', radiusM: 2 }`). Le centre lui-même et le porteur sont exclus, sauf
 *  `centreCompris` qui inclut le CENTRE seul : avec `near:'soi'` le centre est le porteur, avec
 *  `near:'victime'` le porteur reste exclu (aucun porteur réel ne s'y vise). `radiusInnerM`
 *  fait une COURONNE : la distance doit DÉPASSER ce rayon intérieur. Les deux rayons passent par la
 *  même conversion en cases (`porteeEnCases`), d'où des couronnes jointives sans recouvrement (#4202).
 *  `radiusM` est une Formule dont le référent est le porteur ; `parmi` écarte les candidats qui ne la vérifient pas
 *  (`target` = le candidat, `caster` = le porteur), puis `auHasard` n'en garde qu'un. Rayon et tirage se résolvent une
 *  fois par effet et par événement (`targetsFor`, `noyau/triggeredEffects.ts`), chaque dé à la porte de la cascade (étape
 *  `ciblesDeLEffet`) : l'effet se joue quand le dernier est tombé.
 *  `{ pick: 'engages', ... }` : SÉLECTIONNE jusqu'à `max` adversaires Engagés non encore empoignés, les
 *  plus PROCHES d'abord, de Taille ≤ la sienne si `sizeAtMost:'soi'` — la capacité restante tient compte
 *  des `grapplingWith` déjà tenus (« elle absorbe un adversaire », Absorption EDO 82 l.53). Réutilisable
 *  par tout effet « happe le plus proche petit ennemi engagé ».
 *  `{ station }` : ceux qui tiennent cette station, en état, à bord du véhicule du porteur ; `vacante` vise à leur place ce
 *  véhicule quand nul n'est en état de la tenir ; `enMarche` : tant qu'il roule. SWC 05 l.163 ; #7491 */
export const effectTargetingSchema = z.union([
  variante('Cible désignée', effectOnSchema),
  nommerChamps(z.strictObject({ near: z.enum(['victime', 'soi']), radiusM: formulaSchema, radiusInnerM: z.number().optional(), centreCompris: z.literal(true).optional(), parmi: conditionSurLaVue('Filtre des cibles', SUJETS_DU_REGARD).optional(), auHasard: z.literal(true).optional() }), { near: { label: "près de"  }, radiusM: { label: "rayon en mètres", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, radiusInnerM: { label: "au-delà de (mètres)" }, centreCompris: { label: "centre compris" }, parmi: { label: "parmi celles où" }, auHasard: { label: "une seule, au hasard" } }),
  nommerChamps(z.strictObject({ pick: z.literal('engages'), sizeAtMost: z.literal('soi').optional(), max: z.number() }), { pick: { label: "sélection"  }, sizeAtMost: { label: "Taille maximale"  }, max: { label: "maximum" } }),
  nommerChamps(z.strictObject({ station: ref('station'), enMarche: z.literal(true).optional(), vacante: z.literal(true).optional() }), { station: { label: "station" }, enMarche: { label: "véhicule en marche" }, vacante: { label: "le véhicule, si nul n’est en état de la tenir" } }),
]);

/** DÉCLENCHEUR d'un effet « sur événement » — le pendant du « au lancement » des sorts. Partagé par
 *  TOUT porteur d'effets déclenchés (Trait de créature, Atout d'arme, Talent…). `onHit` : après une
 *  touche réussie (du porteur ou de l'arme) ; `onHitTaken` : le porteur vient d'être touché, l'attaquant en `victime`,
 *  sa matière d'arme et son contact du corps lus par la Condition `armeAdverse` (LRCC 23 l.245) ; `onAttacked` : le
 *  porteur vient d'être la cible d'une attaque d'arme résolue, touché ou non, avec les mêmes faits (LDB 48 l.134) ;
 *  `onWoundLoss` : quand le porteur PERD des PB ;
 *  `onRoundStart` : au début de son Round ; `onStartled` : magie / bruit fort ; `onKill` : adversaire
 *  mis hors de combat ; `onGainCondition` : le porteur vient de GAGNER un État (filtré par `etat` —
 *  Mâchoires d'acier : « chaque fois que vous gagnez un État Sonné »).
 *  `onWoundLoss` se produit pour TOUTE perte de PB (coup, Sort, op, entretien), sans type d'attaque (LDB 85 l.310).
 *  `onCrit` : chaque Blessure critique non létale infligée, et le Critique refusé par une coque routière,
 *  où seuls les effets `coupCritique` jouent (EDOC 047 l.25 ; #4202) ; son origine voyage dans le contexte
 *  (`origine`) et un effet `coupCritique` s'y restreint au Coup Critique.
 *  `onMortDuMaitre` : le propriétaire de la bête porteuse vient de mourir, sous la même garde que `onDeath`, où que soit
 *  la bête. ADE3 70 l.49
 *  `onZeroWounds` : les Blessures du porteur viennent de tomber à 0, debout ou non, avant `onSlain`. LDB 85 l.98 ; EDOC 104 l.52 ; #5578
 *  `onSlain` : le porteur vient d'être mis HORS DE COMBAT (`isOutOfAction`) par n'importe quel chemin, fuite,
 *  reddition et Destin compris ; `onKill` est émis en même temps sur son auteur (`misHorsDeCombatPar`) quand il est
 *  debout et adversaire. `onDeath` : le porteur vient de MOURIR (`dead`), sans `onKill`. Chacun est émis UNE fois
 *  par bascule (gardes `zeroNotifie`, `slainNotified`, `mortNotifiee`), par le balayage `constaterLesMisesHorsDeCombat`. #5347
 *  `onMutation` : la Corruption du porteur vient de lui donner une mutation (`finishMutation`). EDOC 104 l.78
 *  `onCorpseFound` : le porteur finit son tour au contact d'un cadavre récent qu'il n'a ni déjà rencontré
 *  (`cadavresRencontres`) ni mis lui-même hors de combat (`misHorsDeCombat`), une fois par tour (`fireTurnEndTriggers`,
 *  règle maison `combat-cadavre-recent`). LDB 85 l.17 ; #5576
 *  Cycle de vie du COMBAT (au point de hook correspondant — cf. `combatHooks`) : `onCombatStart` (le
 *  combat débute), `onCombatEnd` (le combat se résout, AVANT l'écran de victoire), `onRoundEnd` (fin de
 *  Round, après l'entretien), `onTurnStart`/`onTurnEnd` (début/fin du tour du porteur).
 *  Cycle de l'HORLOGE de campagne (émis par `noyau/clockHooks`) : `onHorloge` — à chaque échéance de sa période
 *  `tousLes` que l'avance de l'horloge franchit, rattrapage compris (trois jours sautés = trois émissions d'un effet
 *  quotidien) ; `onWake` (`runDailyUpkeep`) — au RÉVEIL, c'est-à-dire le jour d'une nuit JOUÉE
 *  (`lastNightDay`) seulement, ou à l'aube d'un dormeur d'une compagnie au monde, le groupe engagé compris sous un
 *  tour de campagne : une avance d'horloge de 24 h sans sommeil ne l'émet pas.
 *  La taxonomie du recensement d'événements de combat (`src/combat-event-emission-coverage.test.ts`) en dérive. */
export const effectTriggerSchema = enumNomme({
  onHit: 'À la touche',
  onCrit: 'Sur un Critique',
  /** Le PORTEUR vient de subir une Blessure critique non létale ; sa Localisation voyage dans le contexte. FOB 15 l.9 */
  onCritSubi: 'En subissant un Critique',
  onWoundLoss: 'En perdant des PB',
  onSlain: 'À sa mise hors de combat',
  onDeath: 'À sa mort',
  /** Un être meurt en portant un État (`etat`) dû à un Sort du PORTEUR, quel que soit le tueur (`notifySlain`). VDM 55 l.25 */
  onMortDUnAffecte: 'À la mort d’un être que son Sort affecte',
  onZeroWounds: 'À 0 Blessure',
  /** Le PORTEUR vient de regagner des Blessures (`applyHealWounds`), au balayage qui suit. ADE II 13 l.107 */
  onBlessuresRegagnees: 'En regagnant des Blessures',
  onMutation: 'En gagnant une Mutation de Corruption',
  onMortDuMaitre: 'À la mort de son propriétaire',
  onRoundStart: 'Au début du Round',
  onStartled: 'Surpris (magie / bruit)',
  onKill: 'En tuant un adversaire',
  onCorpseFound: 'En tombant sur un cadavre récent',
  onCharged: 'Quand Chargé',
  onHitTaken: 'Quand touché',
  onAttacked: 'Quand attaqué',
  onGainCondition: 'En gagnant un État',
  /** Un Trait Psychologique du PORTEUR, inactif jusque-là, vient de l'emporter (op `beginPsych`), filtré par `psychType`. HEPG 49 l.45 */
  onEtatPsychologique: 'En entrant dans un état psychologique',
  onCombatStart: 'Au début du combat',
  /** Le PORTEUR prend en main une arme qu'il ne tenait pas (`tenirLaPanoplie`) ; celle de l'ouverture, `onCombatStart`. ADE II 21 l.223 */
  onDegaine: 'En dégainant',
  onCombatEnd: 'À la fin du combat',
  onRoundEnd: 'À la fin du Round',
  onTurnStart: 'Au début de son tour',
  onTurnEnd: 'À la fin de son tour',
  /** Le PORTEUR entre, de lui-même ou parce qu'elle avance, dans l'aura qui projette l'effet (`franchirLesAuras`). DPG 34 l.331 */
  onEntreeDansLAura: 'En entrant dans l’aura',
  /** Le PORTEUR vient de faire un bruit fort (`effrayerDuBruit`). LDB 48 l.635 ; LDB 42 l.213 */
  onBruit: 'En faisant un bruit fort',
  onHorloge: 'À intervalle régulier',
  /** Le PORTEUR vient de se déplacer de lui-même (`emettreLeDeplacement`), ni recul, ni écart, ni téléportation, ou de rejoindre une Scène
   *  d'une bataille de masse (`traverserLeChamp`). LDB 48 l.645 ; ADE II 29 l.205, l.211 */
  onDeplacement: 'En se déplaçant',
  onWake: 'Au réveil',
  /** Le PORTEUR, endormi d'un Inconscient à durée, vient d'être réveillé par une attaque (`wake-sleeper`). MSRC 10 l.157 */
  onReveilDuDormeur: 'Réveillé de force',
  /** L'arme du PORTEUR gagne un Test opposé de Corps à corps, en attaque ou en parade, contre `armeVisee`, celle de la victime. DPG 34 l.85 */
  onTestDArmeGagne: 'En gagnant avec l’arme un Test opposé de Corps à corps',
  onAttackResolved: 'Après une attaque résolue',
  /** Le Test opposé de l'attaque du PORTEUR est remporté par sa cible. AA 85 l.30 */
  onAttaquePerdue: 'En perdant le Test opposé de son attaque',
  onCastResolved: 'Après une incantation résolue',
  /** Une créature que le PORTEUR a invoquée (victime) vient d'arriver (`accueillirLesInvoques`). VDM 12 l.295 ; LDB 50 l.94 */
  onInvocation: 'À l’arrivée d’une créature qu’il a invoquée',
  onMiscast: 'Sur une Imparfaite',
  /** Le Sort du PORTEUR vient d'être dissipé, à son lancer (`applyCast`) ou plus tard (`appliquerLaDissipation`). TOS 27 l.19 */
  onSonSortDissipe: 'Quand son Sort est dissipé',
  /** Le Rituel du PORTEUR finit sans être lancé (`poursuivreLeRituel`). TOS 27 l.19 */
  onRituelRompu: 'Quand son Rituel est rompu',
  /** Le PORTEUR vient de dissiper par la Force Mentale le Sort (`sortDissipe`) de la victime. DPG 34 l.225 */
  onSortDissipe: 'En dissipant un Sort par sa Résistance à la Magie',
  /** Un adversaire, en `victime`, vient de réussir un Sort (`sortLance`), ses Contre-sorts joués, avant qu'il n'agisse (`eprouverLeSortAcquis`). VDM 96 l.101 */
  onSortAdverse: 'Quand un adversaire réussit un Sort',
  /** Le PORTEUR vient de gagner la ruse de son Talent contre la victime (`jouerLaRuse`), au DR net du Test opposé. LDB 10 l.95, l.362, l.451 ;
   *  CRB 021 l.199 */
  onRuse: 'En trompant un adversaire par sa ruse',
  /** Le PORTEUR vient d'être arrosé à pleine contenance (`aspergerDEau`). VDM 63 l.65 */
  onAsperge: 'Arrosé d’eau',
  /** Une rencontre du voyage survient au groupe du PORTEUR (`jouerLaRencontre`). DSLF 079 l.69 */
  onRencontre: 'À une rencontre du voyage',
  /** Le trajet du PORTEUR s'achève à son lieu d'arrivée. DSLF 079 l.69 */
  onFinDuVoyage: 'À la fin du voyage',
  /** Le PORTEUR débusque la cible cachée qu'il chasse (`avancerLaPiste`). ISS 11 l.61 */
  onProieTrouvee: 'En trouvant sa proie',
  /** La touche du PORTEUR en mode Battement vient de battre la lame de la victime (`hitModifiers`). CRB 021 l.63 */
  onBattement: 'En battant la lame d’un adversaire',
  /** Le PORTEUR vient de prêter la protection de son bouclier à la victime, un allié (`transmettreLaProtection`). CRB 021 l.592 */
  onProtectionPretee: 'En prêtant la protection de son bouclier',
  /** La réserve du PORTEUR, un véhicule, est hors de sa plage sûre (`Jauge.surete`) : au passage pendant un Tour, au geste
   *  d'un servant qui l'en éloigne, et au début de chaque Round (`noyau/combat/roundHooks.ts`). EW 18 l.13-15 */
  onHorsSurete: 'Sa réserve hors de sa plage sûre',
  /** Le véhicule du PORTEUR, la victime, vient de subir en marche un coup critique ou de tomber à 0 Blessure, une fois par coup
   *  (`eprouverLaConduite`, `noyau/problemeDeVehicule.ts`). SWC 05 l.55 ; EDOC 047 l.25 */
  onVehiculeBrise: 'Son véhicule brisé en marche',
  /** Le PORTEUR, un véhicule, est lancé ou roule plus vite que le pas (`forcer`, `noyau/conduiteDeCoque.ts`). EDOC 044 l.99 */
  onAllureForcee: 'Lancé plus vite que le pas',
  /** Le PORTEUR vient de désarmer la victime, dont l'arme tenue (`armeVisee`) tombe par `onLacher` (`jouerLeDesarmement`). CRB 021 l.195 */
  onDesarmement: 'En désarmant un adversaire',
  onDesarme: 'En étant désarmé de cette arme',
  /** Le premier à prendre sur le corps du PORTEUR mort, en `victime` (`jouerLaDepouille`). VDM 57 l.179 */
  onDepouille: 'Dépouillé, mort',
  /** Le PORTEUR vient de désarmer la victime et saisit au vol son arme tenue (`armeVisee`). CRB 021 l.195 */
  onSaisieEnLAir: 'En saisissant au vol l’arme d’un adversaire désarmé',
  /** Le PORTEUR est touché en mêlée alors que son Test opposé de défense a réussi (`jouerLApresCoup`) ; `elanEnJeu` dit s'il
   *  avait le Momentum avant la touche. CRB 021 l.522 */
  onToucheMalgreLaDefense: 'Touché malgré sa défense réussie',
  /** LDB 48 l.432 */
  onSauvegarde: 'En ignorant un coup par une sauvegarde',
  /** Le PORTEUR vient d'ÉCHOUER un Test (n'importe lequel : combat, scène, entretien) — `ctx.issue.sl` = le
   *  DR de l'échec (négatif). Les paliers de gravité s'expriment en DONNÉE via la Condition `slThreshold`
   *  (jamais de bande codée en dur au moteur) : Crampes abdominales (MSRC 56 l.9-15) réagissent à
   *  `slThreshold(≤-2)`/`(≤-4)`/`(≤-6)`. Émis par `jouerLIssueDuTest` (noyau/triggeredEffects), qui garde
   *  la RÉ-ENTRANCE (un Test résolu PENDANT le traitement ne ré-émet jamais). */
  onOwnTestFailed: 'En échouant à un Test',
  /** Le PORTEUR vient de RÉUSSIR un Test ; `ctx.issue.sl` est son DR. LDB 17 l.81 */
  onOwnTestPassed: 'En réussissant un Test',
  /** Le PORTEUR vient d'utiliser l'objet qui porte l'effet, et lui seul (`utiliserLObjetPorte`) : un usage payé (`payerLUsage`), ou, une fois par
   *  combat, l'arme qui attaque et la protection qui encaisse (`objetsEnCombat`). ADE II 21 l.162, l.169, l.210 */
  onObjetUtilise: 'En utilisant l’objet',
  /** Un Sort lancé vient de viser le PORTEUR (`applyCast`), son auteur en `victime`. TT 11 l.108 */
  onSortSubi: 'Quand un Sort le vise',
  /** Le PORTEUR vient de gagner de la Corruption (`gainCorruption`). HEPG 16 l.23 */
  onGainDeCorruption: 'En gagnant un Point de Corruption',
  /** Un autre vient de gagner de la Corruption que le PORTEUR a provoquée (`SuiteDeCorruption.auteurId`). EDOC 084 l.167 */
  onCorruptionProvoquee: 'Quand un autre gagne un Point de Corruption de son fait',
  /** Le PORTEUR vient de s'en prendre à la victime : attaque résolue, Au contact, empoignade, manœuvre, tir ou sort hostile
   *  (`jouerLAgression`). LDB 40 l.25-31 */
  onAgression: 'En s’en prenant à quelqu’un',
  /** La victime vient de s'en prendre au PORTEUR (`jouerLAgression`). LDB 43 l.281 */
  onAgresse: 'Quand on s’en prend à lui',
  /** Le PORTEUR vient de porter un objet ou de le prendre en main (`jouerLePort`). LDB 40 l.25-31 */
  onPort: 'En portant ou prenant en main un objet',
  /** Le PORTEUR vient d'accomplir une Activité (`jouerLActivite`). LDB 40 l.25-31 */
  onActivite: 'En accomplissant une Activité',
  /** Le PORTEUR vient d'acheter une Augmentation de Caractéristique (`jouerLAugmentation`). MDG 51 l.71-73 */
  onAugmentation: 'En augmentant une Caractéristique',
  /** Le PORTEUR boit de l'alcool, avant le Test qu'il en passe (`fireBoisson`). DPG 21 l.127 */
  onBoisson: 'En buvant de l’alcool',
  /** Le PORTEUR a décidé l'issue d'un Test (op `issueDeSeance`), le Test clos : ne joue que les effets de l'entité dont vient
   *  l'usage (`jouerLIssueChoisie`). HEPG 17 l.21 */
  onIssueChoisie: 'Après un Test dont il a décidé l’issue',
  /** Le PORTEUR va entrer dans un lieu de la nature `entree` (`noyau/entree.ts`). VDM 61 l.21 ; VDM 67 l.20 */
  onAvantDEntrer: 'Avant d’entrer',
  /** Le PORTEUR vient de commettre un délit (op `delit`, `commettre`, `noyau/justiceFlow.ts`). GF p.120 */
  onDelit: 'En commettant un délit',
});


/** La nature d'un lieu où entre un porteur (`onAvantDEntrer`). VDM 61 l.21 ; VDM 67 l.20 */
export const natureDEntreeSchema = enumNomme({ batiment: 'un bâtiment', eaux: 'un bateau, ou une grande étendue d’eau' });
export type NatureDEntree = z.output<typeof natureDEntreeSchema>;

/** Le marin ÉPINGLÉ à un rôle d'équipage (`Combatant.shipRole`) : cible d'un coup d'équipage, et d'une
 *  feuille `ops` de scène (`EffectOp.on`, `CibleDeRole`). MSRC 29 l.43 ; MDG 79 l.94 */
export const cibleDeRoleSchema = nommerChamps(z.strictObject({ role: ref('crewRole') }), { role: { label: "rôle" , texte: { regime: "technique",usage: "référence mécanique résolue au catalogue"} } });

/** Les héros qui CHOISISSENT d'être visés, chacun à son siège (`prompt`) : cible d'une feuille `ops` de scène
 *  (`EffectOp.on`, `CibleDeVolontaires`). MDG 79 l.75 */
export const cibleDeVolontairesSchema = nommerChamps(z.strictObject({ volontaires: z.string().min(1) }), { volontaires: { label: "volontaires" , texte: { regime: "designation"} } });

/**
 * QUI encaisse un coup à l'ÉQUIPAGE — les trois désignations que les livres impriment, et rien
 * d'autre :
 *  - `{ poste }` : l'équipage d'une pièce de la première des `familles` que la coque porte, de toute pièce sans elles, que
 *    `horsService` met hors service (`MDG 70 l.109` ; `EW 17 l.32`) ;
 *  - `{ stations }` : la ou les PRÉSENCES nommées (`stations.json`) — `MDG 70 l.29/l.62/
 *    MDG 70 l.79/l.99`, `MSRC 29 l.35/l.39/l.51`. Une rangée qui frappe deux présences d'une même
 *    épreuve les liste (`MDG 70 l.29`), elle ne se dédouble pas en deux coups ;
 *  - `{ role }` : le seul cas où le livre nomme un RÔLE d'équipage (`MSRC 29 l.43`) ;
 *  - `{ occupants }` : tous ceux que porte la coque, ou un seul au hasard (`EDOC 047 l.34, l.38`), d'un `bord` du véhicule
 *    (`EW 17 l.24`), ou un d'eux ou un élément du chargement (`EDOC 047 l.38`), ou tous et ceux qui la
 *    tirent (`SWC 05 l.165`).
 * Résolution : `applyCrewHit` (`src/engine/shipCritical.ts`) compare l'ÉPINGLAGE du joueur
 * (`Combatant.station` / `Combatant.shipRole`) — jamais une inférence par Compétence.
 */
export const crewTargetSchema = z.union([
  nommerChamps(z.strictObject({
    poste: nommerChamps(z.strictObject({ familles: famillesDEnginSchema.optional(), horsService: z.literal(true).optional() }), {
      familles: { ...FAMILLES_DENGIN, hint: 'Absentes : toutes' },
      horsService: { label: 'pièce mise hors service', hint: 'Parmi celles en état : elle ne tire plus' },
    }),
  }), { poste: { label: "poste" } }),
  nommerChamps(z.strictObject({ stations: refs('station', { min: 1 }) }), { stations: { label: "présences" , texte: { regime: "technique"} } }),
  cibleDeRoleSchema,
  nommerChamps(z.strictObject({ occupants: enumNomme({ tous: 'Tous', un: 'Un, au hasard', unOuChargement: 'Un, ou un élément du chargement, au hasard', attelageCompris: 'Tous, bêtes de l’attelage comprises' }), bord: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).optional() }).refine((v) => v.bord === undefined || v.occupants === 'un', { path: ['bord'], message: 'Seul un occupant tiré au hasard se cherche à un bord.' }), {
    occupants: { label: "occupants" }, bord: { label: 'bord', hint: 'Le bord du véhicule où l’occupant se tire ; absent : tous', texte: { regime: 'technique' } },
  }),
]);
