// Whitelist PARTAGÉE du garde « exclusivité du seam de jet » (#274) — SOURCE UNIQUE consommée par
// `src/noyau/roll-seam-exclusivity-guard.test.ts` (Vitest, refus) ET `scripts/git-hooks/pre-commit.mjs`
// (avertissement au commit). Deux listes DISJOINTES, de nature différente :
//
//  1. `ROLL_SEAM_CORE` — exclusion de PRINCIPE : ces fichiers SONT le seam (la porte, la fabrique, le
//     séquenceur, les résolveurs de spec, le pont de Test déclenché en combat). Leur `rollTest(`/
//     `TestOutcome.seal(` est le foyer que le garde protège, pas un contournement : les exclure n'est
//     pas une exemption mais la définition du périmètre. Aucun compte : cette liste ne décroît pas.
//  2. `ROLL_SEAM_PHASE2_STOCK` — stock MESURÉ de sites restant à router par le seam (#918 phase 2),
//     fichier → nombre de sites. Le compte est VÉRIFIÉ par le test : un site de plus dans un de ces
//     fichiers est rouge, et un site migré exige de mettre le compte à jour ICI. Cette liste décroît
//     jusqu'à disparaître ; on n'y ajoute pas de fichier.
//     DEUX sorties LÉGITIMES du stock, pas une seule : (a) `openRoll` — le jet est SURFACÉ (policy
//     M/V/I) ; (b) `rollSansPilote` (`rollSeam.ts`) — le call-site a DÉJÀ établi qu'aucun humain ne
//     contrôle l'acteur, le jet reste inline mais l'invariant (« pas de jet silencieux d'un acteur
//     `humanControlled` ») est asserté dans le noyau au lieu d'être bricolé au call-site. La phase 2a
//     a fait 51 → 39 par la voie (b) sur 12 sites (roundHooks 4→1, turnHooks 1→0, combatFlow 10→5,
//     shipwreck 2→0, travelFlow 7→6).
//
// Les formes (S) « position de spec » et (M) « dé de monde » ne sont pas des entrées de liste : elles
// sont reconnues STRUCTURELLEMENT par le scanner (cf. en-tête de `rollSeamExclusivity.mjs`).
//
// (M) n'est pas un trou muet (#1426) : une exemption STRUCTURELLE ne laisse par construction aucune
// liste visible, donc `WORLD_DIE_SUBTRACTED_STOCK` (plus bas) PUBLIE ce qu'elle soustrait, fichier par
// fichier ; il est une DETTE À CIBLE ZÉRO (patron `ROLL_SEAM_PHASE2_STOCK`), jamais un registre d'équilibre :
// chaque entrée porte sa raison et MEURT par migration vers l'une des trois portes du canal
// (`rollSeam.openWorldTest` surfacé, `cascade.rollTableStep` en table, `engine/dice.deMonde`
// silencieux). Liste vide, le compteur est une garde ANTI-RÉCIDIVE : tout nouveau
// `d100(` blanchi par (M) hors `src/engine/**` est rouge NOMINATIVEMENT.

/** Le seam lui-même — exclusion de principe, sans compte. @type {Set<string>} */
export const ROLL_SEAM_CORE = new Set([
  'src/noyau/rollSeam.ts',
  'src/noyau/rollFlowFactory.ts',
  'src/noyau/cascade.ts',
  'src/noyau/rollFlowSpecs.ts',
  'src/noyau/combat/triggeredTest.ts',
]);

/** Stock à résorber (#918 phase 2) : fichier → nombre de sites MESURÉ. @type {Map<string, number>} */
export const ROLL_SEAM_PHASE2_STOCK = new Map([
  ['src/noyau/combat/roundHooks.ts', 1],
  ['src/noyau/combatEffects.ts', 1],
  ['src/noyau/combatManeuvers.ts', 2],
  ['src/noyau/massBattleFlow.ts', 1],
  ['src/noyau/pursuitFlow.ts', 1],
  ['src/noyau/seaVoyageFlow.ts', 1], // le jet de l'adversaire d'une Poursuite (`rollTest` de `VOILE_DU_POURSUIVANT`)
  ['src/noyau/shipManeuver.ts', 1],
  ['src/noyau/triggeredEffects.ts', 1],
]);

