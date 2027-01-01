import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { TRAITS } from './registry';
import { formatTrait } from './dispatch';
import type { TraitInstance } from '../statEntry';

/**
 * Parité des Traits de créature (LDB 85). Le registre `TRAITS` est DÉRIVÉ 1:1 de la donnée
 * (`traits.json`). Ce garde-fou vérifie :
 *  1. la DÉRIVATION est totale : chaque trait de `traits.json` est présent dans `TRAITS` (par id) ;
 *  2. la mécanique de CHAQUE trait est portée par un sous-système identifié — soit `dispatch`
 *     (capabilities/passive lus par les helpers), soit un AUTRE sous-système (creatureAttacks /
 *     psychology / disease / corruption), soit journal/MJ en conscience. Les maps ci-dessous
 *     DOCUMENTENT cette propriété (qui porte quoi), keyées par id de `traits.json` ; une nouvelle donnée
 *     non listée fait échouer (2).
 */

// Traits dont la mécanique vit AILLEURS que dans les helpers de `dispatch` (la raison est documentée).
const COUVERT_AILLEURS = new Map<string, string>([
  ['harmonise-a-la-magie', 'SWC 06 l.79 : ses effets sont rangés avec les Vents tourbillonnants, que tire `tirerLesVents`'],
  ['venin-paralysant', 'Inconscient sur Blessures infligées, Test de Résistance : `effects` AUTHORÉ du trait (fireTriggers onHit)'],
  // Marques d'un Round posées par `grantTrait`, lues par la Condition `has` de l'ouverture et du DR des Dons (TOS 29 l.9).
  ['sang-verse-pour-khaine', 'ouverture ou DR d’un Don de Khaine (`ouverte`, `bonusSL`)'],
  ['mise-a-mort-pour-khaine', 'ouverture ou DR d’un Don de Khaine (`ouverte`, `bonusSL`)'],
  ['don-de-khaine-invoque', 'ouverture ou DR d’un Don de Khaine (`ouverte`, `bonusSL`)'],
  // Environnement aquatique (MSRC 52 l.7-9 / MDG 82 l.14-19 / LDB 85 l.19-21) — op passive `offTerrainMod` (terrain d’election `eau`) :
  // (1) le drapeau positionnel `Combatant.offTerrain`, re-derive par `placeCombatant` selon la tuile, module le M
  // (encumbrance) et le DR de TOUS les Tests (combat/magic/rollFlowSpecs) hors de l’eau ; (2) `eau` est TRAVERSABLE en
  // pathing (`MoveEnv.swim` <- `requiredTerrains`, path.ts). Mecanise + teste (off-terrain.test.ts / path-swim.test.ts).
  ['aquatique', 'ne peut aller a terre (M->0, offTerrainMod mSet:0) + traverse l’eau a pleine vitesse (MoveEnv.swim)'],
  ['amphibie', 'full M en eau + eau traversable (offTerrainMod{eau} sans malus + MoveEnv.swim) ; +BAg au DR des Tests de Natation = residuel (pas de Test de Natation authore)'],
  ['creature-marine', 'hors de l’eau M->1 + -2 DR a tous les Tests (offTerrainMod, positionnel via placeCombatant) + eau traversable (MoveEnv.swim) ; aspersion/suffocation narrees'],
  ['metamorphe', 'change de forme et la reprend, au prix d’un Round (grantsManeuvers ; EDOC 108 l.37)'],
  // Attaques naturelles et armement — engine/creatureAttacks.ts + spawn.weaponsFromTraits (grantsManeuvers)
  ['a-distance', 'arme dérivée au spawn (weaponsFromTraits)'],
  ['arme', 'arme dérivée au spawn (weaponsFromTraits)'],
  ['attaque-caudale', 'attaque gratuite (creatureAttacks.ts)'],
  ['cornes', 'attaque gratuite à la Charge (creatureAttacks.ts)'],
  ['pointes', 'attaque gratuite à la Charge (creatureAttacks.ts)'],
  ['morsure', 'attaque gratuite (creatureAttacks.ts)'],
  ['souffle', 'attaque de zone (creatureAttacks.ts + combat/vueIA)'],
  ['tentacules', 'attaques gratuites par tentacule, count× à coût 0 (creatureAttacks.ts + aiCreatureFreeAttacks)'],
  ['etreinte-glaciale', 'attaque-Action magique (creatureAttacks.ts + combat/vueIA)'],
  ['langue-prehensile', 'attaque gratuite à distance (creatureAttacks.ts)'],
  ['hurlement-fantomatique', 'cri de zone (creatureAttacks.ts + combat/)'],
  ['regard-petrifiant', 'attaque-Action (creatureAttacks.ts + combat/)'],
  ['vomissement', 'attaque de zone (creatureAttacks.ts + combat/)'],
  ['vomi-bileux', 'attaque de zone (creatureAttacks.ts + combat/)'],
  ['vomi-de-saumure', 'attaque de zone (creatureAttacks.ts + combat/)'],
  ['hurlement-de-la-bete-indomptable', 'cri de zone — manœuvre gratuite 1 Avantage, 3 Assourdi + Calme→3 Brisé (creatureAttacks.ts + combat/)'],
  ['sablier-brise', 'marqueur lu par la condition `ouverte` du Sablier de Shyish (`maneuvers.json`) ; VDM 80 l.59'],
  ['frisson-paralysant', 'attaque-Action de mêlée, 1 Sonné/DR sans dégât (creatureAttacks.ts + combat/)'],
  ['portail-vivant', 'Action sur soi — Test de Force Mentale puis `summon` de 1d10 (grantsManeuvers, selfManeuversOf) ; restent en desc le Test de Calme du Round blessé et la fermeture du portail pour la rencontre (EER 103 l.143)'],
  ['conduite-de-char', 'manœuvres du conducteur d’un véhicule attelé (grantsManeuvers, `conduiteDeCoque.ts`) ; SWC 05 l.101-111, l.137-141'],
  ['conduite-d-engin', 'manœuvre du conducteur d’un engin à réserve (grantsManeuvers, `conduiteDeCoque.ts`) ; EW 18 l.31-41'],
  ['bete-d-attelage', 'Test de Conduite d’attelage à la mort d’une bête, le véhicule lancé : `effects` AUTHORÉ (onSlain, ciblage `{ station }`, op `subirUnProbleme`) ; SWC 05 l.161-174'],
  ['chaudiere', 'manœuvres de qui sert la chaudière d’un véhicule (grantsManeuvers) et réserve choisie au début du combat (`effects`) ; EW 18 l.9, l.17-27'],
  ['autodestruction', 'manœuvre de qui sert la chaudière d’un véhicule équipé (grantsManeuvers) ; EW 20 l.74-76'],
  ['event-d-urgence', 'Trait que la coque reçoit de son Amélioration, lu par la condition `has` de la manœuvre `purger` (`maneuvers.json`) ; EW 20 l.64-66'],
  ['declencheur-de-frenesie', 'attaque-Action de mêlée sans Dégâts, Test de Force Mentale de la cible → Frénésie (creatureAttacks.ts) ; restent en desc la première cible choisie et la fin à 1 Blessure (EERC 024 l.21)'],
  ['venin', 'Empoisonné sur PB infligés — `effects` AUTHORÉ du trait (Test de Résistance paramétré par l’arg, fireTriggers onHit)'],
  ['morsure-du-crane-pourpre', 'Calme ou 1 point de Corruption, Focalisation et Langue (Magick) accrues au chaman — `effects` AUTHORÉ du trait (fireTriggers onHit)'],
  ['constricteur', 'Empêtré sur touche — `effects` AUTHORÉ du trait (condition empetre, escapeStrength=Force, fireTriggers onHit)'],
  ['siphonnage-de-sort', 'Sort adverse détourné : `effects` AUTHORÉ (onSortAdverse, op `detournerLeSort` des rangées de `vdm-siphonnage-de-sort`) ; VDM 96 l.97-112'],
  ['contagieux', 'transmet au TOUCHER la maladie hébergée (`$arg`) — `effects` AUTHORÉ onHit on:victim → op `exposeDisease{difficultyShift:-2, incubation:\'instant\'}` (ops/maladies.ts), moissonnée par `applyAttackResult` (combat/toucheDuCoup.ts) et résolue au bilan de fin de combat (`decideCombatEndHeroTests`, combat/contagionsDeFin.ts) ; cf. `noyau/contagieux.hors-store.test.ts`'],
  ['absorption', 'engloutissement de fin de Round MÉCANISÉ 100% data-driven (`absorption.effects` : onRoundEnd Empêtré×BF + Empoigné + Digéré ; digestion drain BF ignore PA/BE + créature guérit ; redirection onWoundLoss ; un/Round ; purge à la mort) — dispatché par `fireTriggers`, cf. `absorption.test.ts` (EDO 82 l.53)'],
  ['vampirique', 'drain de PB sur Morsure — `effects` AUTHORÉ du trait (Condition Flow `attackKind: morsure` + op `lifeSteal`, fireTriggers onHit)'],
  ['attaquant-immobile', 'confère Immunité Psychologique (`confereTrait`, `idsDesTraitsGagnes`) ; immobilité, allonge et embuscade restent en desc (Lustria 166)'],
  ['etreinte-etouffante', '`capabilities.issuesDEmpoignade` lu par la prise tenue (VDM 27 l.230)'],
  ['etreinte-gluante', '`capabilities.issuesDEmpoignade` lu par la prise tenue (VDM 69 l.266-274)'],
  ['indestructible', '`mitigateIncoming` sans exception lu par `incomingDamageNullified` (VDM 63 l.151)'],
  ['ombre-insaisissable', '`capabilities.inattaquable` et passif `inapercu` lus par le ciblage et `apercoit` (VDM 57 l.199)'],
  ['charge-inarretable', '`capabilities.avantageDeCharge` lu par `declarerLaCharge` : +3 Avantage au lieu de celui de la Charge (Lustria 76 l.27)'],
  ['frenesie-du-sang', 'Frénésie sur PB infligés — `effects` AUTHORÉ du trait (op `beginPsych`, fireTriggers onHit) (Lustria 77 l.43)'],
  ['effondrement-du-fanatique', 'Une chance sur cinq d’être Inconscient à chaque fin de tour après le premier où il a tournoyé — `effects` AUTHORÉ du trait (onTurnEnd, EER 079 l.315)'],
  ['danger-ardent', 'En flammes sur PB infligés par Morsure — `effects` AUTHORÉ du trait (fireTriggers onHit, PDTC 78 l.161)'],
  ['inflammable', '`passive` : −20 aux Tests contre En flammes (`testMod`, contexte `enFlammes`) et Blessures de cet État doublées (`gainMultiplie.blessuresDe`) (Lustria 69 l.7-9)'],
  ['flammes-vives', 'En flammes sur PB infligés — `effects` AUTHORÉ du trait (fireTriggers onHit, VDM 63 l.65)'],
  ['guide-son-invocation', 'marqueur du lanceur lu par la Condition `has` des Épées sanguines et de l’Ombre errante (VDM 51 l.209 ; VDM 63 l.151)'],
  ['prive-d-avantage', '`capabilities.pasDeGainDElan` lu par `peutGagnerLElan` (LDB 48 l.528)'],
  ['se-cabrer','Piétinement payé par l’Action de Mouvement — `capabilities.freeTrample` lu par `freeAttackCost` (LDB 85 l.314)'],
  // Bestiaire fluvial (MSRC 45) — mécanique AUTHORÉE en `effects` (fireTriggers), comme Constricteur/Venin.
  ['s-accrocher-pour-se-nourrir', 'attache post-Morsure + drain 1 PB/Round — `effects` AUTHORÉ (condition empetre grapple onHit + wounds onRoundStart on grappled, fireTriggers)'],
  ['engloutir', 'engloutit à la touche : Empêtré Force=créature + drain 1 PB/Round — `effects` AUTHORÉ (fireTriggers onHit + onRoundStart)'],
  ['salive-anticoagulante', 'Hémorragique sur Morsure — `effects` AUTHORÉ (condition hemorragique, fireTriggers onHit)'],
  ['hallucinogene', 'aura 2 m au début du Round → Test de FM → Sonné — `effects` AUTHORÉ (déclencheur onRoundStart near, fireTriggers)'],
  ['coupee-en-deux', 'op passive `localisationAbsente` (Tête, Bras gauche, Jambe gauche), lue par `localisationsAbsentes` (combat.ts) ; EERC 030 l.39'],
  ['tintamarre', 'aura 10 m au début du Round → Test d’Endurance → Assourdi — `effects` AUTHORÉ (déclencheur onRoundStart near, fireTriggers) ; EERC 034 l.21'],
  ['forme-de-guerriere-naiade', 'socle Peur 2 + Armure 2 à onCombatStart (grantTrait, `effects`) ; les 4 aspects tournants restent en desc (choix par Round = hook IA à câbler)'],
  ['capricieux', 'DR d’un Test de Sociabilité ENVERS la créature ±d10 (MSRC 52 l.21) MÉCANISÉ : modulateur `vsCapricieux` du Test social → `drDuCapricieux` (delta de DR de la table `capricieux.json`, son d10 tiré UNE fois par Test, appliqué au DR du Test de scène) ; authoré sur le Test d’un dialogue mené avec la créature, comme vsGroups (Animosité) / vsStatus (Statut) le sont (le contexte social de l’interlocuteur est authoré, pas auto-injecté depuis l’entité)'],
  // Psychologie — engine/psychology.ts (parsePsychTraits)
  ['peur', 'causesPeur (parsePsychTraits)'],
  ['terreur', 'causesTerreur (parsePsychTraits)'],
  ['frenesie', 'isFrenzyCapable + flux de Frénésie'],
  ['animosite', 'trait psy ciblé (parsePsychTraits)'],
  ['haine', 'trait psy ciblé (parsePsychTraits)'],
  ['prejuge', 'trait psy ciblé (parsePsychTraits)'],
  ['effraye', 'trait psy ciblé ≈ Peur 0 (parsePsychTraits)'],
  ['amour', 'trait psy ciblé (parsePsychTraits)'],
  ['camaraderie', 'trait psy ciblé (parsePsychTraits)'],
  ['phobie', 'trait psy ciblé ≈ Peur 1 (parsePsychTraits)'],
  ['vice', 'trait psy ciblé (parsePsychTraits) + manque quotidien — `effects` AUTHORÉ du trait (onHorloge)'],
  ['longue-barbe', '+10 aux Tests qui évitent ou retirent un État (op `testMod`, contexte `etat`) ; Standing +1, Or 1 au moins, auprès des Nains (op `statusMod`)'],
  ['immunite-psychologique', 'psychImmune (parsePsychTraits)'],
  // Afflictions transmises — engine/disease.ts + noyau/corruptionFlow.ts
  ['maladie', 'contraction post-combat (disease.ts — Lot D) ; arg = la maladie (rats/skavens : fievre-du-rongeur)'],
  ['infecte', 'Blessure Purulente post-combat (disease.ts — Lot D)'],
  ['corruption', 'exposition du groupe (corruptionFlow — Lot E)'],
  // Reconstitution différée — op `scheduleRespawn` du Flow `onSlain` : programme la ré-invocation à
  // gameTime + d10 j (file scheduledEffects, horloge) ; fireScheduledEffects → applySummon ; précautions = cancelFlag.
  ['gardien-eternel', 'reconstitution d10 j si tué (op scheduleRespawn onDeath → crochet onReconstitution, d10 à la porte → fireScheduledEffects/applySummon ; précautions = cancelFlag), #19'],
  ['renaissance-du-phenix', 'SWC 83 — `effects` AUTHORÉ (onDeath → Test de Langue (Magick) au DR 2 → op `scheduleRespawn` à `delayRounds` 2d10 et `blessures` 1d10 + 1d10 par DR)'],
  ['foulee-montagnes-marecages', 'TOS 47 — `passive` : deux `skillDRBonus` bornés aux `milieux` montagne et marais, lus au site du combat'],
  ['trepas-dangereux', 'EERC 63 — `effects` AUTHORÉ (onDeath, 3 m autour du porteur → Test d’Esquive → op `wounds` 2d10, BE et PA déduits, minimum 1, fireTriggers)'],
  ['coeur-cloue', 'FOB 15 — `effects` AUTHORÉ (onCritSubi au corps → op `banish`)'],
  ['neant', 'RM 06 — `passive` (op `castPenalty` bloquante), `capabilities.spellImmunity`, aura (op `castingNumberMod`)'],
  ['jardin-de-cadavres', 'EERC 64 — `effects` AUTHORÉ (onSlain → op `summon` 3d10 zombies, crochetsDInvocation) ; les zombies rejoignent le camp du colosse, « toute créature vivante » reste en desc'],
  ['vigueur-mortuaire', 'aura : Instable suspendu chez les morts-vivants à portée (op `traitSuspendu`, `noyau/monde/auras.ts`)'],
  ['glas-des-morts', 'aura : +20 aux incantations de Nécromancie à portée (op `testMod`, `castingValue`)'],
  ['brasero-de-malefeu', 'aura : −20 au Savoir (Magie) à portée (op `skillMod`, `skillModParts`)'],
  // Désespoir (VDM 57 l.43) : mécanique AUTHORÉE en `effects`, comme Venin/Constricteur — le
  // déclencheur d'HORLOGE `onWake` est dispatché par `fireWakeTriggers` (noyau/clockHooks, bus-owned),
  // cadencé par `runDailyUpkeep` le jour d'une nuit JOUÉE.
  ['desespoir', 'État Exténué au réveil pendant une semaine — `effects` AUTHORÉ (onWake → op condition extenue, fireWakeTriggers/clockHooks) ; la borne d’une semaine est la durée d’horloge du Trait accordé (`grantTrait.durationHours` du sort Aperçu de la mort, purgée par purgeClockEffects), cf. `noyau/clock-triggers.hors-store.test.ts`'],
  // Dressé (Magie) : trait MARQUEUR sans effet propre — lu par le gate `startleCause` de Nerveux
  // (Condition Flow `has dresse-magie` → exemption de l'effarouchement magique, LDB 85 l.110, données).
  ['dresse-magie', 'marqueur lu par le gate `startleCause` de Nerveux (exemption magie, données)'],
  // Porteurs de Groupe (#3045) : le Trait octroie son Groupe, le reste de la discipline reste narratif.
  ['beni', 'Groupe `religion` (capabilities.grantGroups, lu par groupesDe) ; Bénédictions de PNJ sans liste de prières dans la donnée'],
  ['dresse-monture', 'Groupe `animaux-domestiques` (groupesDe) ; capacité `monture` (LDB 85 l.112 ; AA 67 l.9), lue par `accepteUnCavalier` : possession, `canMount`, `ridesEntityId`'],
  ['pavois-porte', 'capacités `monture`, `montureDeGuerre` et `monturePasPressee`, lues par `accepteUnCavalier`, `montureNonDressee` et `refusSansCourse` ; aura de la règle `prestige-du-pavois`'],
  ['dresse-cavalerie-de-choc', 'Groupe `animaux-domestiques` (groupesDe) ; capacité `chargeDeChoc` (AA 68 l.23-27), lue par `ouvrirLaChargeDeChoc` : renverse les plus petits sur le passage de la Charge'],
  ['dresse-rapporteur', 'Groupe `animaux-domestiques` (groupesDe) ; discipline narrative (rapport)'],
  ['dresse-revenir-a-la-maison', 'Groupe `animaux-domestiques` (groupesDe) ; discipline narrative (retour au bercail)'],
  ['dresse-trait', 'Groupe `animaux-domestiques` (groupesDe) ; discipline narrative (animal de trait, LDB 85 l.118)'],
  ['condamnation', 'Salzenmund 59 l.95 : `sortOuvert` (`sortsOuverts`) et `castingChar` sur la Prière (`castingCharKey`)'],
  // Disciplines de chasse (DSLF 126 l.45-59, DSLF 127 l.33-41) : apprises par l’Activité Dressage à leur Difficulté (`disciplineDeChasse`, `ciblesDeDressage`, `voiesDuTest`).
  ['dresse-creuser', 'Groupe `animaux-domestiques` (groupesDe) ; apprise par l’Activité Dressage (`disciplineDeChasse`) ; ordre narratif (creuser sur ordre)'],
  ['dresse-au-pied', 'Groupe `animaux-domestiques` (groupesDe) ; apprise par l’Activité Dressage (`disciplineDeChasse`) ; ordre narratif (rappel au pied)'],
  ['dresse-chasse', 'Groupe `animaux-domestiques` (groupesDe) ; apprise par l’Activité Dressage (`disciplineDeChasse`) ; ordre narratif (chasse (Effort de chasse))'],
  ['dresse-arret', 'Groupe `animaux-domestiques` (groupesDe) ; apprise par l’Activité Dressage (`disciplineDeChasse`) ; ordre narratif (arrêt)'],
  ['dresse-rabattre', 'Groupe `animaux-domestiques` (groupesDe) ; apprise par l’Activité Dressage (`disciplineDeChasse`) ; ordre narratif (rabattre)'],
  ['dresse-pistage', 'Groupe `animaux-domestiques` (groupesDe) ; apprise par l’Activité Dressage (`disciplineDeChasse`) ; confère Pisteur (`confereTrait`, `idsDesTraitsGagnes`)'],
  ['dresse-chasse-au-vol', 'Groupe `animaux-domestiques` (groupesDe) ; apprise par l’Activité Dressage (`disciplineDeChasse`) ; ordre narratif (chasse (Effort de chasse))'],
  ['dresse-tournoyer', 'Groupe `animaux-domestiques` (groupesDe) ; apprise par l’Activité Dressage (`disciplineDeChasse`) ; ordre narratif (tournoyer)'],
  ['dresse-retour-au-poing', 'Groupe `animaux-domestiques` (groupesDe) ; apprise par l’Activité Dressage (`disciplineDeChasse`) ; ordre narratif (retour au poing)'],
  ['compagnon-duperie', 'ADE3 71 l.15 — `aura` au maître lié à 4 mètres (deux `grantTalent`), projetée par `aurasDuCombat`, lue par `effectiveTalents` et `niveauxAuDR`'],
  ['compagnon-divination', 'ADE3 71 l.15 — `aura` au maître lié à 4 mètres (deux `grantTalent`), projetée par `aurasDuCombat`, lue par `effectiveTalents` et `niveauxAuDR`'],
  ['compagnon-perception', 'ADE3 71 l.15 — `aura` au maître lié à 4 mètres (deux `grantTalent`), projetée par `aurasDuCombat`, lue par `effectiveTalents` et `niveauxAuDR`'],
  ['compagnon-resilience', 'ADE3 71 l.15 — `aura` au maître lié à 4 mètres (deux `grantTalent`), projetée par `aurasDuCombat`, lue par `effectiveTalents` et `niveauxAuDR`'],
  ['compagnon-discretion', 'ADE3 71 l.15 — `aura` au maître lié à 4 mètres (deux `grantTalent`), projetée par `aurasDuCombat`, lue par `effectiveTalents` et `niveauxAuDR`'],
  ['fouissement', 'ZI 134 — `capabilities.franchitLesMurs`, lue par `passeLesMurs` : l’enceinte n’arrête pas qui passe dessous'],
  ['tunnelier', 'BNO 38 — `capabilities.franchitLesMurs`, lue par `passeLesMurs` : l’enceinte n’arrête pas qui passe dessous'],
  ['compagnon-transformation', 'ADE3 71 l.15 — `aura` au maître lié à 4 mètres (deux `grantTalent`), projetée par `aurasDuCombat`, lue par `effectiveTalents` et `niveauxAuDR`'],
]);

