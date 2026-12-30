/**
 * Registre des MODES de ciblage de combat — SOURCE UNIQUE de « pour l'action courante → quelles
 * cibles (combattant ou case) → quel réticule → que fait le commit ». Chaque mode (attaque, cast,
 * soin, surincantation, zone, téléportation, piétinement, au-contact, empoignade, bordée, siège,
 * Frappe Mortelle, deux armes) répond à CE besoin unique ; `currentTargetingMode(get)` est
 * l'aiguilleur. Les facettes (réticule au survol / cibles Tab-curseur / commit) qui vivaient à
 * trois endroits (targeting.ts, combat/gestes/champ.ts, la surcouche de plateau) sont ICI, unifiées.
 *
 * `.claude/memory/user-arbitrage-survol-rt-strict-refus-au-clic.md`
 *
 * Importe combat/, qui l'atteint en retour par combatOrParty (`touchActors`…) : un cycle de modules
 * que seuls des appels de fonction traversent, jamais une valeur lue au chargement. Consommé par
 * targeting.ts, combat/gestes/champ.ts, combatCursor.ts, combatOrParty.ts.
 */
import type { PlayerText } from '../i18n/playerText';
import { traitsPortes } from '../engine/talentsPossedes';
import { elanDe } from '../engine/elan';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import type { IdDeModeDeCiblage } from '../data/schemas/defs/combat/actions';
import type { Get, Set } from './flowTypes';
import type { ActionDeClasse } from './classesDesActions';
import type { Combatant } from '../engine/types';
import { ciblesBasculees } from './reglagesDuJet';
import { attackTestLabel } from '../engine/modeDeCombat';
import { incantationArcane } from '../engine/canauxDeMagie';
import { inattaquable, refusVerrouDAction } from '../engine/conditions';
import { isOutOfAction } from '../engine/poseDesEtats';
import { cibleImposee, refusActionDepensee, refusDAttaquer, refusHorsDEtatDAgir, refusHorsDeLaCibleImposee, refusPriereImposee } from './refusDuTour';
import { avertirLeDetourne, cibleDeMeleeOuverte, isEngaged, reachTiles } from '../engine/engagement';
import { acheterUneAttaque, spendableAdvantage } from './combat/advantagePool';
import { ciblesDePulsion, isFrenzied } from '../engine/psychology';
import { estSoignable, estUneOuverture, ouvertureDuSoin } from './soin';
import { libelleDuSoin } from './jetsEnVue';
import type { DispellableSpell } from '../engine/dispel';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import { idDeLaStructure, isInanimate, isStructure, structureImmune } from '../engine/structures';
import { tileKey, type Pt } from './monde/path';
import { echelleDe } from '../geometry/grid';
import { rotateDir8 } from '../geometry/dir8';
import { distanceDeContact } from './monde/footprint';
import { drsMedians } from './monde/chanceDuTest';
import type { routeVers } from './conduiteDeCoque';
import { decorsEnCaseEtage } from './monde/decorIndex';
import { casesDeLArete } from './monde/scene';
import { decorVise, fermetureDe } from './monde/decorVise';
import { capEnCombat } from './planDeNavire';
import { bordQuiSepare, serveTargetPoste, isPosteManned, vehiculeDeBord } from './monde/shipPostes';
import { executerPoussee } from './pousseeDeCombat';
import { testDeLAuteur } from '../engine/marcheDuFlux';
import { tempsSuspendu } from '../engine/suspension';
import { apercoit } from '../engine/perception';
import { campOf } from '../engine/relations';
import { corpsQuiPorte, depenserLeMouvement, segmentJoue, prendreToutLeMouvement, attackGeomOf, combatGeomOf, pickAttackWeapon } from './mount';
import { actorIn, inBattleId } from './monde/combatants';
import { designationOuverte, detenteurDuCiblage } from './targetingHolder';
import { attaqueDeCle } from '../engine/creatureAttacks';
import { ouvrirLEtape } from './rollSeam';
import { dataLabel } from '../data/schemas/dataLabel';
import { refuserGeste, refuserGesteDuSiege } from './refusVisible';
import type { LaissezPasser } from '../engine/actesReconnus';
import type { GesteRetenu } from './pendings/cloture';
import { agressionDe, faitsDuSort, franchirLaPorte } from './infraction';
import { chargeArmee, intentionLocale } from './localIntent';
import { t, type MsgKey } from '../i18n';
import { bus, EVT } from './bus';
import type { BattleState } from './etatDeBataille';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import { attackPlan, apercuDeLaSeconde, ciblesDeLaDoubleFrappe } from './combat/resolution';
import { previewAttack, outOfSightTargetIds, difficultyOf } from './combat/apercu';
import { firedAttackBlock } from './combat/environnement';
import { refusDuDetourne, firedWeapon } from './combat/arme';
import { refusDuPrudent, castOutOfSightTargetIds, retenuParLaPeur, type AttackPlan } from './combat/deplacement';
import { noteApproachMove, frappePiloteeEnAttente } from './combat/tourPilote';
import { placingZoneOf, placedZoneValidAt } from './combat/poseDuSort';
import { castZoneSpell, castSpell, castTargetBlock, sortsDissipables } from './combat/incantation';
import { candidatesDeLIncantation, spellSightOf } from './combat/ciblesDeSurincantation';
import { commitPlacedZone } from './combat/lancement';
import { ciblesDuBalayage } from './combat/attaque';
import { etapeDeProtection } from './combat/protection';
import { atteintsDeLAttaque } from './combat/critique';
import { withArmedStance } from './combat/defense';
import { souffleDuSort, poserLeTeleporte } from './combat/crochets';
import { declarerLaCharge } from './combat/gratuites';
import { jouerLaManoeuvreSansTest } from './combat/passive';
import { effectiveSpellOf } from './combat/surincantation';
import { voileDuLieu } from './meteoDuLieu';
import { selectedAttackOption, ciblesDeManoeuvre, refusDeCibleDeManoeuvre, etapeDeManoeuvre, testDeLAttaquant } from './combatManeuvers';
import { freeAttackTargetOk, auContactEligible, refusDEmpoignade, type AttackOption } from './effetsDeManoeuvre';
import { captureMoveSnapshot, campAuContact } from './monde/combatGeometry';
import { frapperAuBout, menerAuBout } from './combat/approche';
import { emettreLeDeplacement } from './combatPlacement';
import { garanti } from '../lib/garanti';
import { ouvrirLaChargeDeChoc } from './combat/chargeDeChoc';
import type { IdDIntention } from './designations';
import { nomDe } from '../engine/nom';
import type { AttaqueDue } from './pendings/attaque';
import { etapeDIncantationCourante, incantationEnCours } from './etapeDIncantation';
import { apercuDuGeste, batteryAffordance, castAffordance, gesteAuTestDArme, type HoverTargeting, type RefusDAttaque } from './apercusDuCiblage';

/** Aperçu d'un mode à ciblage TUILE (#198) — au survol souris/curseur clavier d'une case VALIDE
 *  (`tileValidAt` déjà vrai). `target` ancre le réticule (case d'arrivée / centre de zone) ; `path`
 *  (facultatif, ≥2 points) trace la direction depuis l'origine ; `cost` porte la distance/le coût
 *  affiché ; `label` est le texte du badge (rendu par `movePreviewEls`, MÊME primitive que l'aperçu de
 *  déplacement normal — pas de nouveau système visuel). */
export interface TilePreview {
  target: Pt;
  path?: Pt[];
  cost?: number;
  label: PlayerText;
}

/**
 * Un MODE de ciblage. Un mode-COMBATTANT remplit `affordance` (réticule au survol) + `commitCombatant`
 * (clic-token) ; un mode-CASE remplit `tileValidAt` + `commitTile` (clic-sol) + `tilePreview` (aperçu au
 * survol — voir `TileTargetingMode` ci-dessous, qui rend les trois REQUIS pour un mode-case : la garde
 * structurelle du ticket #198, un mode-case sans aperçu ne compile pas). `candidates` (Tab/curseur) vaut
 * par défaut « les combattants dont l'affordance est 'ok' » — un mode ne le surcharge que s'il a une
 * liste propre (soin, surincantation…). Tout est PUR (lit l'état) sauf les commit (mutent via set).
 */