/**
 * (M) CE QUE L'EXEMPTION « DÉ DE MONDE » SOUSTRAIT (#1426) — fichier → nombre de sites `d100(` que le
 * scanner blanchit STRUCTURELLEMENT, hors `src/engine/**` (le moteur reçoit un rng, il ne décide pas
 * du surfaçage : ses sites sont déjà inventoriés à leur CALL-SITE dans `ENGINE_DELEGATED_ROLL_STOCK`,
 * les compter ici serait un double compte).
 *
 * DETTE À CIBLE ZÉRO, comme `ROLL_SEAM_PHASE2_STOCK` : chaque entrée nomme le ticket qui l'emporte et
 * disparaît par migration vers une porte du canal — jamais par relèvement du compte. Le test
 * (`roll-seam-exclusivity-guard.test.ts`) vérifie le compte À L'UNITÉ dans les DEUX sens : un site de
 * plus est une régression NOMMÉE, un site migré doit être soldé ici, une entrée retombée à 0 est
 * PÉRIMÉE. Mesure au scanner CANONIQUE (`scanRollSeamExclusivity(..., { includeExcluded: true })`),
 * jamais un fork instrumenté — deux comptes du même stock divergent toujours.
 *
 * @type {Map<string, { n: number, why: string }>}
 */
export const WORLD_DIE_SUBTRACTED_STOCK = new Map([
  // VIDE — la forme (M) ne soustrait RIEN hors `src/engine/**` (#1426). Le compteur est une garde
  // ANTI-RÉCIDIVE, et c'est le test qui le rend mordant (tout fichier
  // mesuré et absent d'ici est rouge NOMINATIVEMENT). Une entrée ne se rajoute pas pour « faire
  // passer » un site : elle se rajoute avec le ticket qui l'emporte, ou le site se route par une des
  // trois portes du canal.
]);

/** @type {Set<string>} */
export const ROLL_SEAM_FILE_WHITELIST = new Set([...ROLL_SEAM_CORE, ...ROLL_SEAM_PHASE2_STOCK.keys()]);

/** Racine du JEU que balaient les gardes du seam (#274) et du rng vivant (#370) :
 *  l'outillage hors d'elle (`scripts/**`) ne joue aucun jet de partie, il n'a pas de policy de surfaçage. */
export const RACINE_DU_SEAM = 'src';

/** @param {string} rel @returns {boolean} */
export function rollSeamExcluded(rel) {
  return !rel.startsWith(`${RACINE_DU_SEAM}/`) || rel.startsWith('src/engine/') || ROLL_SEAM_FILE_WHITELIST.has(rel);
}

/**
 * Entrée de stock : nombre de sites MESURÉ, `kind`, et ce qui le justifie. Le `kind` porte
 * l'INVARIANT de l'entrée — sans lui, « cette liste décroît » (en-tête de `ROLL_SEAM_PHASE2_STOCK`)
 * ne vaut que pour une partie des entrées, et un lot futur ne sait pas laquelle doit tomber à zéro.
 * TROIS états, VÉRIFIÉS par le test (#1070) :
 *  - `'dette'`     — TOUS les sites doivent disparaître ; `porteurs` rattache chaque nom MESURÉ à UN ticket.
 *  - `'canonique'` — aucun site ne bouge ; `why` COMMENCE par « canonique » et dit la raison mesurée.
 *  - `'mixte'`     — l'entrée porte les deux natures : `porteurs` pour la dette, `why` pour le reste.
 * Ce fichier est un registre PORTEUR (`scripts/hooks/registres-porteurs.json`) : un ticket qu'il nomme
 * encore ne se ferme pas.
 * @typedef {{ n: number, kind: 'dette', porteurs: Record<string, string[]> }
 *   | { n: number, kind: 'canonique', why: string }
 *   | { n: number, kind: 'mixte', porteurs: Record<string, string[]>, why: string }} StockEntry
 */

// ===========================================================================================
// REGISTRE DES CHEMINS DE JET (#1066) — la POLICY des deux familles neuves scannées par
// `rollSeamExclusivity.mjs` (`scanPendingJetFabrication`, `engineRollerExports` +
// `scanEngineDelegatedRoll`), plus l'énumération des familles CANONIQUES d'ouverture de jet.
// SOURCE UNIQUE : le test Vitest la VÉRIFIE (compte mesuré = compte déclaré, aucune entrée sans
// justification, aucune entrée périmée) et la doc `docs/registre-jets.md` en est DÉRIVÉE.
// ===========================================================================================