// Journal/MJ EN CONSCIENCE : pas d'effet moteur câblable sans système support — la desc (verbatim)
// est affichée à l'inspecteur ; rien d'inventé.
const JOURNAL_MJ = new Map<string, string>([
  ['limicole', 'pas de terrain marécageux à pénalité de Mouvement'],
  ['increvable', 'recousue/ressuscitée post-combat — arbitrage MJ'],
  // Traits des Horreurs de Tzeentch (EDO) — flavor de statbloc sans système support, desc verbatim.
  ['feu-de-tzeentch', 'aura de feu entre Horreurs du même type — pas de système d’aura inter-créatures (MJ)'],
  // Traits de créature EDO (Appendice 2) — desc verbatim, mécaniques complexes sans système support.
  ['decerebre', 'sans I/Int/FM/Soc, joue toujours en dernier — pas de système « sans Initiative » (MJ)'],
  ['voleur-de-chair', 'revêt la peau d’un humain tué (trait de Gideon) — pas de système de déguisement (MJ)'],
  // Traits ZI sans système support (desc verbatim, MJ).
  ['destabilisant', 'aura ZI : une créature Instable à proximité compte ses Avantages −2 en fin de Round — pas de système d’aura inter-créatures modélisé (MJ ; cf. Feu de Tzeentch)'],

  // Traits VO (#5966) au seul texte : aucun champ de mécanique en donnée.
  ['telepathie', 'Lustria 151 — pas de canal de communication mentale'],
  ['telepathie-animale', 'ADE3 82 — le joueur mène lui-même le familier : aucune consigne à transmettre'],
  ['messager-ade3', 'ADE3 82 — le familier suit le groupe sur la carte : aucun message à porter'],
  ['sans-odorat', 'VDM 12 l.169 — aucun Test du jeu ne demande l’odorat'],
  ['partage-sensoriel', 'ADE3 82 — le familier suit le groupe, qui voit déjà par ses yeux en combat ; aucun Sort ne part de son corps'],
  ['horreur-metamorphe', 'PDTC 85 — `polymorph` et `transform` nomment une créature fixe : aucune op ne prend une forme choisie en jeu, ni celle d’un individu étudié'],
  ['main-massue', 'EERC 62 — aucun op ne modifie le jet de sévérité d’une Blessure critique infligée'],
  ['impregne-de-mort', 'EERC 64 — aucun op ne porte +DR ou un malus à l’incantation d’un Domaine nommé dans un rayon en mètres : `aura` porte au Bonus d’une Caractéristique, `castWard` vise tout Sort'],
  ['fontaine-de-flammes', 'EERC 21 — aucun op n’ouvre une manœuvre sans son coût en Avantage : `gainAdvantage` donnerait l’Avantage lui-même'],
  ['regard-vampirique', 'Lustria 73 — aucun op de contrôle d’une créature par Test opposé, ni de durée en heures par DR (#5966)'],
]);