export interface TargetingMode {
  id: IdDeModeDeCiblage;
  /** Clé du nom de la phase de ciblage, quand ce mode est un INTERLUDE (ciblage par la carte
   *  sans modale : Frappe Mortelle, 2ᵉ frappe, Surincantation, pose de zone, bordée, téléportation).
   *  Rendu avec sa consigne (`consigneDuCiblage`) — la SORTIE, elle, vit au registre des actions
   *  (`surface: 'interlude'`). Absent = mode ordinaire, aucun bandeau. */
  phase?: MsgKey;
  /** CONSIGNE de la phase : ce que la carte attend du joueur (clé du catalogue `src/i18n`). Absente = mode ordinaire. */
  consigne?: MsgKey;
  affordance?(get: Get<Jeu>, active: Combatant, target: Combatant): HoverTargeting;
  candidates?(get: Get<Jeu>, active: Combatant): Combatant[];
  /** Les `candidates` de ce mode sont-ils PEINTS en anneaux sur le terrain quand il tient le ciblage,
   *  et de quelle TEINTE ? `'ami'` = la cible élue est un allié (anneau vert : Soin) ; `'ennemis'` =
   *  un adversaire. Absent = ce mode ne peint aucun anneau de candidat (l'attaque en mode neutre a les
   *  siens, `validTargets` ; Dissiper n'en peint pas). SÉMANTIQUE D'AFFICHAGE déclarée au
   *  mode : le peintre ne connaît aucun id. */
  anneauCandidats?: 'ami' | 'ennemis';
  commitCombatant?(get: Get, set: Set, active: Combatant, id: string, opts?: BattleClickOpts): void;
  /** Ce clic-token, sur CETTE cible, n'ouvre-t-il qu'un CHOIX D'ÉCRAN — le paramètre borné qui reste
   *  à demander — sans rien commettre au jeu ? PUR. Vrai = le geste se joue ENTIER chez l'ÉMETTEUR :
   *  `emettreIntentInvite` (`reseau.ts`) ne l'envoie pas à l'hôte (`INTENT_ELECTION_LOCALE`), au même titre que l'intention
   *  armée est un mode d'écran qui ne voyage pas. Absent = tout clic de ce mode est un geste de jeu. */
  electionLocale?(get: Get, id: string): boolean;
  tileValidAt?(get: Get<Jeu & Partial<CatalogueDeLaPartie>>, active: Combatant, pt: Pt): boolean;
  commitTile?(get: Get, set: Set, active: Combatant, pt: Pt): void;
  tilePreview?(get: Get<Jeu>, active: Combatant, pt: Pt): TilePreview | null;
}

/** Mode-CASE COMPLET : `tileValidAt`/`commitTile`/`tilePreview` tous requis — un mode qui cible des
 *  tuiles (catalogue `TILE_MODES`) DOIT fournir son aperçu, sinon erreur de compilation (#198). */
export type TileTargetingMode = TargetingMode & Required<Pick<TargetingMode, 'tileValidAt' | 'commitTile' | 'tilePreview'>>;

/**
 * Les options que le clic d'une case porte (`cliquerLaCase`) : la confirmation de l'émetteur, et l'intention que le clic
 * commet (`intentionId`, spec HUD § ARBITRAGE 2026-08-19), d'où le receveur dérive la Charge et la Course et dont il juge
 * l'offre (`localIntent.intentionDuClic`). Elle voyage avec le geste :
 *  - COOP : l'intention est locale au CLIENT (`localIntent`, hors snapshot) ; l'émetteur la joint
 *    (`localIntent.INTENTION_JOINTE_AUX_ARGS`) ;
 *  - RÉ-ENTRÉE : un geste différé par un gate est rejoué quand le premier clic a dissous l'intention ; elle voyage dans
 *    ce qui le diffère : le choix cavalier/monture (`pendingMountTarget`), la `meta` des étapes de la Bénédiction de
 *    Protection et du Test `calme-d-approche`.
 * Absente : l'intention locale du propriétaire du store.
 */
export type OptionsDuClic = { confirm?: boolean; intentionId?: IdDIntention };

/** Options du clic d'un combattant (`cliquerLeCombattant`) : celles du clic, et les sauts de portail d'une relance dans
 *  le noyau (`skipMountChoice`, `wardCleared`). */
export type BattleClickOpts = OptionsDuClic & { skipMountChoice?: boolean; wardCleared?: boolean };

/**
 * Verdict UNIQUE de l'attaque du mode ATTAQUE : `attackAffordance` le rend en `invalid`, `attackClickCommit`
 * le lit en tête. `plan` = celui de l'approche-puis-frappe (`attackPlan`), `null` pour une option qui ne
 * frappe pas (zone, Au contact, Empoignade). `approche` = la Charge armée par l'intention du clic (`chargeArmee`).
 * LDB 09 l.219 ; LDB 13 l.114 ; LDB 16 l.52 ; LDB 16 l.125 ; LDB 21 l.33 ; LDB 40 l.71 ; LDB 85 l.237 ; spec HUD § 2026-08-19.
 */
export function refusDAttaque(get: Get, active: Combatant, target: Combatant, option: AttackOption, plan: AttackPlan | null, { approche }: { approche: boolean }): RefusDAttaque | null {
  const s = get();
  const battle = s.battle!;
  const cat = catalogueDu(s);
  if (option.refus) return { reason: 'hors-d-etat', raison: option.refus };
  if (plan && frappePiloteeEnAttente(battle, active.id)) {
    return { reason: 'frappe-en-attente', raison: { motif: 'frappeEnAttente' } };
  }
  // L'Empoignade juge l'état d'agir et la Prière imposée à son ouverture (`refusDEmpoignade`) : « Briser » n'est pas une
  // Action. LDB 14 l.159
  const horsDAgir = option.targeting === 'grapple' ? refusVerrouDAction(active, cat) : refusHorsDEtatDAgir(active, cat) ?? refusVerrouDAction(active, cat) ?? (option.cost.action ? refusPriereImposee(active) : null);
  if (horsDAgir) return { reason: 'hors-d-etat', raison: horsDAgir };
  if (tempsSuspendu(target)) return { reason: 'cibleInattaquable', raison: { motif: 'cibleInattaquable', qui: nomDe(target) } };
  const detourne = option.targeting === 'grapple' ? null : refusDuDetourne(get, active, target);
  if (detourne) return { reason: detourne.motif, raison: detourne };
  const prudence = refusDuPrudent(get, active, { cible: target });
  if (prudence) return { reason: 'interdite', raison: prudence };
  const ft = cibleImposee(s, () => voileDuLieu(s, active), active, cat);
  if (ft && ft.id !== target.id) return { reason: 'cible-imposee', raison: refusHorsDeLaCibleImposee(active, ft, 'frenzyMustAttack', cat) };
  const auContactInterdit = option.targeting === 'aucontact' ? refusDAttaquer(active, 'all', cat) : null;
  if (auContactInterdit) return { reason: 'attaqueInterdite', raison: auContactInterdit };
  if (option.freeManeuverId && !freeAttackTargetOk(s.scene, battle, active, option.freeManeuverId, target, cat)) {
    return { reason: 'cible-gratuite', raison: { motif: 'cibleGratuiteInterdite', qui: nomDe(target), attaque: dataLabel(option.label) } };
  }
  const horsDAtteinte = option.targeting === 'zone' && option.def && refusDeCibleDeManoeuvre(s.scene, battle, voileDuLieu(s, active), s.possessions, active, option.def, target, cat);
  if (horsDAtteinte) {
    return { reason: horsDAtteinte === 'horsDeLaRoute' ? 'range' : horsDAtteinte, raison: horsDAtteinte === 'interdite' ? { motif: 'cibleNonVivante', qui: nomDe(target), attaque: dataLabel(option.label) } : horsDAtteinte === 'horsDeLaRoute' ? { motif: 'horsDeLaRoute', qui: nomDe(target) } : { motif: horsDAtteinte === 'range' ? 'cibleHorsDePortee' : 'ligneDeVueMasquee' } };
  }
  const piece = option.def?.arme === undefined ? null : firedAttackBlock(get, active, target, option.def.arme); // EW 19 l.5-7, l.66
  if (piece) return { reason: piece.motif, raison: piece };
  if (!plan) return null;
  const interdite = plan.kind !== 'attaque' && plan.kind !== 'bloque' ? refusDAttaquer(active, 'melee', cat) : null;
  if (interdite) return { reason: 'attaqueInterdite', raison: interdite };
  // Le Mouvement paie l'attaque : aucun ne reste pour l'approche. LDB 85 l.314 ; CRB 115 l.374
  if (option.cost.movement && plan.kind !== 'attaque' && plan.kind !== 'bloque') return { reason: 'range', raison: { motif: 'meleeOutOfRange' } };
  const depensee = option.cost.action && plan.kind !== 'attaque' ? refusActionDepensee(battle) : null;
  if (depensee) return { reason: 'action-depensee', raison: depensee };
  const gesteImpose = isFrenzied(active) || !!ft || !option.cost.action;
  if (plan.kind !== 'attaque' && plan.kind !== 'bloque' && !approche && !gesteImpose) {
    return { reason: 'approche-non-armee', raison: { motif: 'approcheNonArmee', qui: nomDe(target) } };
  }
  if (plan.kind === 'bloque') {
    const p = previewAttack(get, active, target, undefined, { weaponUid: option.weaponUid });
    return { reason: p.blocked === 'temps' ? 'tirEmpecheParLeTemps' : p.blocked === 'horsDuTirEnSelle' ? 'arc' : p.blocked === 'cibleInattaquable' ? p.blocked : p.blocked ? 'los' : p.kind === 'melee' && isEngaged(active, battle.combatants, cat) ? 'engaged' : 'range', raison: plan.reason };
  }
  if (plan.kind === 'attaque' && !option.freeManeuverId && !ft && !isInanimate(target) && !cibleDeMeleeOuverte(active, target, battle.combatants, cat)
    && previewAttack(get, active, target, undefined, { weaponUid: option.weaponUid }).kind === 'melee') {
    return { reason: 'engaged', raison: { motif: 'engageAilleurs', qui: nomDe(active), cible: nomDe(target) } };
  }
  if (plan.kind === 'attaque' && !option.freeManeuverId) {
    const block = firedAttackBlock(get, active, target, option.weaponUid);
    if (block) return { reason: block.motif, raison: block };
  }
  return null;
}