/**
 * (F) FABRICATION D'UN PENDING DE JET — fichier → { sites mesurés, kind, justification }.
 * Population figée AVANT le lot d'affichage #1064 : ce qui n'est pas ici est une régression.
 * @type {Map<string, StockEntry>}
 */
export const PENDING_JET_FABRICATION_STOCK = new Map([
  ['src/noyau/acteDeSoin.ts', { n: 1, kind: 'dette', porteurs: { '#1474': ['pendingHeal'] } }],
  ['src/noyau/combatEffects.ts', { n: 1, kind: 'canonique', why: 'canonique : le corps d\'`openSkillTest` — LA fabrique du `pendingTest` de la famille Flow authorée, le pending y est monté UNE fois pour tous ses appelants.' }],
  ['src/noyau/interludeFlow.ts', { n: 1, kind: 'dette', porteurs: { '#1474': ['pendingActivity'] } }],
]);

/**
 * (D) ROULAGE DÉLÉGUÉ AU MOTEUR — fichier → { call-sites mesurés, kind, justification }. Un site = un
 * appel, depuis `src/state`/`src/ui`, d'un export de `src/engine` qui roule (liste DÉRIVÉE par
 * `engineRollerExports`, clôture transitive). Les fichiers de `ROLL_SEAM_CORE` sont hors périmètre
 * (ils SONT le seam) ; la forme (S) « position de spec » garde son exclusion structurelle.
 * @type {Map<string, StockEntry>}
 */