// Traits dont la mécanique est portée par les helpers de `dispatch` (capabilities/passive/effects/
// grantsManeuvers de la donnée). Tout trait de traits.json qui n'est NI ici NI dans les maps ci-dessus
// échoue le test de couverture — on n'oublie aucun trait dans un trou.
const DISPATCH = new Set<string>([
  // Arboricole (LDB 85 l.29) : `passive` = `skillDRBonus{escalade, discretion}` borné à ses `milieux`. DISPATCH.
  'a-sang-froid', 'affame', 'amorphe', 'arboricole', 'armure', 'belliqueux', 'bestial', 'bond', 'brutal', 'champion', 'coriace',
  // Dressé (Guerre) : passive +10 CC (charMod) + marqueur du gate Nerveux (bruits). Dompté : suppression
  // GÉNÉRIQUE du Trait Bestial (suppressesCapabilities, lue par traitCapability ; +2d10 Soc = profil cuit
  // à l'authoring). Garde : confère Territorial (`confereTrait`, `idsDesTraitsGagnes`). Tous DISPATCH (LDB 85 l.106/108/110).
  // Dressé (Divertir) : passive +10 aux Tests de Divertissement/Musicien/Représentation (skillMod ×3,
  // LDB 85 l.104) — même canal passive que Dressé (Guerre) +10 CC. DISPATCH.
  // Océanide appelée par un Sort : le chant et le tour qu'il lui prend (HEPG 46 l.205-209).
  'chant-des-profondeurs', 'simple-chanteuse', 'chanteuse-guidee',
  'dresse-guerre', 'dresse-dompte', 'dresse-garde', 'dresse-divertir',
  'corruption-mentale', 'dedoublement', 'demoniaque', 'elite', 'endurant', 'ethere', 'fabrique', 'foulee', 'furtif',
  // Bestiaire non officiel, forme d'`ethere` : fiche `user-arbitrage-contenu-fan-sans-code-neuf`.
  'immunite-attaques-ordinaires',
  // ADE3 71 l.83 : `passive` = `gesteOffert`.
  'invisibilite',
  'grand', 'immunite', 'infravision', 'insensible-a-la-douleur', 'instable', 'intelligent', 'magique',
  'meneur', 'mutation', 'nerveux', 'nuee', 'parasite', 'perturbant', 'protection', 'rage', 'rapide',
  // Rampant (MSRC 45-52) : capability `noRun` (donnée) → `runMultiplier`=0 (budget de Course nul), la Marche
  // reste intacte. Dispatché (capability lue par hasNoRun).
  'rampant',
  // Salive analgésique (MSRC 45-52) : capability `wakelessBite` (donnée) → le modifier de touche `wake-sleeper`
  // NE réveille PAS une proie endormie (Inconscient magique) quand CETTE créature l'attaque (morsure indolore),
  // là où toute autre attaque la réveille. Dispatché (capability lue par le modifier).
  'salive-analgesique',
  // Métamorphose (Enfant d'Ulric, Middenheim p.116) : le trait `grantsManeuvers` DEUX manœuvres `ciblage:'soi'`
  // (forme hybride / forme humaine) portant les ops `transform`/`endTransform` — bascule de profil DELTA (tableau RAW
  // VERBATIM), Traits hybrides et apparence, PERSISTANTE et réversible, au prix de DEUX Actions (loseTurn). Activée
  // par le JOUEUR via `manoeuvrerSurSoi` (hotbar). Dispatché (grantsManeuvers). Auto-transformation de l'IA à câbler.
  'metamorphose',
  // Redoutable (ZI) : Avantage min = Indice au début du tour — effet `onTurnStart` en donnée (op
  // topUpAdvantage, indice baké via withArg, gardé Empêtré/Surpris). Dispatché comme tout `effects`.
  'redoutable',
  // Incantateur hasardeux : VDM 96 l.75
  'incantateur-hasardeux',
  // Mauvais œil (VDM 97 folio 217) : `passive` = `grantTalent` (Seconde vue) + `skillDRBonus` ×5
  // (Pistage/Orientation/Perception +2 DR, Langue (Magick)/Focalisation +1 DR). Dispatché (passive en
  // donnée). Deux clauses restent en desc : le « et autres » (liste ouverte de Compétences, non
  // énumérable) et l'échappatoire d'Incantation Imparfaite (aucun op n'ANNULE une Imparfaite).
  'mauvais-oeil',
  // Manifestation de Ghur (#18) : capability `spellDomainImmunity: { id: 'bete' }` (donnée), lue par id par
  // `immuneToSpellDomain` au chemin d'incantation (`applyCast`) → un Sort du Domaine de la Bête
  // n'applique aucun de ses effets au porteur. Clause RAW de vulnérabilité anti-démon/mort-vivant
  // (hors Bête) NON modélisée (pas de concept de créature « vulnérable comme un démon/mort-vivant » —
  // rien d'inventé) : documentée sur la capability `spellDomainImmunity`.
  'manifestation-de-ghur',
  'regeneration', 'resistance-a-la-magie', 'ruse', 'sang-corrosif', 'stupide', 'taille', 'territorial', 'sinistre',
  'toile', 'vision-nocturne', 'vol',
  // Gabarits de Troll (TT 10 l.153, l.167, l.181, l.227) : `effects` (onHit conféré, onCombatStart/onTurnEnd) et `passive` (`jetDeTraitDivise`).
  'vomi-corrupteur', 'regeneration-pourrie', 'pas-une-butte', 'sage-des-eaux',
  // `wardSaveLostToEngaged`, lu par `seuilsDeSauvegarde`. TOS 17 l.35
  'proie-du-prince-noir',
  // Bestiaire non officiel, formes d'`intelligent`, `toile` et `inflammable` : fiche `user-arbitrage-contenu-fan-sans-code-neuf`.
  'studieux-bno', 'enflammee', 'inflammable-bno',
  // Atouts de STRUCTURE de siège (ADE II 29) : capabilities `structResistant`/`structImpenetrable`
  // (donnée), lues par `hasCapability` dans `engine/structures` (`structureImmune`) — canal dispatch.
  'resistant', 'impenetrable-structure',
  // Marque de Khorne (MDG 34 l.56-58) : `capabilities.frenzyCapable` (Frénésie, même canal que le
  // trait « Frénésie ») + `capabilities.psychType:'animosite'`+`psychCible:'slaanesh'` (Animosité fixe,
  // parsePsychTraits — la réciproque Slaanesh→porteur est le MÊME canal `targetedTrigger`, posée côté
  // statblocs Slaanesh) + `passive` : `grantTalent` (Savoir-vivre (Suivants de Khorne), structurel —
  // `talentEffects.talentsOctroyes`), `castPenalty{blocked}` ×2 (Langue (Magick)/Focalisation,
  // exemption dissipation STRUCTURELLE), `grantCareerTalent` ×10 (achats hors-Carrière au tarif normal
  // — `talentEffects.careerTalentAdditions`, étendu aux Traits).
  'marque-de-khorne',
  // HEPG 49 l.23 : `capabilities.frenzyCapable` et `charMod` passifs.
  'aeskhaine',
  // Bêtes d'Ulthuan (SWC 06 l.79-111 ; TOS 15 l.251) : `testMod` sous contexte d'Exposition, manœuvre et `effects`,
  // capacités `monture` et `tetesMultiples`.
  'vulnerable-au-froid', 'vulnerable-a-la-chaleur', 'sillage-de-feu', 'aura-de-gel', 'porteur-sans-dressage', 'tetes-multiples',
  // Marque de Tzeentch (EDOC 104 l.131-133) : `capabilities.psychType:'animosite'`+`psychCible:'nurgle'`
  // (Animosité fixe, parsePsychTraits — la réciproque Nurgle→porteur est le MÊME canal `targetedTrigger`,
  // posée côté statblocs Nurgle) + `grantGroups:['tzeentch']` + `passive` : `grantTalent` (Savoir-vivre
  // (Disciples de Tzeentch), structurel — `talentEffects.talentsOctroyes`), `grantCareerTalent` ×10
  // (achats hors-Carrière au tarif normal — `talentEffects.careerTalentAdditions`) + `capabilities.markMutations`
  // (tirage 1d10/3 Mutations alternées mental/phys, `noyau/monde/spawn.spawnMutations`).
  'marque-de-tzeentch',
  // Marques de Nurgle et de Slaanesh (CRB 115 l.162, l.164) : `capabilities.psychType`/`psychCible`/`grantGroups`
  // (parsePsychTraits, `groupesDe`) + `passive` (`charMod`, `grantTalent`, `grantCareerTalent`), même canal que
  // les Marques de Khorne et de Tzeentch.
  'marque-de-nurgle', 'marque-de-slaanesh',
  // Ogre (ADE II 12 l.106, folio 31) : `capabilities.encumbranceFactor`/`consumptionFactor` (donnée)
  // — lus par `combatFeatures/dispatch.traitEncumbranceFactor` (composé max talent/trait dans `items.maxEncumbrance`)
  // et `provisions.traitConsumptionFactor` (composé dans `dailyFoodUpkeep`). Canal
  // dispatch (capability lue par id, MÊME lecture ciblée `c.traits` que Marque de Khorne).
  'ogre', 'lanceur-de-sorts-instinctif', 'lanceur-de-sorts-decerebre',
  // Lustria 62 l.9 : `passive` = `incomingTestMod` et `incomingAttackMod`.
  'cameleon',
  // Lustria 67 l.95, l.112, l.127 : `capabilities.armuresAuDouble`, `maladiesDesSiensSeules` et `passive` (`testMod`).
  'skink',
  // Lustria 62 l.17-33 : `passive` (`charMod`, `grantTalent`), et la Haine de la Marque de Sotek par `parsePsychTraits`.
  'marque-de-chotec', 'marque-de-huanchi', 'marque-d-itzl', 'marque-de-quetzl', 'marque-de-sotek', 'marque-de-tepok',
  'marque-de-tlazcotl', 'marque-de-tzunki', 'marque-des-anciens',
  // Pisteur (LDB 85 folio 341, #1011) : `passive` = `skillDRBonus{pistage, bonusOf:initiative}` — MÊME
  // canal que Furtif, lu par le collecteur `skillDRBonus` (ops/fiche.ts) que la couche de Test générique
  // applique (`rollFlowSpecs`, spec `test`). Dispatché (passive en donnée).
  'pisteur',
  // Démarche assurée (CRB 115 l.292) : `passive` = `testMod.terrain`, gate `drPassifs` (`engine/porteeDUnTest.ts`).
  'demarche-assuree',
  // Grimpant (LDB 85 l.160-162) : capabilities `autoClimb` + `climbFullSpeed` (donnée), lues par
  // `hasAutoClimb`/`hasClimbFullSpeed` (`traits/dispatch.ts`) → traversée verticale du pathing
  // (`path.traverseeDe`), coût de Mouvement plein (`franchirLArete`, `noyau/gesteDArete.ts`) et décision d'IA
  // (`ai-climb.test.ts`). Canal dispatch.
  'grimpant',
  // Lanceur de Sorts : capability `spellcaster` (donnée), lue par `knowsCastingSkill` (`engine/magic.ts`) —
  // la créature peut incanter sans posséder la Compétence en propre — et par `listesDeSorts`
  // (`sortsDuPnj.ts`) : les Sorts que l'auteur peut lui choisir (#3715).
  'lanceur-de-sorts',
  // Miracles : capability `castingKind` (donnée), lue par `listesDeSorts` (`sortsDuPnj.ts`) : les Miracles
  // de la divinité de son `arg` que l'auteur peut lui choisir (#3715).
  'miracles',
  // Mort-vivant : capability `undead` (donnée), lue par `traitCapability(c.traits,'undead')` — exclusion
  // des cibles d'une manœuvre de zone (`ciblesDeManoeuvre`, `noyau/combatManeuvers.ts`), ciblage du Hurlement fantomatique ;
  // `maladiesDesSiensSeules` (`contractionSansObjet`, `engine/disease.ts`). Canal dispatch (marqueur INTERROGÉ, pas narratif).
  'mort-vivant',
  'pacte-rompu',
  // Entêté (EDOC 040 folio 22) : `passive` = `charMod{force-mentale, +20}` — MÊME canal que Coriace/Élite/
  // Meneur, lu par le collecteur `passiveMods` (`traitPassiveMods`, `traits/dispatch.ts`). Le volet ACTIF (Test
  // opposé de maîtrise du cavalier/conducteur) est porté par #617, arbitrage #630 §1.
  'entete',
  // Facilement confus (ADE3 90 l.35-37) : `effects` onCombatStart (Test d’Intelligence Facile → Sonné) et onTurnStart
  // (Test d’Intelligence Facile → retire 1 Sonné). Dispatché comme tout `effects`.
  'facilement-confus',
  // Danse de l'épée (HEPG 30), runes des Cadai (HEPG 40) et Dons de Khaine (TOS 29) : `grantsManeuvers`, une manœuvre par technique. Dispatchés.
  'runes-des-cadai', 'coup-final-du-maitre', 'envol-du-phenix', 'ombres-de-loec', 'voie-de-la-pluie', 'voie-de-la-tempete', 'voie-des-eaux-vives', 'voie-du-faucon', 'voie-du-givre', 'voie-du-soleil',
  'cri-de-guerre-de-khaine', 'dague-de-khaine', 'danse-funeste-de-khaine', 'dard-de-khaine', 'lame-cachee-de-khaine', 'main-de-khaine', 'toucher-de-khaine', 'tourment-eternel-de-khaine',
  // Bénéfices de l'interlude (AA 85 l.9-18, l.28-30) : `grantsManeuvers`, une manœuvre déclarée à la fenêtre d'attaque
  // (`manoeuvresAccordees`, `engine/manoeuvreDuCoup.ts`).
  'tir-parfait-de-fanmaris', 'defense-de-leitdorf',
  // Familier lié (ADE3 70 l.45, l.47 ; ADE3 68 l.9, l.35) : `effects` onDeath et onMortDuMaitre, capabilities
  // `corruptionPartagee`, `lienAuMaitre` et `lienDeVie` (`partageLaCorruption`, `estLieeAuMaitre`, `partageLaVie`,
  // `engine/possession.ts`), `bonusWoundsBFM` (`blessuresDesBonus`, `engine/characteristics.ts`).
  'familier-lie',
  // Familier créé (VDM 83 l.15, l.155-159, l.189-195) : capabilities `etatsDeSourceMagique` (`etatReserveALaMagie`,
  // `engine/poseDesEtats.ts` ; `contractionSansObjet`, `engine/disease.ts`), `soinMagiqueSeul` (`opSansObjet`, `engine/ops/sansObjet.ts` ;
  // `besoinDuMode`, `engine/healing.ts`), `sansSubsistance` (`soinsDesBetes`, `noyau/entretien/journee.ts`),
  // `lienAuMaitre` (`estLieeAuMaitre`, `engine/possession.ts`).
  'familier-cree',
  // Traits offerts au Rituel « Créer un familier » (VDM 12 l.135, l.168, l.170) : `passive` `maxWeaponHands` à 0
  // (`handAmputated`, `engine/trauma.ts`) ; `skillMod` et `castPenalty` sur Langue.
  'sans-bras', 'sans-parole',
  // Mâchoires distensibles (LSS 53 l.35) : `effects` onHit (Empêtré à la Force de la créature). Dispatché comme tout `effects`.
  'machoires-distensibles',
  // Élémentaires incarnés (VDM 80 l.22-26, l.55-63) : `effects`, `grantsManeuvers` et `passive`. `sablier-brise` est dans COUVERT_AILLEURS.
  'descendre-en-cendres', 'don-du-feu', 'devoreur-de-vie', 'brouillard-d-amethyste', 'sablier-de-shyish', 'silencieux',
  // `capabilities.frappeMortelle` (EDOC 108 l.53) ; `passive` `localisationAbsente` (PDTC 78 l.222) et `immunitePsy` (PDTC 78 l.133).
  'frappe-mortelle', 'sans-tete', 'immunite-a-la-peur',
  // Obsession (HEPG 17 l.40-42) : `passive` issueDeSeance, `effects` au choix de l'issue et à l'horloge.
  'obsession',
]);