/** Le plan d'approche-puis-frappe de l'option armée, `null` pour une option qui ne frappe pas. */
function planDuGeste(get: Get, active: Combatant, target: Combatant, option: AttackOption): AttackPlan | null {
  return gesteAuTestDArme(get, active, target, option)
    ? attackPlan(get, active, target, { reach: option.reach, forceMelee: option.forceMelee, weaponUid: option.weaponUid })
    : null;
}

/** `target` est-il une cible d'attaque de `active`, hors de combat compris : le camp ADVERSE (camp relatif ; soin et sort ont
 *  leurs modes), ou un combattant que vise sa pulsion d'attaque (`ciblesDePulsion`), que rien ne rend inattaquable et qu'il
 *  aperçoit. LDB 17 l.68 ; LDB 21 l.21 ; #3045 */
function cibleDAttaque(battle: Pick<BattleState, 'combatants'>, active: Combatant, target: Combatant, cat: Catalogue): boolean {
  return (campOf(target) !== campOf(active) || ciblesDePulsion(active, battle.combatants, cat).some((c) => c.id === target.id))
    && !inattaquable(target, cat) && apercoit(active, target, cat, 'adversaire');
}

function attackAffordance(get: Get, active: Combatant, target: Combatant): HoverTargeting {
  const s = get();
  const battle = s.battle!;
  const cat = catalogueDu(s);
  // Pièce de siège SERVABLE (poste, MDG 57 / AA 79 l.7) : un poste-porteur qu'on peut REJOINDRE (chef si non
  // servi, renfort sinon) → réticule « Servir » ; le clic rejoint l'équipe (jamais une attaque futile sur l'engin
  // inerte). Prioritaire. SOURCE `serveTargetPoste` (= hotbar/IA). Le tooltip d'ÉQUIPE (IsoStage) montre le détail.
  if (target.postes?.length) {
    const p = serveTargetPoste(get().scene, active, target, battle.combatants, get().catalogue);
    if (!p) return { kind: 'none' };
    const join = isPosteManned(p, battle.combatants);
    return { kind: 'ok', line: 'solid', title: t(join ? 'consigne.titre.renfort' : 'consigne.titre.servir', { piece: dataLabel(p.item.label) }), skill: t(join ? 'consigne.poste.renfort' : 'consigne.poste.chef'), base: 0, mod: 0, dmg: null };
  }
  const option = selectedAttackOption(s.scene, active, battle, cat);
  if (!option) return { kind: 'none' }; // mode non-attaque (cast/heal/…) ou aucune attaque abordable
  if (!cibleDAttaque(battle, active, target, cat)) return tempsSuspendu(target) && campOf(target) !== campOf(active) ? { kind: 'invalid', reason: 'cibleInattaquable' } : { kind: 'none' };
  // Structure (mur/porte) : le réticule tombe (none) quand AUCUNE arme du porteur ne peut l'abîmer
  // (`structureImmune` — Impénétrable / Résistant, `ADE II 29 l.187-191` ; même filtre que l'IA, `ai.ts`) :
  // le survol retombe alors sur le déplacement (monter au rempart) au lieu d'un « hors de portée » absurde.
  // Une pièce de siège SERVIE la rend ciblable. Chemin JOUEUR : indépendant du drapeau `siege` de la
  // rencontre, qui ne gouverne que le vivier de l'IA. Une arme qui l'abîme reste ciblable : son Bonus
  // d'Endurance se compte une fois de plus par catégorie de Taille au-dessus du porteur (`AA 77 l.7`).
  if (isStructure(target) && active.weapons.every((w) => structureImmune(w, target, cat))) return { kind: 'none' };
  // LE SURVOL N'AFFICHE QUE LE FAISABLE (contrat de ce fichier, arbitrage 2026-08-24) : le verdict du clic,
  // l'intention de Charge lue au client.
  const plan = planDuGeste(get, active, target, option);
  const refus = refusDAttaque(get, active, target, option, plan, { approche: chargeArmee(intentionLocale(get)) });
  if (refus) return { kind: 'invalid', reason: refus.reason };
  if (option.targeting === 'zone') { // Souffle/Vomi/Langue/Regard/Étreinte : réticule simple
    const route = option.def && ciblesDeManoeuvre(s.scene, battle, voileDuLieu(get(), active), get().possessions, active, option.def, target, cat).route;
    return { kind: 'ok', line: route ? 'solid' : 'dashed', title: dataLabel(option.label), ...testDeLaManoeuvre(active, option, cat), base: 0, mod: 0, dmg: null, ...(route ? { path: route.chemin } : {}) };
  }
  if (option.targeting === 'aucontact') // « Au Contact » (LDB 62 l.174) : Test opposé de Corps à corps, pas une frappe
    return auContactEligible(active, target)
      ? { kind: 'ok', line: 'dashed', title: t('fenetre.auContact'), skill: testSkillLabel({ skill: { id: 'corps-a-corps' } }, cat), base: 0, mod: 0, dmg: null }
      : { kind: 'none' };
  if (option.targeting === 'grapple') // Empoignade (LDB 14 l.159) : Test opposé de Force, pas une frappe ; par la gratuite du Tentacule qui tient la cible (LDB 85 l.405)
    return !refusDEmpoignade(s.scene, battle, active, target, option.kind, cat)
      ? { kind: 'ok', line: 'dashed', title: t('fenetre.empoignade'), skill: testSkillLabel({ characteristic: 'force' }, cat), base: 0, mod: 0, dmg: null }
      : { kind: 'none' };
  // === MÊLÉE (Arme + gratuites) : approche-puis-frappe — chemin réel + réticule au survol (le clic commet) ;
  // l'aperçu est calculé depuis la case d'ARRIVÉE. Seul geste dont la Difficulté se compose depuis une arme
  // (`gesteAuTestDArme`, le prédicat de l'aperçu d'attaque de la projection).
  if (!plan || plan.kind === 'bloque') return { kind: 'none' };
  // `option.weaponUid` ÉPINGLE l'arme du poste servi pour l'option DÉDIÉE « Servir » (jamais pour 'arme',
  // qui reste auto-choisie parmi les armes PERSONNELLES — `pickAttackWeaponList`/addendum « un intent, une entrée »).
  const p = apercuDuGeste(get, active, target, option, plan.kind === 'attaque' ? undefined : plan.dest);
  const palier = difficultyOf(p);
  return {
    kind: 'ok',
    // Gratuite (Morsure/Caudale/Tentacule) = toujours mêlée (trait solide) ; Arme = tir pointillé si à distance.
    line: option.freeManeuverId ? 'solid' : p.kind === 'distance' ? 'dashed' : 'solid',
    title: dataLabel(p.weapon.label),
    skill: attackTestLabel(active, p.weapon, p.kind, cat),
    base: p.base,
    // L'aperçu porte DÉJÀ sa cible plafonnée et écrêtée (`previewAttack` → `rollLine`) : le réticule
    // lit l'écart base→cible, il ne recombine rien (une 2ᵉ passe de `combineMods` amputerait la
    // ligne de plafond que l'aperçu vient de nommer).
    mod: p.target - p.base,
    // Difficulté du geste : celle que le SOCLE a composée pour CETTE cible (`previewAttack` →
    // `rollLine` → `composeDifficulty`), dans les termes de la modale — jamais recomposée ici.
    ...(palier ? { difficulty: palier } : {}),
    dmg: p.dmg, // (gratuite : Dégâts de l'arme tenue = cosmétique ; le chemin/réticule, lui, est exact)
    path: plan.kind === 'attaque' ? undefined : plan.path,
  };
}