export const ENGINE_DELEGATED_ROLL_STOCK = new Map([
  ['src/noyau/combat/roundHooks.ts', { n: 1, kind: 'dette', porteurs: { '#1474': ['bleedDeathRoll'] } }],
  ['src/noyau/combatEffects.ts', { n: 1, kind: 'dette', porteurs: { '#1474': ['calmeDAcquisition'] } }],
  ['src/noyau/combatFlow.ts', { n: 13, kind: 'mixte', porteurs: { '#1474': ['lancerDeLaSecondeMain', 'rollMeleeDefender'] }, why: 'canonique pour les confrontations déjà affichées : `resolveRanged` et `resolveMelee` de `resolveAttack`, `rollDisengageAttack`, `rollGrappleForce` de `startGrapple`, `resolveMagicMissile` et `resolveCasting` de `lancerLIncantation`, `rollMeleeAttacker` de `maybeOpenDefense`, `rollRangedAttacker`.' }],
  ['src/noyau/combatSetup.ts', { n: 1, kind: 'dette', porteurs: { '#1474': ['initiativeOrder'] } }],
  ['src/noyau/combatSlice.ts', { n: 3, kind: 'mixte', porteurs: { '#1474': ['calmeDAcquisition'] }, why: 'canonique : la Volée en table (`resolveVolley` d\'`applyBatteryVolley`) et le Test d\'équipage d\'un navire piloté par l\'IA (`resolveCrewTestByRoles` de `tirerLaBordee`).' }],
  ['src/noyau/landMarketFlow.ts', { n: 4, kind: 'canonique', why: 'canonique pour 4 sites. `rollFindMerchant`/`rollCargoQuantity` peuplent la HALLE à l\'arrivée (`ouvrirLeMarche`, MSRC 13 l.22-42) par le CANAL des dés de monde, la fenêtre de LOT (#1426, `etalLotFlow`) : chaque dé y est une rangée posable. Les 2 `rollMerchantOpposition` (achat `acheterALaHalle`, vente `ouvrirLeMarchandageDeVente`) gèlent le jet du marchand à l\'ouverture de l\'étape de Marchandage (`meta.opposed`, `oppositionDuMarchand`), que la cascade résout contre le jet du héros (`resoudreOppositionDeCascade`, #4810). MSRC 13 l.127, l.158' }],
  ['src/noyau/lieuFlow.ts', { n: 1, kind: 'canonique', why: 'canonique : le `rollMerchantOpposition` du Marchandage d\'une offre d\'établissement (`prendreLOffreDuService`) gèle le jet du marchand à l\'ouverture de l\'étape de Marchandage (`meta.opposed`, `oppositionDuMarchand`), que la cascade résout contre le jet du héros (`resoudreOppositionDeCascade`, #4810), patron `acheterAuPort`. Lustria 86 l.40 ; MDG 15 l.337' }],
  ['src/noyau/massBattleFlow.ts', { n: 1, kind: 'dette', porteurs: { '#7094': ['resolveClash'] } }],
  ['src/noyau/merchantFlow.ts', { n: 2, kind: 'mixte', porteurs: { '#7588': ['rollStock'] }, why: 'canonique : le `rollMerchantOpposition` de `ouvrirMarchandage` gèle le jet du marchand ou du vendeur à l\'ouverture de l\'étape de Marchandage (`meta.opposed`, `oppositionDuMarchand`), que la cascade résout contre le jet du héros (`resoudreOppositionDeCascade`, #4810). LDB 59 l.43' }],
  ['src/noyau/outOfCombatUpkeep.ts', { n: 1, kind: 'dette', porteurs: { '#1474': ['bleedDeathRoll'] } }],
  ['src/noyau/portFlow.ts', { n: 2, kind: 'canonique', why: 'canonique : les 2 `rollMerchantOpposition` (achat `acheterAuPort`, vente `openPortSellBargainStep`) gèlent le jet du marchand à l\'ouverture de l\'étape de Marchandage (`meta.opposed`, `oppositionDuMarchand`), que la cascade résout contre le jet du héros (`resoudreOppositionDeCascade`, #4810). MDG 15 l.335, l.385' }],
  ['src/noyau/restFlow.ts', { n: 1, kind: 'dette', porteurs: { '#1474': ['restRecovery'] } }],
  ['src/noyau/riverVoyageFlow.ts', { n: 2, kind: 'dette', porteurs: { '#7080': ['deMonde', 'resolveRiverImpact'] } }],
  ['src/noyau/seaVoyageFlow.ts', { n: 2, kind: 'dette', porteurs: { '#7080': ['deMonde'] } }],
  ['src/noyau/monde/shipBattery.ts', { n: 1, kind: 'dette', porteurs: { '#1474': ['resolveCrewTestByRoles'] } }],
  ['src/noyau/shipCrew.ts', { n: 1, kind: 'dette', porteurs: { '#7080': ['deMonde'] } }],
  ['src/noyau/tavernFlow.ts', { n: 1, kind: 'canonique', why: 'canonique : `rollTavernTest` est la primitive `roll*` à UN SEUL jet extraite en #370 — elle ne roule QUE le côté ADVERSAIRE ABSTRAIT (la salle), et seulement quand aucun héros ne tient ce camp : deux héros ouvrent une BANDE où chacun joue SON jet par le seam (#1279 S1). Un site : le gel à l\'ouverture de la manche (fabrique du socle de séquence).' }],
  ['src/noyau/travelFlow.ts', { n: 2, kind: 'dette', porteurs: { '#1474': ['forcedPaceBeastCheck'], '#5859': ['forcedMarchTest'] } }],
]);

/**
 * TOUT DÉ TIRÉ HORS PORTE (#1508) — fichier → { sites MESURÉS par la garde sœur, kind, justification }.
 * Un site = un APPEL où le DÉ TOMBE dans un fichier consommateur : une primitive de `engine/dice`
 * importée, un `.int(` de RNG, ou un export de `src/engine` derrière lequel un dé tombe, dans son corps
 * ou dans ce qu'il appelle du moteur (`scanDesHorsPorte` + `engineDiceRollers`, `rollSeamExclusivity.mjs`).
 *
 * POURQUOI CETTE LISTE EXISTE : la garde d'exclusivité (#274) ne connaît que le FORGEAGE d'un Test
 * (`rollTest`/`d100`/`TestOutcome.seal`) — une magnitude, une dispersion, une désignation lui sont
 * invisibles par construction, et 60 des 75 lignes de dé de `src/state`+`src/ui` ne comptaient nulle
 * part au 2026-09-04. La doctrine utilisateur du 2026-09-04 (« tous les jets passé par le même point
 * d'entrée, il est inutile de se demander si le jeu est configuré pour ») ne laisse aucune classe de
 * dé hors de la porte : ce stock est donc une DETTE À CIBLE ZÉRO, au patron de
 * `ROLL_SEAM_PHASE2_STOCK`. Aucune entrée ne justifie une règle ; elles MESURENT.
 *
 * Le test (`roll-seam-exclusivity-guard.test.ts`) vérifie le compte À L'UNITÉ dans les DEUX sens : un
 * site de plus est une régression NOMMÉE, un site migré se solde ICI, une entrée retombée à 0 est
 * PÉRIMÉE, et un fichier mesuré ABSENT d'ici est rouge nominativement.
 *
 * PÉRIMÈTRE : hors `src/engine/**` (le moteur reçoit un rng, il ne surface pas — règle 3) et hors
 * `ROLL_SEAM_CORE` (ces fichiers SONT la porte).
 *
 * @type {Map<string, StockEntry>}
 */