/** Livres fan dont un Trait propre sans champ de mécanique reste au catalogue par son seul texte : fiche
 *  `user-arbitrage-contenu-fan-sans-code-neuf`. */
const LIVRES_SANS_MECANIQUE: ReadonlySet<string> = new Set(['bestiaire-non-officiel']);

/** Entrée BRUTE de `traits.json` — lue au fichier (le registre `TRAITS` est dérivé, il ne rend pas
 *  les champs de mécanique tels quels). */
type RawTrait = { id: string; source: { book: string } } & Partial<Record<(typeof MECHANIC_FIELDS)[number], unknown>>;

/** Les CINQ champs de `TraitData` qui portent une mécanique exécutable (cf. `src/data/index.ts`) :
 *  `passive` (GameOp continus), `effects` (TriggeredEffect), `aura` (projection `aurasDuCombat`),
 *  `capabilities` (drapeaux INTERROGÉS par `traitCapability`), `grantsManeuvers` (manœuvres octroyées).
 *  `desc`/`source`/`maison`/`standard`/`indice`/`specs*`/`appearance` n'en sont pas. */
const MECHANIC_FIELDS = ['passive', 'effects', 'aura', 'capabilities', 'grantsManeuvers'] as const;

function allTraits(): RawTrait[] {
  const path = fileURLToPath(new URL('../../data/traits.json', import.meta.url));
  return JSON.parse(readFileSync(path, 'utf8')) as RawTrait[];
}