/** Alliés soignables à portée de `active` (soi et son camp au contact). */
const soignablesAPortee = (s: Jeu, active: Combatant): Combatant[] =>
  (s.battle ? campAuContact(s.scene, s.battle, active).filter((c) => estSoignable(s, active, c)) : []);

/** Mode SOIN (Guérison, LDB 09 ; Dextérité sous Bandages, LDB 74 l.41) : réticule « Soigner » sur soi + alliés
 *  adjacents qu'un soin de combat ouvert par `active` atteint (`ouvertureDuSoin`) ; à portée sans soin de combat, la
 *  cible est refusée au clic. */
function healAffordance(get: Get, active: Combatant, target: Combatant): HoverTargeting {
  const s = get();
  const cat = catalogueDu(s);
  if (!soignablesAPortee(s, active).some((c) => c.id === target.id)) return { kind: 'none' };
  const ouverture = ouvertureDuSoin(s, active, target);
  if (!estUneOuverture(ouverture)) return { kind: 'invalid', reason: 'sans-soin-de-combat' };
  return { kind: 'ok', line: 'solid', title: t('consigne.titre.soin'), skill: libelleDuSoin(ouverture.test, cat, ouverture.mode), base: 0, mod: 0, dmg: null };
}

/** Sorts dissipables (`sortsDissipables`) dont un combattant donné est un support (`carriers`). PUR :
 *  source unique du mode de ciblage ET du panneau-paramètre de la console. */
export function dispellableOnCarrier(get: Get<Jeu>, carrierId: string): DispellableSpell[] {
  return !get().battle ? [] : sortsDissipables(get()).filter((d) => d.carriers.includes(carrierId));
}

/** Mode DISSIPATION (LDB 46 l.161-165) : la cible du clic est le PORTEUR du Sort, jamais un
 *  adversaire à frapper. Un non-porteur est INVALIDE (patron `approche-non-armee`) : le survol se
 *  tait, et le clic dit sa raison (`DISPEL_MODE.commitCombatant`). */
function dispelAffordance(get: Get, _active: Combatant, target: Combatant): HoverTargeting {
  if (dispellableOnCarrier(get, target.id).length === 0) return { kind: 'invalid', reason: 'sans-sort-dissipable' };
  return { kind: 'ok', line: 'dashed', title: t('consigne.titre.dissipation'), skill: testSkillLabel(incantationArcane(), catalogueDu(get())), base: 0, mod: 0, dmg: null };
}

/** Mode SURINCANTATION (+Cible, LDB 47 l.28) : cibles supplémentaires éligibles (portée/éveillées/LdV). */
function overcastAffordance(get: Get, _active: Combatant, target: Combatant): HoverTargeting {
  const s = get();
  const pc = garanti(incantationEnCours(s), 'incantation', 'incantation surincantée');
  const caster = actorIn(s, pc.casterId);
  const cat = catalogueDu(s);
  const spell = effectiveSpellOf(pc, caster, cat);
  if (!caster || !spell || !candidatesDeLIncantation(s, pc, caster, spell, spellSightOf(get)).some((c) => c.id === target.id)) return { kind: 'none' };
  return { kind: 'ok', line: 'dashed', title: dataLabel(spell.label), skill: testSkillLabel(incantationArcane(), cat), base: 0, mod: 0, dmg: null };
}

/** Mode FRAPPE MORTELLE. LDB 14 l.9 ; LDB 62 l.161-162 */
function cleaveAffordance(get: Get, _active: Combatant, target: Combatant): HoverTargeting {
  const s = get();
  const battle = s.battle!;
  const pc = s.pendingCleave!;
  const atk = inBattleId(battle, pc.attackerId);
  if (!atk || !ciblesDuBalayage(s).some((c) => c.id === target.id)) return { kind: 'none' };
  const cat = s.catalogue;
  const weapon = firedWeapon(objetDuNarratif(s.campaignNarratif, cat), s.scene, atk, target, undefined, battle.combatants, undefined, undefined, cat); // MÊME résolution que la chaîne (resolveAttack, aucun weaponUid)
  // L'enchaînement est une VRAIE frappe : son réticule porte la valeur et la Difficulté du jet qu'il
  // ouvrira, comme le ciblage ordinaire (`attackAffordance`) — un interlude n'est pas un ciblage aveugle.
  const p = previewAttack(get, atk, target);
  return { kind: 'ok', line: 'solid', title: t('consigne.phase.frappeMortelle'), skill: attackTestLabel(atk, weapon, 'melee', cat), base: p.base, mod: p.target - p.base, dmg: p.dmg, ...(difficultyOf(p) ? { difficulty: difficultyOf(p)! } : {}) };
}

/** Mode 2ᵉ FRAPPE (deux armes, LDB 10 l.763-769) : cibles à portée de la main secondaire. */
function dualAffordance(get: Get, _active: Combatant, target: Combatant): HoverTargeting {
  const s = get();
  const battle = s.battle!;
  const ds = s.pendingDualStrike!;
  const atk = inBattleId(battle, ds.attackerId);
  const off = atk?.weapons.find((w) => w.uid === ds.offWeaponUid);
  if (!atk || !off || !ciblesDeLaDoubleFrappe(s).some((c) => c.id === target.id)) return { kind: 'none' };
  // 2ᵉ frappe = une frappe : le réticule porte la valeur et la Difficulté de SON jet — celui de la main
  // SECONDAIRE (`LDB 14 l.179`, pénalité comprise), pas celui de l'arme principale déjà résolue.
  const p = apercuDeLaSeconde(get, atk, target, off);
  return { kind: 'ok', line: 'solid', title: t('consigne.phase.deuxArmes'), skill: attackTestLabel(atk, off, p.kind, catalogueDu(s)), base: p.base, mod: p.target - p.base, dmg: p.dmg, ...(difficultyOf(p) ? { difficulty: difficultyOf(p)! } : {}) };
}

// ───────────────────────────────────────────────────────────────────────────
// Commit COMBATTANT (clic-token)
// ───────────────────────────────────────────────────────────────────────────

/** Le Test que jette `active` pour la manœuvre `option`, nommé : son attaque (`testDeLAttaquant`), à défaut le Test de l'auteur
 *  que porte son Flow (`testDeLAuteur`), sinon aucun. #7491 */
function testDeLaManoeuvre(active: Combatant, { id, def }: AttackOption, cat: Catalogue): { skill?: PlayerText } {
  const a = attaqueDeCle(traitsPortes(active, cat), id, cat, active);
  const test = a?.def.stat ? testDeLAttaquant(active, a, 0, cat).teste : def?.effects.map((e) => testDeLAuteur(e.flow)).find(Boolean);
  return test ? { skill: testSkillLabel(test, cat) } : {};
}

/** Lance la manœuvre `option` de l'actif sur `cible`, ou, sans elle, sur ceux que son `ciblage` rend : sans Test
 *  d'attaquant (`stat`) elle se résout sur-le-champ, sinon l'étape de son Test s'ouvre. LDB 85 l.170, l.290 ; CRB 115 l.374 */
export function lancerLaManoeuvre(get: Get, set: Set, passe: LaissezPasser, active: Combatant, option: AttackOption, cible?: Combatant): void {
  const battle = get().battle!;
  set({ battle: { ...battle, action: null, selectedAttack: undefined, preview: null } });
  if (!option.def?.stat) return jouerLaManoeuvreSansTest(get, set, passe, active, option.id, cible);
  const etape = etapeDeManoeuvre(get, active, { attaque: option.id, cible: cible?.id, avantage: option.modeDAvantage === 'variable' ? spendableAdvantage(battle, active) : option.cost.advantage, passe });
  if (etape) ouvrirLEtape(get, set, etape, t('fenetre.manoeuvre'));
}

/** L'aperçu de la course (`routeVers`) où `active` mène son véhicule à la cible `id` : où il l'atteint, ses cases, son cap. SWC 05 l.141 */
function apercuDeLaRoute(get: Get, active: Combatant, id: string, route: NonNullable<ReturnType<typeof routeVers>>): BattleState['preview'] {
  const etat = get(), coque = garanti(vehiculeDeBord(etat.battle!.combatants, active, etat.catalogue), active.id, 'véhicule conduit');
  const cap = rotateDir8(garanti(capEnCombat(etat, coque.id), coque.id, 'cap du véhicule conduit'), route.virage);
  return { kind: 'deplacementEtAttaque', targetId: id, dest: route.chemin[route.cases], path: route.chemin, cost: route.cases, cap };
}