export const DES_HORS_PORTE_STOCK = new Map([
  ['src/data/schemas/catalogue/mutations.ts', { n: 1, kind: 'dette', porteurs: { '#7587': ['rollDice'] } }],
  ['src/data/schemas/catalogue/obsessions.ts', { n: 1, kind: 'dette', porteurs: { '#7587': ['rollDice'] } }],
  ['src/data/pregens.ts', { n: 3, kind: 'dette', porteurs: { '#7589': ['buildInventory', 'heroDeFiche', 'sommeTiree'] } }],
  ['src/noyau/activityIssue.ts', { n: 1, kind: 'dette', porteurs: { '#7587': ['applyOps'] } }],
  ['src/noyau/monde/aiSpellValue.ts', { n: 1, kind: 'dette', porteurs: { '#7587': ['applyOps'] } }],
  ['src/noyau/combat/flowEval.ts', { n: 1, kind: 'dette', porteurs: { '#7587': ['applyOps'] } }],
  ['src/noyau/combat/recover.ts', { n: 1, kind: 'dette', porteurs: { '#7587': ['applyOps'] } }],
  ['src/noyau/combat/roundHooks.ts', { n: 4, kind: 'dette', porteurs: { '#1474': ['bleedDeathRoll', 'endOfRound', 'rollTest', 'rollWindsOfMagic'] } }],
  ['src/noyau/combatEffects.ts', { n: 17, kind: 'dette', porteurs: { '#1474': ['calmeDAcquisition', 'd100', 'tirerLaReactionAuStatut', 'tirerLeCapricieux'], '#6539': ['applyContraction', 'contractDiseaseOnce'], '#7080': ['drawWaterDisease'], '#7587': ['applyOps', 'resolveFormula', 'rng.int', 'rollDice', 'tirerLaTable'] } }],
  ['src/noyau/combatFlow.ts', { n: 43, kind: 'dette', porteurs: { '#1474': ['lancerDeLaSecondeMain', 'resolveCasting', 'resolveCritique', 'resolveMagicMissile', 'resolveMelee', 'resolveRanged', 'rng.int', 'rollDisengageAttack', 'rollGrappleForce', 'rollMeleeAttacker', 'rollMeleeDefender', 'rollRangedAttacker'], '#6539': ['applyContraction', 'epreuveDeContraction'], '#7587': ['applyOps', 'domainCasterOps', 'durationClockMinutes', 'resolveFormula'] } }],
  ['src/noyau/critiqueDeNavire.ts', { n: 1, kind: 'dette', porteurs: { '#7080': ['appliquerCritiqueDeNavire'] } }],
  ['src/noyau/combatManeuvers.ts', { n: 2, kind: 'dette', porteurs: { '#1474': ['rollTest'] } }],
  ['src/noyau/combatSetup.ts', { n: 3, kind: 'dette', porteurs: { '#1474': ['initiativeOrder', 'rng.int'] } }],
  ['src/noyau/combatSlice.ts', { n: 5, kind: 'dette', porteurs: { '#1474': ['calmeDAcquisition', 'fenetreDetermination', 'resolveCrewTestByRoles', 'resolveVolley', 'structureCombatant'] } }],
  ['src/noyau/corruptionFlow.ts', { n: 1, kind: 'dette', porteurs: { '#6080': ['attacherLaMutation'] } }],
  ['src/noyau/navireOps.ts', { n: 7, kind: 'dette', porteurs: { '#7587': ['compterLeFacteur', 'resolveFormula', 'tirerLaTable', 'tirerSigne'], '#7588': ['cargoBasePrice', 'rollRandomCargo'] } }],
  ['src/noyau/pousseeDeCombat.ts', { n: 1, kind: 'dette', porteurs: { '#7587': ['applyOps'] } }],
  ['src/noyau/encounterPsychFlow.ts', { n: 1, kind: 'dette', porteurs: { '#7587': ['applyOps'] } }],
  ['src/noyau/monde/etalLot.ts', { n: 2, kind: 'dette', porteurs: { '#7588': ['rng.int'] } }],
  ['src/noyau/innFlow.ts', { n: 1, kind: 'dette', porteurs: { '#7587': ['applyOps'] } }],
  ['src/noyau/interludeFlow.ts', { n: 6, kind: 'dette', porteurs: { '#7587': ['applyOps', 'roll'] } }],
  ['src/noyau/justiceFlow.ts', { n: 1, kind: 'dette', porteurs: { '#7587': ['resolveFormula'] } }],
  ['src/noyau/opsDuMonde.ts', { n: 3, kind: 'dette', porteurs: { '#7587': ['resolveFormula'] } }],
  ['src/noyau/landMarketFlow.ts', { n: 10, kind: 'dette', porteurs: { '#7588': ['landCargoBasePrice', 'rng.int', 'rollCargoQuantity', 'rollFindMerchant', 'rollMerchantOpposition', 'rollMerchantSkill', 'rollRandomLandCargo', 'rollTradeRumour'] } }],
  ['src/noyau/lieuFlow.ts', { n: 2, kind: 'dette', porteurs: { '#7588': ['rollMerchantOpposition', 'rollMerchantSkill'] } }],
  ['src/noyau/massBattleFlow.ts', { n: 6, kind: 'dette', porteurs: { '#7094': ['d100', 'resolveClash', 'rng.int', 'rollDice'], '#7587': ['applyOps'] } }],
  ['src/noyau/medicFlow.ts', { n: 6, kind: 'dette', porteurs: { '#6539': ['inciserLeSymptome'], '#7587': ['applyOps', 'd10', 'resolveWoundsHeal', 'rng.int'] } }],
  ['src/noyau/merchantFlow.ts', { n: 3, kind: 'dette', porteurs: { '#7588': ['fullStock', 'rollMerchantOpposition', 'rollStock'] } }],
  ['src/noyau/outOfCombatUpkeep.ts', { n: 2, kind: 'dette', porteurs: { '#1474': ['bleedDeathRoll', 'endOfRound'] } }],
  ['src/noyau/portFlow.ts', { n: 11, kind: 'dette', porteurs: { '#7588': ['cargoBasePrice', 'rng.int', 'rollCargoAvailability', 'rollMerchantOpposition', 'rollMerchantSkill', 'rollRandomCargo'] } }],
  ['src/noyau/possessionsFlow.ts', { n: 1, kind: 'dette', porteurs: { '#7588': ['possessionGrantsFromRefs'] } }],
  ['src/noyau/pursuitFlow.ts', { n: 1, kind: 'dette', porteurs: { '#1474': ['rollTest'] } }],
  ['src/noyau/restFlow.ts', { n: 5, kind: 'dette', porteurs: { '#1474': ['restRecovery'], '#6539': ['applyDiseaseEnd', 'differerLeTestDeFin', 'rng.int'], '#7587': ['applyOps'] } }],
  ['src/noyau/riverVoyageFlow.ts', { n: 7, kind: 'dette', porteurs: { '#7080': ['appliquerCritiqueDeNavire', 'deMonde', 'resolveRiverImpact', 'rollBarrage', 'rollRiverWind', 'tickRiverWindDay', 'tirer'] } }],
  ['src/noyau/seaVoyageFlow.ts', { n: 18, kind: 'dette', porteurs: { '#1474': ['rollTest'], '#6539': ['applyContraction'], '#7080': ['deMonde', 'resolveFastVoyage', 'rollCourseChange', 'rollDaysToNextEvent', 'rollPortEvent', 'rollSeaWeather', 'rollWindDirection', 'tickWindForceDay', 'tirer'], '#7587': ['applyOps', 'resolveFormula'] } }],
  ['src/noyau/sequenceCore.ts', { n: 2, kind: 'dette', porteurs: { '#7587': ['applyOps'] } }],
  ['src/noyau/monde/shipCollision.ts', { n: 2, kind: 'dette', porteurs: { '#7587': ['applyOps'] } }],
  ['src/noyau/shipCrew.ts', { n: 5, kind: 'dette', porteurs: { '#6539': ['applyContraction'], '#7080': ['deMonde'], '#7587': ['applyOps', 'recalcMorale'] } }],
  ['src/noyau/monde/shipDamage.ts', { n: 2, kind: 'dette', porteurs: { '#7587': ['applyOps'] } }],
  ['src/noyau/shipManeuver.ts', { n: 1, kind: 'dette', porteurs: { '#1474': ['rollTest'] } }],
  ['src/noyau/monde/spawn.ts', { n: 10, kind: 'dette', porteurs: { '#6080': ['attacherLaMutation'], '#7589': ['argentDuPnj', 'doterLePorteur', 'heroDeFiche', 'porterAuParcours', 'randomizeChars', 'rng.int', 'sortsDuPnj', 'traitsDuPorteur'] } }],
  ['src/noyau/monde/planDuNiveau.ts', { n: 2, kind: 'dette', porteurs: { '#7589': ['sortsDuPnj', 'tirerUn'] } }],
  ['src/noyau/monde/sceneNpc.ts', { n: 2, kind: 'dette', porteurs: { '#7589': ['generateName', 'tirerLesDetails'] } }],
  ['src/noyau/summonFlow.ts', { n: 1, kind: 'dette', porteurs: { '#7587': ['resolveFormula'] } }],
  ['src/noyau/tavernFlow.ts', { n: 7, kind: 'dette', porteurs: { '#1474': ['avantageDeCampSansFiche', 'rollTavernTest'], '#7587': ['applyOps'], '#7588': ['rng.int'] } }],
  ['src/noyau/travelFlow.ts', { n: 4, kind: 'dette', porteurs: { '#1474': ['forcedPaceBeastCheck'], '#5859': ['forcedMarchTest'], '#7587': ['applyOps'] } }],
  ['src/noyau/travelPostes.ts', { n: 1, kind: 'dette', porteurs: { '#7587': ['applyOps'] } }],
  ['src/noyau/triggeredEffects.ts', { n: 1, kind: 'dette', porteurs: { '#1474': ['rollTest'] } }],
  ['src/noyau/upkeep.ts', { n: 3, kind: 'dette', porteurs: { '#6539': ['avancerLesMaladies', 'dailyDiseaseUpkeep'], '#7587': ['applyOps'] } }],
  ['src/noyau/verdictsDInterlude.ts', { n: 1, kind: 'dette', porteurs: { '#7588': ['statusIncome'] } }],
  ['src/noyau/monde/zones.ts', { n: 4, kind: 'dette', porteurs: { '#7587': ['applyOps', 'resolveFormula'] } }],
  ['src/noyau/creation/brouillon.ts', { n: 7, kind: 'dette', porteurs: { '#6048': ['auDe'], '#6123': ['resolveSpeciesTalents', 'resolveSpeciesTalentsDetail'], '#6124': ['rollInitialWealth'], '#6125': ['generateName'], '#6126': ['tirerLesDetails'], '#6127': ['createHero'] } }],
  ['src/noyau/creation/engagement.ts', { n: 1, kind: 'dette', porteurs: { '#6124': ['rollInitialWealth'] } }],
  ['src/noyau/consumableFlow.ts', { n: 1, kind: 'dette', porteurs: { '#7587': ['consumableUntilTime'] } }],
  ['src/noyau/monde/shipBattery.ts', { n: 1, kind: 'dette', porteurs: { '#1474': ['resolveCrewTestByRoles'] } }],
  ['src/scenes/test-scenarios/_heros.ts', { n: 1, kind: 'dette', porteurs: { '#7589': ['heroDeFiche'] } }],
  ['src/scenes/test-scenarios/14-voyage-maritime.ts', { n: 4, kind: 'dette', porteurs: { '#6127': ['createHero'] } }],
  ['src/scenes/test-scenarios/15-commerce-fluvial.ts', { n: 4, kind: 'dette', porteurs: { '#6127': ['createHero'] } }],
  ['src/scenes/test-scenarios/21-chute-du-greement.ts', { n: 2, kind: 'dette', porteurs: { '#6127': ['createHero'] } }],
  ['src/scenes/test-scenarios/bestiaire.ts', { n: 1, kind: 'dette', porteurs: { '#6080': ['attacherLaMutation'] } }],
  ['src/scenes/test-scenarios/embleme-au-combat.ts', { n: 1, kind: 'dette', porteurs: { '#6127': ['createHero'] } }],
  ['src/scenes/test-scenarios/entrainement.ts', { n: 1, kind: 'dette', porteurs: { '#6127': ['createHero'] } }],
  ['src/scenes/test-scenarios/entre-deux-aventures.ts', { n: 2, kind: 'dette', porteurs: { '#6127': ['createHero'] } }],
  ['src/scenes/test-scenarios/marche-equipement.ts', { n: 2, kind: 'dette', porteurs: { '#6127': ['createHero'] } }],
  ['src/scenes/test-scenarios/teinte-au-combat.ts', { n: 1, kind: 'dette', porteurs: { '#6127': ['createHero'] } }],
  ['src/scenes/test-scenarios/voyage.ts', { n: 5, kind: 'dette', porteurs: { '#6127': ['createHero'], '#6539': ['contractDisease'] } }],
  ['src/noyau/tourDeCampagne.ts', { n: 1, kind: 'dette', porteurs: { '#7589': ['tirerUn'] } }],
  ['src/noyau/bandeDeRencontre.ts', { n: 1, kind: 'dette', porteurs: { '#7589': ['tirerUn'] } }],
]);