/** Champs de mécanique NON VIDES portés par l'entrée (liste vide = aucune mécanique en donnée). */
function mechanicFieldsOf(t: RawTrait): string[] {
  return MECHANIC_FIELDS.filter((f) => {
    const v = t[f];
    if (v == null) return false;
    return Array.isArray(v) ? v.length > 0 : Object.keys(v as object).length > 0;
  });
}

describe('parité — registre des Traits dérivé de traits.json', () => {
  it('la dérivation est totale : chaque trait de traits.json est dans TRAITS (par id)', () => {
    const missing = allTraits().filter((t) => !TRAITS()[t.id]).map((t) => t.id);
    expect(missing).toEqual([]);
  });

  it('chaque trait de traits.json est couvert par un sous-système identifié (dispatch / ailleurs / journal)', () => {
    const uncovered = allTraits()
      .filter((t) => !(LIVRES_SANS_MECANIQUE.has(t.source.book) && !mechanicFieldsOf(t).length))
      .map((t) => t.id)
      .filter((id) => !DISPATCH.has(id) && !COUVERT_AILLEURS.has(id) && !JOURNAL_MJ.has(id));
    expect(uncovered).toEqual([]);
  });

  it('chaque clé de classement est un id de traits.json (aucune clé orpheline)', () => {
    const ids = new Set(allTraits().map((t) => t.id));
    const orphelines = [...DISPATCH, ...COUVERT_AILLEURS.keys(), ...JOURNAL_MJ.keys()].filter((id) => !ids.has(id));
    expect(orphelines).toEqual([]);
  });

  // GARDE (#1011) : `JOURNAL_MJ` classe les traits SANS effet moteur câblable. Un trait qui porte un
  // champ de mécanique EST câblé — le laisser là verrouille un énoncé faux (et « arbitrage MJ » viole
  // la règle 7 : rien ne se reporte au MJ). Le classement se MESURE sur la donnée, il ne se déclare pas.
  it('une entrée JOURNAL_MJ ne porte AUCUNE mécanique en donnée (sinon son classement ment)', () => {
    const menteurs = allTraits()
      .filter((t) => JOURNAL_MJ.has(t.id))
      .map((t) => ({ id: t.id, champs: mechanicFieldsOf(t) }))
      .filter((o) => o.champs.length > 0)
      .map((o) => `${o.id} → ${o.champs.join('/')} (à reclasser en DISPATCH ou COUVERT_AILLEURS)`);
    expect(menteurs).toEqual([]);
  });

  it('une seule source de couverture par trait (pas de double-classement)', () => {
    const seen = new Map<string, number>();
    for (const l of [...DISPATCH, ...COUVERT_AILLEURS.keys(), ...JOURNAL_MJ.keys()]) {
      seen.set(l, (seen.get(l) ?? 0) + 1);
    }
    const dupes = [...seen.entries()].filter(([, n]) => n > 1).map(([l]) => l);
    expect(dupes).toEqual([]);
  });

  // La nature d'affichage est DÉRIVÉE de la donnée (jamais une liste en dur) :
  //  attaque (grantsManeuvers mêlée OU capabilities.naturalWeapon, dont le tir) → « +Dégâts » ;
  //  wardSave → « N+ » ; sinon Indice nu « N ».
  it('formatTrait : nature « +N » dérivée de la donnée', () => {
    const fmt = (id: string, value?: number) => formatTrait({ id, ...(value != null ? { value } : {}) } as TraitInstance);
    expect(fmt('morsure', 9)).toBe('Morsure +9'); // attaque mêlée (grantsManeuvers)
    expect(fmt('a-distance', 8)).toBe('À distance +8'); // attaque à distance (naturalWeapon ranged)
    expect(fmt('vol', 100)).toBe('Vol 100'); // indice simple
    expect(fmt('demoniaque', 8)).toBe('Démoniaque 8+'); // sauvegarde (wardSave)
  });
});