/** ATTAQUE : approche-puis-frappe — le SEUL exécuteur charge/moveAttack du jeu ; `active`/`id`/`opts`
 *  fournis par l'aiguilleur (`cliquerLeCombattant`). Lit `refusDAttaque` en tête. */
function attackClickCommit(get: Get, set: Set, active: Combatant, id: string, opts?: BattleClickOpts): void {
  const { battle, scene, catalogue: cat } = get();
  if (!battle) return;
  const target = inBattleId(battle, id);
  if (!target) return;
  // Pièce de siège : un clic REJOINT l'équipe (chef/renfort) au lieu d'attaquer l'engin inerte — MÊME chemin que le
  // bouton hotbar (`servirLePoste`) et l'IA (`serveAtPoste`). `serveTargetPoste` = source unique de la cible.
  if (target.postes?.length) {
    const p = serveTargetPoste(get().scene, active, target, battle.combatants, get().catalogue);
    if (p) { get().servirLePoste(p.item.uid); return; }
  }
  // ATTAQUE unifiée : l'`AttackOption` armée (`selectedAttack`, défaut 'arme' ; les modes
  // maneuver/tentacle mappent sur leur option).
  const option = selectedAttackOption(scene, active, battle, cat);
  if (!option || !scene) return;
  if (!cibleDAttaque(battle, active, target, cat)) {
    refuserGesteDuSiege(get, set, { motif: 'cibleDeSonCamp', qui: nomDe(target) });
    return;
  }
  const plan = planDuGeste(get, active, target, option);
  const refus = refusDAttaque(get, active, target, option, plan, { approche: chargeArmee(opts?.intentionId ?? null) });
  if (refus) {
    refuserGesteDuSiege(get, set, refus.raison);
    if (refus.raison.motif === 'detourneDeLaCible') avertirLeDetourne(active, target);
    if (battle.preview) set({ battle: { ...get().battle!, preview: null } });
    bus.emit(EVT.SCENE_DIRTY);
    return;
  }
  // L'intention voyage avec le clic rejoué (`franchirLaPorte`), et la cible du couple monté y reste choisie.
  const franchir = (victimes: readonly Combatant[]): LaissezPasser | null => franchirLaPorte(get, set, active, victimes.map(agressionDe),
    { verbe: 'cliquerLeCombattant', args: [id, { confirm: true, ...(opts?.skipMountChoice ? { skipMountChoice: true } : {}), ...(opts?.intentionId ? { intentionId: opts.intentionId } : {}) }] });
  // « Au Contact » (LDB 62 l.174) : action de Test opposé (pas une frappe) → flux dédié, jamais l'approche-puis-frappe.
  if (option.targeting === 'aucontact') return get().ouvrirLAuContact(target.id);
  // Empoignade (LDB 14 l.159) : action de Test opposé de Force entre deux Empoignés → flux dédié.
  if (option.targeting === 'grapple') return get().ouvrirLEmpoignade(target.id, option.kind);
  const visees = option.def && ciblesDeManoeuvre(scene, battle, voileDuLieu(get(), active), get().possessions, active, option.def, target, cat);
  const route = visees?.route;
  if (option.targeting === 'zone' && !route) {
    const passe = franchir(visees?.affected ?? []);
    if (passe) lancerLaManoeuvre(get, set, passe, active, option, target);
    return;
  }

  // === MÊLÉE : approche-puis-frappe (le SEUL exécuteur charge/moveAttack du jeu) ===
  const apercu = route ? apercuDeLaRoute(get, active, id, route) : !plan || plan.kind === 'bloque' ? null : plan.kind === 'attaque' ? { kind: plan.kind, targetId: id } : { ...plan, targetId: id };
  if (!apercu) return;
  // Tap 1 : APERÇU — sauf confirmation (tests), ré-entrée du choix cavalier/monture,
  // ou re-tap de la même cible avec le même plan.
  const prev = battle.preview;
  const samePreview = !!prev && 'targetId' in prev && prev.targetId === id && prev.kind === apercu.kind;
  if (!opts?.confirm && !opts?.skipMountChoice && !samePreview) {
    set({ battle: { ...battle, preview: apercu } });
    bus.emit(EVT.SCENE_DIRTY);
    return;
  }
  if (!plan || plan.kind === 'bloque') {
    const passe = franchir(visees?.affected ?? []);
    if (passe) lancerLaManoeuvre(get, set, passe, active, option, target);
    return;
  }
  // Tap 2 : COMMIT. Choix parmi les corps de la case qu'aucun bord fermé ne cache (LDB 14 l.179 ; EW 16 l.11) AVANT toute résolution — on n'ouvre la
  // modale qu'une fois (skipMountChoice évite la ré-entrée après le choix).
  if (!opts?.skipMountChoice) {
    const porteur = corpsQuiPorte(battle.combatants, target);
    const ids = [...battle.combatants.filter((c) => c !== porteur && corpsQuiPorte(battle.combatants, c) === porteur), porteur]
      .filter((c) => campOf(c) !== 'groupe' && !isOutOfAction(c, cat) && !bordQuiSepare(battle.combatants, active, c, cat)).map((c) => c.id);
    if (ids.length > 1) {
      set({ pendingMountTarget: { ids, intentionId: opts?.intentionId } });
      return;
    }
  }
  // Une approche se conclut en mêlée (`attackPlan`).
  const atteints = plan.kind === 'attaque'
    ? atteintsDeLAttaque(get, withArmedStance(get, { attackerId: active.id, targetId: target.id, location: null, result: null, freeManeuverId: option.freeManeuverId, weaponUid: option.weaponUid }))
    : [target];
  if (!franchir(atteints)) return;
  // Peur (LDB 21 l.27) : charger / rejoindre une source de Peur = s'en RAPPROCHER (`retenuParLaPeur`).
  if ((plan.kind === 'charge' || plan.kind === 'deplacementEtAttaque') && retenuParLaPeur(get, set, active, plan.dest, { kind: 'entity', id, intentionId: opts?.intentionId })) return;
  if (battle.preview) set({ battle: { ...get().battle!, preview: null } });
  // LDB 41 l.142 : le Test de la cible bénie précède tout engagement, charge comprise ; son applier `protection` rejoue
  // ce clic, la garde franchie (`wardCleared`).
  const etape = opts?.wardCleared ? undefined : etapeDeProtection(get, active, target, opts?.intentionId ? { intentionId: opts.intentionId } : {});
  if (etape) {
    ouvrirLEtape(get, set, etape, t('fenetre.protection'));
    return;
  }
  // Avantage de la manœuvre dépensé UNE fois, à la frappe (après TOUS les portails — aperçu/monture/Peur/
  // ward) : gratuites de mêlée (Morsure/Caudale… coût RAW). L'Arme (cost.advantage 0) ne dépense rien.
  const mouvementAvant = get().battle!.movementUsed ?? 0;
  const avantageAvant = elanDe(active);
  const visee = active.aiming;
  if (!acheterUneAttaque(get, set, active, option.cost.advantage)) return; // AA 84 l.29-37 ; CRB 037 l.21
  if (option.cost.movement) set({ battle: { ...get().battle!, ...prendreToutLeMouvement(get().battle!, active, echelleDe(get().scene), cat) } }); // LDB 85 l.314
  const mouvementPaye = (get().battle!.movementUsed ?? 0) - mouvementAvant;
  const avantagePaye = avantageAvant - elanDe(active);
  const coutPaye = avantagePaye || mouvementPaye ? { advantage: avantagePaye, movement: mouvementPaye, visee } : undefined;
  // === Approche-puis-frappe : DEUX beats explicites ===
  let apresDeplacement: readonly string[] | undefined;
  let pa: AttaqueDue;
  if (plan.kind === 'charge') {
    if (ouvrirLaChargeDeChoc(get, set, active, target, plan.path, { ...option, coutPaye })) return; // AA 68 l.23
    // Charge (LDB 15 l.35-37) : se ruer au contact (portée de Course) puis attaquer — manœuvre
    // PLEINE (consomme tout le Mouvement). Combat monté : empreinte/Course de la MONTURE.
    // Undo PRÉ-JET (retour playtest) : capture l'état d'AVANT la charge pour pouvoir Annuler un misclic
    // tant qu'aucun dé n'est lancé et que la cible n'a pas répondu (`jetAnnuler('cascade')`) — positions, orientation,
    // Mouvement, Avantage, chargé.
    const chargeUndo = {
      pos: Object.fromEntries(battle.combatants.filter((c) => c.pos).map((c) => [c.id, { ...c.pos! }])),
      facing: { ...get().facing }, movedPreAction: battle.movedPreAction, movementUsed: battle.movementUsed ?? 0,
      gainedAdvBefore: active.gainedAdvThisRound ?? false, chargedBefore: active.chargedThisTurn ?? false, avecAvantageBefore: active.chargeAvecAvantage ?? false, visee,
    };
    const chargeFrom = { ...active.pos! };
    const mene = menerAuBout(get, set, active, plan.dest, plan.path, 'charge');
    apresDeplacement = mene.glisses;
    const definitif = emettreLeDeplacement(get, set, active) || mene.definitif;
    noteApproachMove(active, chargeFrom); // LDB 21 l.27 — événement EN ATTENTE : purgé si la charge est annulée avant le jet
    set({ battle: { ...get().battle!, ...prendreToutLeMouvement(battle, active, echelleDe(get().scene), cat), action: null, preview: null } });
    const elanAvantCharge = spendableAdvantage(get().battle, active);
    const repondu = declarerLaCharge(get, set, active, target, plan.adv); // LDB 10 l.498
    const advGained = spendableAdvantage(get().battle, active) - elanAvantCharge;
    pa = { attackerId: active.id, targetId: target.id, location: null, result: null, fromCharge: true, ...(repondu || definitif ? {} : { chargeUndo: { ...chargeUndo, advGained } }), ...(option.freeManeuverId ? { freeManeuverId: option.freeManeuverId } : {}), ...(option.weaponUid ? { weaponUid: option.weaponUid } : {}) };
  } else {
    if (plan.kind === 'deplacementEtAttaque') {
      // Rejoindre la cible dans la Marche restante (pas une Charge → pas de bonus), puis attaquer.
      // MÊMES mutations qu'un segment de cliquerLaCaseDuCombat (snapshot d'annulation compris).
      const b = get().battle!;
      const snapshot = segmentJoue(b) ? b.moveSnapshot ?? null : captureMoveSnapshot(b, get().facing);
      const moveFrom = { ...active.pos! };
      const mene = menerAuBout(get, set, active, plan.dest, plan.path);
      apresDeplacement = mene.glisses;
      const definitif = emettreLeDeplacement(get, set, active) || mene.definitif;
      const apres = garanti(get().battle, active.id, 'combat du déplacement');
      noteApproachMove(active, moveFrom); // LDB 21 l.27 — événement EN ATTENTE, scellé par l'attaque qui suit
      set({ battle: { ...apres, ...depenserLeMouvement(apres, active, plan.cost, cat), moveSnapshot: definitif ? null : snapshot, action: null, reachable: new Map(), preview: null } });
      bus.emit(EVT.SCENE_DIRTY);
    }
    if (option.freeManeuverId) {
      // Frappe GRATUITE (Morsure/Caudale/Tentacule) — déjà à portée (Allonge 1) : résolveur = arme
      // naturelle synthétique (freeAttackWeapon, via `pa.freeManeuverId`) ; pas de gate Allonge/munitions.
      pa = { attackerId: active.id, targetId: target.id, location: null, result: null, freeManeuverId: option.freeManeuverId, ...(option.weaponUid ? { weaponUid: option.weaponUid } : {}) };
    } else {
      // Arme effectivement employée : choix EXPLICITE (poste servi → `option.weaponUid` épingle le canon)
      // sinon auto — chaque candidate de mêlée évaluée avec SA PROPRE géométrie (`pickAttackWeapon`,
      // #BUG-A : une arme personnelle n'hérite jamais de l'allonge de la coque servie) — PAS weapons[0],
      // sinon un héros mixte mêlée+distance ne pourrait jamais tirer une cible éloignée (LDB 62 l.282).
      const battleNow = get().battle!;
      const w = pickAttackWeapon(get().scene, battleNow, active, target, option.weaponUid);
      if (w.type === 'melee' && distanceDeContact(get().scene, attackGeomOf(battleNow, active, w), combatGeomOf(battleNow, target), cat) > reachTiles(w, echelleDe(get().scene))) {
        refuserGesteDuSiege(get, set, { motif: 'meleeOutOfRange' }); // aucune arme à distance dispo → mêlée hors de portée
        return;
      }
      pa = { attackerId: active.id, targetId: target.id, location: null, result: null, ...(option.weaponUid ? { weaponUid: option.weaponUid } : {}) };
    }
  }
  // (2) FRAPPE — après le glissé d'approche (sur-le-champ au contact) : la suite du tour du joueur, armée par l'armeur
  // unique (`armerLaSuite`), ouvre la SÉQUENCE de combat (jet d'attaque = ÉTAPE 0).
  frapperAuBout(get, set, active, target, pa, coutPaye, apresDeplacement);
}