/**
 * Les familles CANONIQUES d'ouverture de jet — l'énumération que le registre publie. Chaque entrée est
 * VÉRIFIÉE par le test : le symbole existe, à ce fichier, avec ce statut d'export. `exported: false`
 * n'est pas un défaut à corriger en douce, c'est un FAIT mesuré qui explique pourquoi la famille était
 * hors registre (un symbole module-local ne se cherche pas depuis l'extérieur).
 * @type {{ name: string, file: string, exported: boolean, role: string }[]}
 */
export const SEAM_CALLERS = [
  { name: 'openRoll', file: 'src/noyau/rollSeam.ts', exported: true, role: 'LA porte déclarative : le call-site DÉCRIT un `RollRequest`, la porte résout la policy de surfaçage M/V/I.' },
  { name: 'openPartyTest', file: 'src/noyau/rollSeam.ts', exported: true, role: 'Porte du jet de groupe à désignation d’office (meilleur ou assisté, sans candidats) — même policy ; un Test dont le groupe désigne le testeur passe par `openSkillTest` (#6561).' },
  { name: 'openWorldTest', file: 'src/noyau/rollSeam.ts', exported: true, role: 'Porte du jet de MONDE (aucun acteur porteur) — propriétaire = le siège MJ via `worldOwner`.' },
  { name: 'makeRollFlow', file: 'src/noyau/rollFlowFactory.ts', exported: true, role: 'La FABRIQUE de flux de jet : une spec (`resolve`/`reresolve`/`rollActor`…) devient un flux à modale.' },
  { name: 'FLOWS', file: 'src/noyau/rollFlowSpecs.ts', exported: true, role: 'Le CATALOGUE des specs de flux montées par `makeRollFlow` — position (S) du garde d\'exclusivité.' },
  { name: 'openSkillTest', file: 'src/noyau/combatEffects.ts', exported: true, role: 'Ouvre le `pendingTest` d\'un nœud `test` de Flow AUTHORÉ (donnée : sorts, effets déclenchés, consommables).' },
  { name: 'rollTableStep', file: 'src/noyau/cascade.ts', exported: true, role: 'Étape de cascade « à table » : le dé est lu en table (d100 → fourchette), surfacé comme une étape.' },
  { name: 'openCrewTestPending', file: 'src/noyau/combatSlice.ts', exported: false, role: '3ᵉ famille NAVALE (Test d\'équipage : manœuvre, batterie, type libre) — MODULE-LOCALE, 3 call-sites internes ; sa localité est exactement ce qui l\'a tenue hors registre jusqu\'ici (-> #1474).' },
];