/** Ceux que `spell`, lancé sur `cible`, viserait : elle, ou ceux du Souffle qu'il délivre. */
export const visesDuClic = (s: Jeu & CatalogueDeLaPartie, active: Combatant, spell: EntreeDuDataset<'spells'>, cible: Combatant): Combatant[] => {
  return spell.breathAttack && s.battle ? ciblesDeManoeuvre(s.scene, s.battle, voileDuLieu(s, active), s.possessions, active, souffleDuSort(active, spell, spell.breathAttack, drsMedians(s.catalogue), s.catalogue).def, cible, s.catalogue).affected : [cible];
};

/** CAST : un token n'est pas une cible de ZONE (la zone se pose après le jet) → modale ; sinon
 *  l'incantation vise l'allié/ennemi/soi. */
function castClickCommit(get: Get, set: Set, active: Combatant, id: string): void {
  const { battle, catalogue: cat } = get();
  if (!battle || !battle.selectedSpellId) return;
  const target = inBattleId(battle, id);
  if (!target) return;
  // Cible hors d'atteinte (portée/LdV) : refus DIT au point du geste, et RIEN ne s'ouvre — AVANT le
  // routage de ZONE, sinon un sort de zone ouvrait sa cascade sans un mot sur une cible que
  // l'affordance déclarait déjà hors d'atteinte. MÊME mesure que le survol et que `castSpell`.
  const spell = entreeDe('spells', battle.selectedSpellId, cat);
  const horsAtteinte = spell ? castTargetBlock(get, active, spell, target) : null;
  if (horsAtteinte) {
    if (horsAtteinte.refus.motif === 'detourneDeLaCible') avertirLeDetourne(active, target);
    return void refuserGeste(get, set, horsAtteinte.refus);
  }
  const geste: GesteRetenu = { verbe: 'cliquerLeCombattant', args: [id, { confirm: true }] };
  // Sort de ZONE : un token n'est pas une cible (la zone se pose après le jet) → modale.
  if (castZoneSpell(get, set, active, battle.selectedSpellId, geste, battle.selectedSupportUid, battle.sortLibre)) return;
  // L'incantation peut viser un allié, un ennemi ou soi-même.
  castSpell(get, set, active, target, battle.selectedSpellId, geste, battle.selectedSupportUid, undefined, battle.sortLibre);
}

// ───────────────────────────────────────────────────────────────────────────
// Commit CASE (clic-sol)
// ───────────────────────────────────────────────────────────────────────────

/** Le combattant que le mode `teleportation` déplace (`crochetDeTeleportation`). */
export const teleporteDe = (s: Pick<Jeu, 'battle' | 'scene'>): Combatant | undefined => {
  const id = s.battle?.teleportes?.[0]?.id;
  return id === undefined ? undefined : inBattleId(s.battle, id) ?? decorVise(s.scene, id);
};

function pushCommitTile(get: Get, set: Set, active: Combatant, pt: Pt): void {
  if (!get().battle?.reachable.has(tileKey(pt.x, pt.y, pt.z))) return;
  if (!executerPoussee(get, set, active, pt)) refuserGeste(get, set, { motif: 'formationBloquee' });
}

/** Sort de ZONE sélectionné : le clic-case OUVRE la modale — le centre se choisit APRÈS le jet.
 *  Sort qui vise un objet : celui de la case cliquée ; une porte : celle qui borde la case, ou le contenant qui s'y tient. Tout autre : clic-sol sans effet en mode cast. */
function castCommitTile(get: Get, set: Set, active: Combatant, pt: Pt): void {
  const { battle, scene, catalogue: cat } = get();
  const geste: GesteRetenu = { verbe: 'cliquerLaCaseDuCombat', args: [{ ...pt }] };
  const cible = entreeDe('spells', battle?.selectedSpellId ?? undefined, cat)?.target;
  const decor = scene && cible?.kind === 'decor' && cible.quoi.includes('objet') ? decorsEnCaseEtage(scene, pt.x, pt.y, pt.z ?? 0, cat)[0] : undefined;
  const porte = scene && !decor && cible?.kind === 'decor' && cible.quoi.includes('porte')
    ? [...decorsEnCaseEtage(scene, pt.x, pt.y, pt.z ?? 0, cat).map((e) => e.id), ...(scene.walls ?? []).filter((w) => (w.z ?? 0) === (pt.z ?? 0) && (w.side === 'N' || w.side === 'E') && casesDeLArete(w.x, w.y, w.side).some((c) => c.x === pt.x && c.y === pt.y)).map(idDeLaStructure)]
      .find((id) => fermetureDe(scene, id, cat)) : undefined;
  const visee = decor?.id ?? porte;
  const vise = visee ? decorVise(scene, visee, cat) : undefined;
  if (vise && battle?.selectedSpellId && (battle.sortLibre || !battle.acted) && !incantationEnCours(get())) return castSpell(get, set, active, vise, battle.selectedSpellId, geste, battle.selectedSupportUid, undefined, battle.sortLibre);
  if (battle && battle.action === 'incantation' && battle.selectedSpellId && (battle.sortLibre || !battle.acted) && !incantationEnCours(get())) {
    castZoneSpell(get, set, active, battle.selectedSpellId, geste, battle.selectedSupportUid, battle.sortLibre);
  }
}

/** Pose la zone en cours sur la case d'un combattant cliqué (cast-zone / siège). */
function placingCommitCombatant(get: Get, _set: Set, _active: Combatant, id: string): void {
  const t = inBattleId(get().battle, id);
  if (t?.pos) get().cliquerLaCaseDuCombat({ ...t.pos });
}

// ───────────────────────────────────────────────────────────────────────────
// Les MODES (objets statiques) + l'aiguilleur
// ───────────────────────────────────────────────────────────────────────────

/** Mode ATTAQUE (mode neutre) — exporté pour son IDENTITÉ, comme `CAST_MODE` : les anneaux de cibles du
 *  mode neutre se peignent quand c'est LUI qui tient le ciblage (`gameIso/stage/highlightLayer`). */
export const ATTACK_MODE = { id: 'attaque', affordance: attackAffordance, commitCombatant: attackClickCommit } satisfies TargetingMode;
/** Mode INCANTATION — exporté parce que son IDENTITÉ est ce que `battle.action` porte quand le geste
 *  est armé : tout consommateur qui demande « le mode incantation est-il armé ? » compare à CE mode
 *  (`CAST_MODE.id`). L'entrée du registre d'actions qui l'arme (`armed`) est libre de son propre id. */
export const CAST_MODE = {
  id: 'incantation', affordance: castAffordance, commitCombatant: castClickCommit, commitTile: castCommitTile,
} satisfies TargetingMode;
const BATTERY_MODE = {
  id: 'bordee', phase: 'consigne.phase.bordee', consigne: 'consigne.bordee', affordance: batteryAffordance,
  commitCombatant: (get, _set, active, id) => { get().ouvrirLaBordee(active.id, id); },
} satisfies TargetingMode;
const HEAL_MODE = {
  id: 'soins', affordance: healAffordance, anneauCandidats: 'ami',
  candidates: (get, active) => {
    const s = get();
    return soignablesAPortee(s, active).filter((c) => estUneOuverture(ouvertureDuSoin(s, active, c)));
  },
  // L'acte d'ouverture et son refus vivent dans `ouvrirLaGuerison` ; la fenêtre bascule l'acte (`jetRegler('cascade', 'acte')`).
  commitCombatant: (get, _set, _active, id) => get().ouvrirLaGuerison(id),
} satisfies TargetingMode;
/** ≥2 Sorts dissipables sur ce porteur : il reste un PARAMÈTRE à demander (le panneau borné de la
 *  console). Prédicat PARTAGÉ par l'élection locale et par le commit — une seule mesure. */
const dispelParametreADemander = (get: Get, id: string): boolean => dispellableOnCarrier(get, id).length > 1;

/**
 * Mode DISSIPATION (LDB 46 l.161-165) — armé par la case Dissiper (`battle.action === 'dissipation'`).
 * Le clic-token SÉLECTIONNE le porteur, il n'attaque JAMAIS : c'est le PORTEUR qui est la cible du
 * geste, et le SORT à dissiper qui reste à choisir (paramètre borné, spec HUD §1d). Un seul Sort sur
 * le porteur = commit direct (un panneau à un choix serait du bruit) ; N Sorts = le panneau-paramètre
 * de la console naît de l'alvéole, sur `dispelCarrierId`.
 *
 * COOP : cette élection est un choix d'ÉCRAN, elle se joue chez l'ÉMETTEUR (`electionLocale`) — le
 * porteur élu vit hors instantané (`coop.instantaneDeLaCoop`), et seul le COMMIT `dissiperLeSort`
 * voyage. Sans cette déclaration, l'intent d'un invité faisait naître le panneau chez L'HÔTE.
 */
const DISPEL_MODE = {
  id: 'dissipation', affordance: dispelAffordance,
  candidates: (get) => (get().battle?.combatants ?? []).filter((c) => dispellableOnCarrier(get, c.id).length > 0),
  electionLocale: dispelParametreADemander,
  commitCombatant: (get, set, active, id) => {
    const porte = dispellableOnCarrier(get, id);
    if (porte.length === 0) return void refuserGeste(get, set, { motif: 'sansSortDissipable' });
    if (dispelParametreADemander(get, id)) { get().designerLeSupport(id); return; }
    get().dissiperLeSort(active.id, porte[0].spellId, porte[0].casterId);
  },
} satisfies TargetingMode;
const OVERCAST_MODE = {
  id: 'surincantation', phase: 'consigne.phase.surincantation', consigne: 'consigne.surincantation', affordance: overcastAffordance, anneauCandidats: 'ennemis',
  candidates: (get) => {
    const s: Jeu & Partial<CatalogueDeLaPartie> = get();
    const pc = incantationEnCours(s);
    const caster = pc && actorIn(s, pc.casterId);
    const cat = catalogueDu(s);
    const spell = pc && effectiveSpellOf(pc, caster ?? undefined, cat);
    if (!pc || !caster || !spell) return [];
    return candidatesDeLIncantation({ ...s, catalogue: cat }, pc, caster, spell, spellSightOf(get));
  },
  commitCombatant: (get, set, _active, id) => {
    const s = get();
    const pc = incantationEnCours(s);
    const [caster, cible] = [pc ? actorIn(s, pc.casterId) : undefined, actorIn(s, id)];
    const spell = pc && effectiveSpellOf(pc, caster, s.catalogue);
    if (caster && cible && spell && !pc.extraTargetIds?.includes(id)
      && !franchirLaPorte(get, set, caster, faitsDuSort(caster, [cible], spell, s.catalogue, 'aChoisir'), { verbe: 'cliquerLeCombattant', args: [id] })) return;
    get().jetRegler('cascade', 'ciblesSupplementaires', ciblesBasculees(pc?.extraTargetIds, id), etapeDIncantationCourante(s)?.id);
  },
} satisfies TargetingMode;
/** Les adversaires que l'étape de désignation ouverte offre (`designationOuverte`). */
const adversairesEnOption = (get: Get<Jeu>): Combatant[] =>
  (designationOuverte(get())?.options ?? []).flatMap((o) => { const c = inBattleId(get().battle, o.key); return c ? [c] : []; });
const CLEAVE_MODE = {
  id: 'frappeMortelle', phase: 'consigne.phase.frappeMortelle', consigne: 'consigne.frappeMortelle', affordance: cleaveAffordance, anneauCandidats: 'ennemis',
  candidates: (get) => ciblesDuBalayage(get()),
  commitCombatant: (get, _set, _active, id) => { get().frapperEnBalayage(id); },
} satisfies TargetingMode;
const DUAL_MODE = {
  id: 'deuxArmes', phase: 'consigne.phase.deuxArmes', consigne: 'consigne.deuxArmes', affordance: dualAffordance, anneauCandidats: 'ennemis',
  candidates: (get) => ciblesDeLaDoubleFrappe(get()),
  commitCombatant: (get, _set, _active, id) => { get().frapperDeLaSecondeArme(id); },
} satisfies TargetingMode;
const DESIGNATION_MODE = {
  id: 'designation', phase: 'consigne.phase.designation', consigne: 'consigne.designation', anneauCandidats: 'ennemis',
  affordance: (get, _active, target) => (adversairesEnOption(get).some((c) => c.id === target.id) ? { kind: 'ok', line: 'dashed', title: t('consigne.titre.designation'), base: 0, mod: 0, dmg: null } : { kind: 'none' }),
  candidates: (get) => adversairesEnOption(get),
  commitCombatant: (get, _set, _active, id) => {
    const etape = designationOuverte(get());
    if (etape?.options?.some((o) => o.key === id)) get().jetRegler('cascade', 'choix', id, etape.id);
  },
} satisfies TargetingMode;
const TELEPORT_MODE = {
  id: 'teleportation', phase: 'consigne.phase.teleportation', consigne: 'consigne.teleportation',
  tileValidAt: (get, _active, pt) => !!get().battle?.reachable.has(tileKey(pt.x, pt.y, pt.z)),
  commitTile: (get, set, _active, pt) => poserLeTeleporte(get, set, pt),
  tilePreview: (get, _active, pt) => {
    const depart = teleporteDe(get())?.pos;
    return depart ? { target: pt, path: [depart, pt], label: t('consigne.titre.teleportation') } : null;
  },
} satisfies TileTargetingMode;
/** POUSSÉE d'un engin de siège (ADE II 29 l.149, Lot 2 #156) : case-cible parmi `battle.reachable`
 *  (posé par `pousserLEngin`), MÊME gabarit que TELEPORT_MODE. */
const PUSH_MODE = {
  id: 'poussee',
  tileValidAt: (get, _active, pt) => !!get().battle?.reachable.has(tileKey(pt.x, pt.y, pt.z)),
  commitTile: pushCommitTile,
  tilePreview: (get, active, pt) => {
    if (!active.pos) return null;
    const cost = get().battle?.reachable.get(tileKey(pt.x, pt.y, pt.z)) ?? 0;
    return { target: pt, path: [active.pos, pt], cost, label: t('consigne.titre.poussee', { cout: cost }) };
  },
} satisfies TileTargetingMode;
/** Pose libre d'un gabarit de zone (sort de ZdE après jet OU pilonnage indirect de siège). */
const PLACING_MODE = {
  id: 'poseDeLaZone', phase: 'consigne.phase.poseDeLaZone', consigne: 'consigne.poseDeLaZone',
  tileValidAt: (get, _active, pt) => {
    const s = get();
    const pz = placingZoneOf(s, catalogueDu(s));
    return !!pz && placedZoneValidAt(get, pz, pt);
  },
  commitTile: (get, set, _active, pt) => commitPlacedZone(get, set, pt),
  commitCombatant: placingCommitCombatant,
  tilePreview: (_get, _active, pt) => ({ target: pt, label: t('consigne.titre.poseDeLaZone') }),
} satisfies TileTargetingMode;

/** Catalogue des modes-CASE (#198) — SOURCE UNIQUE pour la garde exhaustive (test qui les itère et
 *  vérifie un aperçu non-vide sur une tuile valide) et pour tout consommateur générique (aperçu au
 *  survol, adressabilité DOM des cases valides). */
export const TILE_MODES: readonly TileTargetingMode[] = [TELEPORT_MODE, PUSH_MODE, PLACING_MODE];

/** Chaque mode, par son id (`MODES_DE_CIBLAGE`) : un id sans mode, ou un mode rangé sous un autre id, ne compile pas.
 *  L'aiguilleur ci-dessous garde SA priorité : cette table ne décide de rien. */
const MODE_PAR_ID: { readonly [M in IdDeModeDeCiblage]: TargetingMode & { readonly id: M } } = {
  attaque: ATTACK_MODE, incantation: CAST_MODE, bordee: BATTERY_MODE, soins: HEAL_MODE, dissipation: DISPEL_MODE,
  surincantation: OVERCAST_MODE, frappeMortelle: CLEAVE_MODE, deuxArmes: DUAL_MODE, designation: DESIGNATION_MODE, teleportation: TELEPORT_MODE,
  poussee: PUSH_MODE, poseDeLaZone: PLACING_MODE,
};

/** Catalogue de TOUS les modes, énumérables à l'exécution (libellé de phase d'un interlude). */
export const TARGETING_MODES: readonly TargetingMode[] = Object.values(MODE_PAR_ID);

/**
 * Ennemis GRISÉS hors Ligne de Vue du héros actif (LDB 13 l.114 ; sort : LDB 46 l.124), la source unique
 * du grisage que lit le survol (`gameIso/stage/useHoverTargeting.ts`). Le mode incantation armé se lit au
 * REGISTRE (`CAST_MODE.id`), jamais à un id d'action recopié. Vide hors combat, combat fini, ou une fois
 * l'Action engagée (`acted`) ou un autre geste armé (`action`).
 */
export function ciblesHorsDeVue(get: Get): globalThis.Set<string> {
  const { mode, battle } = get();
  if (mode !== 'battle' || !battle || battle.over) return new Set<string>();
  if (battle.action === CAST_MODE.id && battle.selectedSpellId) return castOutOfSightTargetIds(get);
  if (battle.acted || battle.action !== null) return new Set<string>();
  return outOfSightTargetIds(get);
}

/**
 * Aiguilleur UNIQUE — extrait factuellement des priorités de `cliquerLeCombattant`/`hoverAim` :
 *   pendingCleave > pendingDualStrike > incantationEnCours.pickingTargets (Surincantation) >
 *   designationOuverte > zoneEnPose (cast-zone OU siège) > battle.action ∈ {cast, heal, dispel, battery, teleport} > attack.
 * `battle.action` (string) et les `pending*` RESTENT l'état sous-jacent (ils gatent aussi mouvement/
 * fin de tour ailleurs) — on n'en DÉRIVE que le mode de ciblage.
 * La TÊTE de cette priorité (les fenêtres qui DÉTIENNENT le ciblage) est la projection de
 * `detenteurDuCiblage` (#1016), que la possession du clic chez l'invité (`targetingHolder`) projette
 * aussi : un genre de détenteur sans mode casse la compilation ici.
 */
export function currentTargetingMode(get: Get<Jeu>): TargetingMode {
  const s = get();
  const d = detenteurDuCiblage(s);
  switch (d?.genre) {
    case 'pendingCleave': return CLEAVE_MODE;
    case 'pendingDualStrike': return DUAL_MODE;
    case 'surincantation': return OVERCAST_MODE;
    case 'designation': return DESIGNATION_MODE;
    case 'zone': return PLACING_MODE;
    case undefined: break;
    default: return d satisfies never;
  }
  const action = s.battle?.action ?? null;
  if (action === 'incantation') return CAST_MODE;
  if (action === 'soins') return HEAL_MODE;
  if (action === 'dissipation') return DISPEL_MODE;
  if (action === 'bordee') return BATTERY_MODE;
  if (action === 'teleportation') return TELEPORT_MODE;
  if (action === 'poussee') return PUSH_MODE;
  return ATTACK_MODE;
}

/** Ce que la carte attend du joueur sous le mode de ciblage en cours : la phase et sa consigne ; `null` sous un mode ordinaire. */
export function consigneDuCiblage(get: Get<Jeu>): { phase: MsgKey; consigne: MsgKey } | null {
  const { phase, consigne } = currentTargetingMode(get);
  return phase && consigne ? { phase, consigne } : null;
}

/**
 * GESTES CONSOMMÉS CHEZ L'ÉMETTEUR (coop) — jumelle de `INTENTION_JOINTE_AUX_ARGS` (`localIntent.ts`) :
 * une action de clic, la façon de savoir si CE clic-là n'est qu'un choix d'ÉCRAN. Table déclarative,
 * jamais un `if (action === …)` au fil de `emettreIntentInvite` ; les intents absents d'ici voyagent tous.
 *
 * Le verdict se lit au MODE de ciblage courant (`electionLocale`) : c'est lui qui sait ce que son
 * clic-token fait, et le mode est le même des deux côtés du fil pour un ciblage armé localement.
 */
type ElectionLocale = (get: Get, args: readonly unknown[]) => boolean;
export const INTENT_ELECTION_LOCALE: Readonly<Record<string, ElectionLocale>> = {
  cliquerLaCase: (get, [, entite]) => typeof entite === 'string' && (currentTargetingMode(get).electionLocale?.(get, entite) ?? false),
} satisfies { readonly [A in ActionDeClasse<'invité'>]?: ElectionLocale };

/** Ce geste se joue-t-il ENTIER chez l'émetteur (aucun intent à envoyer) ? */
export function intentEluLocalement(get: Get, action: string, args: readonly unknown[]): boolean {
  return INTENT_ELECTION_LOCALE[action]?.(get, args) ?? false;
}

/** Les corps de la case désignée en attente (`pendingMountTarget`, LDB 14 l.179) : les ids que
 *  le choix `cibleDeMonture.cible` accepte. */
export function idsDuCoupleMonte(s: Jeu): string[] {
  return s.pendingMountTarget?.ids ?? [];
}
