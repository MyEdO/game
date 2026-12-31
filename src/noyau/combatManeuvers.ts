/**
 * MANŒUVRES de combat : celles des créatures (attaques naturelles activées, LDB 85 ; `maneuvers.json`, effets en
 * GameOp), jouées par le résolveur générique `resolveManeuver`, et les Tests de Battement (LDB 10 l.103) et de
 * Distraire (LDB 10 l.362) et du Désarmer (LDB 10 l.304), étapes de la cascade. La géométrie, la portée et l'opposition sont moteur (dérivées de
 * `ManeuverDef.ciblage`, `range`, `blast`) ; les Dégâts et États sont la donnée (`ManeuverDef.effects`).
 *
 * Module FEUILLE : n'importe RIEN de la chaîne du coup (`combat/toucheDuCoup`, `combat/apresLeCoup`).
 *
 * Le jet d'attaquant d'une manœuvre de créature est l'étape `manoeuvre`, la même pour le joueur et l'IA ; le jet
 * d'un défenseur tenu par un humain est l'étape `defenseDeManoeuvre`, celui d'un autre est jeté dans le résolveur.
 * `resolveManeuver` n'appelle pas `checkBattleOver` : son appelant le fait.
 */
import { groupesDe } from '../engine/groups';
import { traitsPortes } from '../engine/talentsPossedes';
import { campOf, type Camp } from '../engine/relations';
import { garderLesBlessures } from '../engine/reportDesBlessures';
import type { Get, Set as SetFn } from './flowTypes';
import type { BattleState } from './etat';
import {
  Combatant,
  DIFFICULTE_PAR_DEFAUT,
  type ActiveEffect,
  type Difficulty,
  type ShipPoste,
  type Weapon,
  CHAR_LABELS,
} from '../engine/types';
import { elanDe, poserLElan, regleDElanJoue } from '../engine/elan';
import { sansEsquive } from '../engine/jambes';
import { nomDe } from '../engine/nom';
import { attelageComplet, marcheDe, routeDuTrace, routeVers } from './conduiteDeCoque';
import { bordQuiSepare, motifDeSeparation, posteDeLaBataille, stationTenue, vehiculeDeBord } from './monde/shipPostes';
import { vehiculeHorsDUsage } from './problemeDeVehicule';
import { etatAZeroTenu } from '../engine/shipBuild';
import { etatDeLaJauge, jaugeDuCatalogue, tientLaJauge } from '../engine/jauges';
import { contexteDeQuiSOppose } from '../engine/decisionDuTest';
import { rollFrozenOpposedAttacker } from './combat/triggeredTest';
import { gacherLaVisee } from './visee';
import { comptePorteursDeSuite, confierLaSuite } from './effets/suites';
import { drainPendingLog, enfilerAuJournal } from './effets/journal';
import { conditionsTenues } from './soldeDuJet';
import { entiteDAction, evDuGeste, journaliser } from './combatLog';
import {
  type DefenseMode,
  type ModeDeDefenseArmee,
  type SubstitutionJetee,
  substitutionJetee,
  defenseValue,
  esquiveSeule,
  defenseBaseValue,
  DEFENSE_LABEL,
  baseTestModLines,
  lignesDuRound,
  weaponSkillId,
  attackTestOf,
  colonnesDeLaGarde,
  freeAttackWeapon,
  defenseTestOf,
  combatValue,
  armeADesarmer,
  armeDeLaParadeOuDeLaMain,
  armeDeMainPrincipale,
} from '../engine/combat';
import { defenseDuVehicule, seDeplace } from '../engine/coque';
import { isInanimate, peutLancerLeTest, vivante } from '../engine/structures';
import {
  estJete,
  reverseRoll,
  type TestResult,
  ECHEC_SANS_JET,
} from '../engine/tests';
import { issueDeMarge, issueDeTest, type IssueDeTest } from '../engine/issueDeTest';
import { effectiveChar, bonus, bonusDe } from '../engine/characteristics';
import { effectiveSkillCharKey, hasSkillAdvance, meilleurTestDe, membreAuTest, testValue, possesses, peutTenter, type TestDesigne, type VoieDuTest } from '../engine/skills';
import {
  isOutOfAction,
  peutPrendrePourCible,
  applyZeroWounds,
  stacks,
  COND,
  cannotDefend,
} from '../engine/conditions';
import { entreeDeFait, type Applique } from '../engine/faits';
import { tetesDe } from '../engine/tetesMultiples';
import type { Possession } from '../engine/possession';
import { maneuverPaidByMovement } from '../engine/traits/dispatch';
import { sourceCombattant, vise } from '../engine/psychology';
import { PSY } from '../engine/psych/registry';
import {
  armeDesTentacules,
  attaqueDeCle,
  attaquesNaturelles,
  chargeOuvre,
  attaqueNaturelle,
  creatureAttacks,
  type AttackKind,
  type CreatureAttack,
  type ManoeuvreComposee,
  prixSurLElan,
} from '../engine/creatureAttacks';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { attackKindSchema } from '../data/schemas/grammaire/valeurs/enums';
import { ficheDeLaCoque } from '../engine/navalTraits';
import { entreeDe, regleActive, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import {
  degatsDuProjectileContre,
  drDuSortContre,
  isMagicMissile,
  sourceDesDegatsDuSort,
  sousLeNiContre,
  entreeDIncantation,
  type IncantationDuProjectile,
  sousLaResistance,
  peutDissiper,
  voieDuContreSort,
} from '../engine/magic';
import { combatStakeRef, derivedStake, stakeRef, type DerivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import type { StakeRef } from '../data';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { jetDeLOpposition, oppositionDeLEtape } from './cascade';
import { tenuParUnHumain } from './sieges';
import { groupeDUnSeul, idDansLaSequence, jouerLaSequence, monoStep, openChoice, openSequence, ouvrirLEtape } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import { maxBy } from '../engine/pick';
import { garanti } from '../lib/garanti';
import { designeGaranti, rollLine } from './ligneDeJet';
import { defenseSurfaced } from './netOwnership';
import { corpsDuCouple, inBattleId } from './monde/combatants';
import { sourcesEnVue } from './monde/porteurs';
import { membresDe } from './blocs';
import { chefDe } from './deroute';
import { touchActors } from './combatOrParty';
import type { DefenseDue } from './pendings/defense';
import type { ToucheDeManoeuvre } from './pendings/suiteDuCoup';
import {
  absorptionDeLaCible,
  destinAvantLesDegats,
  issueNiee,
  martyrGuardOf,
  ouvrirLaFenetreDuDestin,
  pousserAbsorption,
  pousserSauvegarde,
  seuilsContre,
  seuilsContreLeSort,
  seuilsDeSauvegarde,
} from './combat/hitModifiers';
import type { IconIdGenerated as IconId } from '../data/schemas/icones.generated';
import { effectiveSize, sizeGap } from '../engine/size';
import { typesDesFlux } from '../engine/typesDeDegats';
import type { SourceDeDegats } from '../engine/mitigation';
import { localisationTouchee } from '../engine/localisationDuCoup';
import { effetsAgissants, suspendSource, suspensionDe } from '../engine/suspension';
import { prendreToutLeMouvement } from './mount';
import { armeLeModeDeTouche, distraireDe, feinteDe, transmetLElanAuRang } from '../engine/combatFeatures/dispatch';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';

/** Op d'attaque gratuite (Frénésie/talent) — narrowing partagé. */
import {
  distanceDeContact,
  footprintN,
  footprintTiles,
  auContact,
} from './monde/footprint';
import { type Scene } from './monde/scene';
import type { IdDIntimidation } from './designations';
import type { NomDeDonnee, PlayerText } from '../i18n/playerText';
import { profilDuPorteur } from '../engine/statblock';
import { caracteristiquesDeDefense, combatSubstitute, fearsBy } from '../engine/skillCombatApps';
import { valeurDuChefDeGuerre, withinVoice } from './monde/commandTeam';
import { ceuxQuiEntendent } from './combat/voixDansLeBruit';
import { influenceOuverte, sensibleAuCharme } from '../engine/influence';
import { auditoireGagne } from '../engine/persuasion';
import { echelleDe, sceneMetresPerTile } from '../geometry/grid';
import { tileKey, type Pt } from './monde/path';
import { poseEn } from './monde/poseDuCorps';
import { distanceEntre, porteeEnCases } from '../engine/grid';
import {
  combatantsWithinRadius,
  occupants,
} from './monde/combatGeometry';
import { voileDuLieu } from './meteoDuLieu';
import { adversairesEngages, alliesAuContactParmi } from './combat/surnombre';
import {
  cibleDegagee,
  makeLosMemo,
  pointDeVueDe,
  smokeZone,
  type VoileDeVue,
  trajetDuSouffle,
  distanceDeCombat,
} from './monde/lineOfSight';
import { FRIENDLY_FIRE_AVERSION, malDeLaFumee, malDeLaManoeuvre } from './monde/aiSpellValue';
import { chanceDeLOppose } from './monde/chanceDuTest';
import type { faitsDuLieu } from './faitsDuLieu';
import { clampZoneTiles, discTiles, entreeDeZone, sansLesVapeursChassees, type BattleZone, type PartDeZone } from './monde/zones';
import { detruireLesHordes } from './combat/vortex';
import type { LaissezPasser } from '../engine/actesReconnus';
import { conditionLockCtx } from '../engine/actorView';
import { applyTriggeredEffects, effetsDesTraits, jouerLAgression, maneuverEffects, riderDesAttributs } from './triggeredEffects';
import { emitCombatEvent } from './combatEvents';
import {
  gratuitesDArmeRestantes,
  hasFreeWeaponAttack,
  refusActionDepensee,
  refusActionIndisponible,
  refusCoque,
  refusDAttaquer,
  refusHorsDEtatDAgir,
  refusPriereImposee,
  refusSansFrappeDArme,
  refusSansMouvementIntact,
} from './refusDuTour';
import { detourneDe, engagesDe, isEngagedWith, longerThanShort, markAttacked } from '../engine/engagement';
import { estUnAnimal } from '../engine/healing';
import { areGrappling, cleDeLaPriseResolue, membreDeLaPrise, voieDEmpoignade } from '../engine/grapple';
import { acheterUneAttaque, attaquePayable, campSpend, spendableAdvantage } from './combat/advantagePool';
import { amortiDuPremierCoup, vientDeMagie } from '../engine/ops/passifs';
import { estUnDegat, opSansObjet } from '../engine/ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import {
  evalCondition,
  flowHasFreeAttack,
  flowPorteUneOp,
  issuesDuFlow,
  spellEffectOps,
  walkFlow,
  repartitionHorsDuLancer,
  type BrancheOuverte,
  type Flow,
  type NoeudABranches,
} from '../engine/flowCore';
import { cibleDeRef } from '../engine/psych/ciblage';
import { groupAdvantage } from '../engine/advantagePool';
import { bus, EVT } from './bus';
import { t } from '../i18n';
import { tablesPosees, type FragmentDeTables, type PartDeTable } from './tablesPosees';
import {
  entreeDeConsequencePerdue,
  entreeDeSansObjet,
  type EntreeDuJournal,
  type RaisonDuRefus,
} from '../engine/journal';
import type { TrappingResolver } from '../data/schemas/trappings.types';
import { mannedPosteWeapon } from '../engine/items/postes';
import { piecesDuChef } from './monde/shipPostes';
import { objetDuNarratif } from './monde/resolveursDuNarratif';

type ManeuverDef = EntreeDuDataset<'maneuvers'>;
type ManeuverMeasure = NonNullable<ManeuverDef['range']>;

// ---------------------------------------------------------------------------
// Émission d'animation + énumération
// ---------------------------------------------------------------------------

/** Émet le coup d'une manœuvre à cible unique (`melee`, `distance`) de `attacker` sur `tgt` (`EVT.ANIM_ATTACK`), touché
 *  quand ses effets s'y appliquent (`touche`), manqué quand la cible l'évite ou y résiste. */
function emitCoupDeManoeuvre(attacker: Combatant, def: ManeuverDef, tgt: Combatant, touche: boolean): void {
  if (def.ciblage !== 'melee' && def.ciblage !== 'distance') return;
  bus.emit(EVT.ANIM_ATTACK, { from: attacker.id, to: tgt.id, kind: 'creature', defense: 'aucune', result: { hit: touche }, creatureAttack: def.kind });
}

/** Chiffre flottant de Dégâts sur le pion touché — MÊME canal FX que les attaques/sorts (`useCombatFx`
 *  écoute `ANIM_FLOAT`). Sans ça, les Dégâts d'une manœuvre n'apparaissaient QUE dans le journal. */
function floatDamage(tgt: Combatant, wl: number): void {
  if (wl > 0) bus.emit(EVT.ANIM_FLOAT, { to: tgt.id, text: t('fx.blessures', { n: wl }), kind: 'blessures' });
}
/** Étiquette flottante d'ÉTAT/issue (Pétrifié, Esquivé…) sur le pion — feedback visuel de la manœuvre. */
function floatTag(tgt: Combatant, text: string): void {
  bus.emit(EVT.ANIM_FLOAT, { to: tgt.id, text, kind: 'etat' });
}

/** Conséquence POST-TOUCHE d'une manœuvre (op IMPURE de géométrie, `TablesDuJeu.apresToucheDeManoeuvre`) —
 *  l'entraînement de la Langue préhensile (LDB 85 l.213 ; pathing impur qui vit dans combat/). Appelée
 *  par `applyManeuverEffects` avec le nombre de pions *Empêtré* AVANT l'application des effets, pour que la
 *  voie SILENCIEUSE (non-héros/Surpris) ET la voie CASCADE (héros influençable) tirent à l'identique. */
export type ManeuverPostHitHook = (get: Get, set: SetFn, attacker: Combatant, def: ManeuverDef, tgt: Combatant, hadEmpetre: number) => EntreeDuJournal[] | void;

/** Les effets d'une touche de `def` : les siens (`def.effects`) et ceux des Traits qu'elle confère. ZI 15 l.19 */
const effetsDeLaTouche = (def: ManoeuvreComposee, cat: Catalogue) => [...maneuverEffects(def), ...effetsDesTraits(def.confere ?? [], cat).flatMap((s) => s.effects)];

/** Les effets authorés d'une manœuvre (`def.effects`, et ceux des Traits qu'elle confère) sur UNE cible qui a perdu
 *  l'opposition ou n'en avait pas, à l'issue et à l'Indice de sa `touche`, contre ses `defenses`, puis ce que la touche en fait
 *  (`acheverLaManoeuvre`), confié au dé quand un effet en ouvre un. Lu par la voie silencieuse (`resolveManeuver`) et par
 *  l'applier `defenseDeManoeuvre`. */
function applyManeuverEffects(get: Get, set: SetFn, attacker: Combatant, touche: ToucheDeManoeuvre, tgt: Combatant, defenses: OpsCtx['defenses']): EntreeDuJournal[] {
  const { def, indice, issues } = touche;
  const cat = get().catalogue;
  const empetre = stacks(tgt, COND.empetre, cat);
  const avant = { pb: tgt.wounds.current, empetre };
  const porteurs = comptePorteursDeSuite(get());
  const lines = applyTriggeredEffects(get, attacker, effetsDeLaTouche(def, cat), 'onHit', { victim: tgt, issue: issues?.attaquant, indice, set, attackKind: def.kind, location: def.localisationDuCritique ?? 'corps', defenses });
  if (comptePorteursDeSuite(get()) > porteurs) {
    confierLaSuite(set, [{ verbe: 'acheverLaManoeuvre', touche, avant }]);
    return lines;
  }
  return [...lines, ...acheverLaManoeuvre(get, set, attacker, touche, tgt, avant)];
}

/** Le visé de `def` réagit à l'attaque, touché ou non, l'attaquant en `victim` ; une manœuvre de zone n'attaque personne en
 *  propre. LDB 48 l.134 ; VDM 63 l.93 */
function reagirALaManoeuvre(get: Get, set: SetFn, attacker: Combatant, def: ManeuverDef, tgt: Combatant, issue: IssueDeTest | undefined = undefined, woundsDealt = 0): EntreeDuJournal[] {
  const lines: EntreeDuJournal[] = [];
  if (def.ciblage === 'melee' || def.ciblage === 'distance') emitCombatEvent('onAttacked', { get, set, battle: get().battle, self: tgt, audience: [tgt], sink: (entree) => lines.push(entree), triggerCtx: { victim: attacker, woundsDealt, issue, contactDuCorps: true, attackKind: def.kind, attackType: def.ciblage } });
  return lines;
}

/** Ce que joue la touche d'une manœuvre une fois ses effets appliqués, `avant` : les Blessures et l'État Empêtré de la
 *  cible avant eux (clôture `acheverLaManoeuvre` quand un dé les faisait attendre), l'attribut de Domaine du Sort qu'elle
 *  délivre (`riderDesAttributs`), puis les effets qui accordent des frappes (`FileDeFrappes`, #7491). */
function acheverLaManoeuvre(
  get: Get, set: SetFn, attacker: Combatant, { def, indice, issues, sort }: ToucheDeManoeuvre, tgt: Combatant, avant: { pb: number; empetre: number },
): EntreeDuJournal[] {
  const cat = get().catalogue;
  const lines: EntreeDuJournal[] = [];
  const frappes = { key: cleDesFrappes(def), porteurs: comptePorteursDeSuite(get()) };
  const wl = avant.pb - tgt.wounds.current;
  garderLesBlessures(tgt, attacker, wl, cat);
  // Une manœuvre de mêlée touche du corps de la créature, sans arme. LRCC 23 l.245
  if (def.ciblage === 'melee') emitCombatEvent('onHitTaken', { get, set, battle: get().battle, self: tgt, audience: [tgt], location: 'corps', sink: (entree) => lines.push(entree), triggerCtx: { victim: attacker, woundsDealt: wl, issue: issues?.cible, contactDuCorps: true, attackKind: def.kind, attackType: 'melee' } });
  if (wl > 0) floatDamage(tgt, wl);
  const consequences: Applique = [];
  if (tgt.wounds.current <= 0) applyZeroWounds(tgt, attacker.id, consequences, cat);
  lines.push(...consequences);
  // LDB 47 l.505 ; LDB 48 l.201 ; CRB 070 l.441-453
  if (sort) {
    const { id, roll, marge, drDIncantation, ...duLancer } = sort;
    lines.push(...riderDesAttributs(get, set, attacker, garanti(entreeDe('spells', id, cat), id, 'Sort de la manœuvre'), tgt, {
      issue: issueDeMarge(marge), woundsDealt: Math.max(0, wl), drDIncantation, location: localisationTouchee(reverseRoll(roll), tgt, cat), sort: () => ({ ...duLancer, sourceSpellId: id }),
    }));
  }
  lines.push(...tablesPosees().apresToucheDeManoeuvre(get, set, attacker, def, tgt, avant.empetre) ?? []);
  lines.push(...reagirALaManoeuvre(get, set, attacker, def, tgt, issues?.cible, wl));
  const accordent = effetsDeLaTouche(def, cat).filter((e) => flowHasFreeAttack(e.flow));
  if (!accordent.length) return lines;
  enfilerAuJournal(get, set, lines, tgt.id);
  return applyTriggeredEffects(get, attacker, accordent, 'onHit', { victim: tgt, issue: issues?.attaquant, indice, set, location: 'corps', attackKind: def.kind, frappes });
}

/** La clé d'imputation (`freeAttacksThisRound`) des frappes qu'accorde la manœuvre `def`. */
const cleDesFrappes = (def: Pick<ManeuverDef, 'id'>): string => `frappe:${def.id}`;

/** LA TOUCHE D'UNE MANŒUVRE SUR UNE CIBLE, RÉ-ENTRANTE (#6166) : la sauvegarde de la cible se jette contre une attaque, d'un
 *  Test ou magique (`seuilsDeSauvegarde`), ou contre la source de Dégâts qu'est la manœuvre (`seuilsContre`), puis son Destin s'offre, puis l'objet qu'elle porte absorbe, sauf sous Martyr, avant les effets, et la reprise de chaque fenêtre la rappelle avec la décision ;
 *  sauvée ou niée, la manœuvre n'a aucun effet sur elle, sinon `applyManeuverEffects`. Jumeau d'`appliquerLeSortSurCible`.
 *  Lu par la voie silencieuse et par l'applier `defenseDeManoeuvre`. LDB 85 l.98, l.278 ; LDB 47 l.408, l.505 ;
 *  ADE II 21 l.477, l.479 ; LSS 42 l.65 ; LDB 43 l.107 ; CRB 067 l.288 ; CRB 025 l.25 */
export function appliquerLaManoeuvreSurCible(get: Get, set: SetFn, touche: ToucheDeManoeuvre): EntreeDuJournal[] {
  const attacker = inBattleId(get().battle, touche.attackerId);
  const tgt = inBattleId(get().battle, touche.targetId);
  if (!attacker || !tgt) return [entreeDeConsequencePerdue({ libelle: dataLabel(touche.def.label) }, 'cible')];
  const { def } = touche;
  const { battle, scene, catalogue: cat } = get();
  if (touche.sauvegarde?.sauve) {
    return [{ sorte: 'coup', issue: { genre: 'touche', attaquant: nomDe(attacker), cible: nomDe(tgt), ...(touche.sort ? { sort: { id: touche.sort.id } } : {}), forme: tgt.bodyShape, mitigation: 'sans' }, chiffres: { relance: false, critique: false, degats: 0, blessures: 0 }, sansPrise: 'sauvegarde' }];
  }
  const sort = touche.sort && garanti(entreeDe('spells', touche.sort.id, cat), touche.sort.id, 'Sort de la manœuvre');
  const source: SourceDeDegats = sort ? sourceDesDegatsDuSort(attacker, sort, cat) : {
    types: typesDesFlux(effetsDeLaTouche(def, cat).map((e) => e.flow), cat), provenance: 'autre', attaquant: attacker,
    magique: !!def.magic || vientDeMagie(tgt, { caster: attacker }, cat),
  };
  if (!touche.sauvegarde) {
    const attaque = sort && isMagicMissile(sort) ? 'magique' : def.ciblage === 'melee' ? 'melee' : 'distance';
    const seuils = [
      ...(sort ? seuilsContreLeSort(tgt, sort, cat) : []),
      ...(def.stat || def.magic
        ? seuilsDeSauvegarde(battle?.combatants ?? [], attacker, tgt, attaque, scene, source, def.localisationDuCritique ?? 'corps', cat)
        : seuilsContre(tgt, source, cat)),
    ];
    if (seuils.length) {
      pousserSauvegarde(set, tgt.id, seuils, { mode: 'manoeuvre', touche });
      return [];
    }
  }
  const destin = destinAvantLesDegats(tgt, touche.destin, cat);
  if (destin === 'offert') {
    ouvrirLaFenetreDuDestin(get, set, { heroId: tgt.id, source: 'avantLesDegats', touche: { mode: 'manoeuvre', touche }, cause: { genre: 'coup', assaillantId: attacker.id } });
    return [];
  }
  if (destin === 'nie') return [{ sorte: 'coup', issue: issueNiee(attacker, tgt, touche.sort && { id: touche.sort.id }) }];
  const garde = martyrGuardOf(get(), tgt, cat) !== null;
  const blesse = effetsDeLaTouche(def, cat).some((e) => e.on === 'victime' && flowPorteUneOp(e.flow, (o) => o.op === 'wounds' && !(garde && estUnDegat(o))));
  if (!blesse || !(def.stat || def.magic)) return applyManeuverEffects(get, set, attacker, touche, tgt, undefined);
  const absorption = touche.absorption === undefined ? absorptionDeLaCible(get(), tgt, cat) : undefined;
  if (absorption) {
    pousserAbsorption(set, tgt.id, absorption, { mode: 'manoeuvre', touche });
    return [];
  }
  return applyManeuverEffects(get, set, attacker, touche, tgt, { absorption: touche.absorption, amorti: amortiDuPremierCoup(tgt, source, cat) });
}

/** Adversaire ADJACENT, encore actif, plus petit que `c` d'au moins `ecart` catégories de Taille.
 *  `targetId` borne la recherche à une cible précise (clic du joueur). LDB 85 l.387 */
export function cibleDEcartDeTaille(scene: Scene | null, battle: BattleState, c: Combatant, ecart: number, targetId: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): Combatant | undefined {
  return battle.combatants.find(
    (t) =>
      (targetId ? t.id === targetId : true) &&
      campOf(t) !== campOf(c) &&
      !isOutOfAction(t, cat) &&
      !!t.pos &&
      !!c.pos &&
      auContact(scene, c, t, cat) &&
      sizeGap(c.size, t.size, cat) >= ecart,
  );
}

/** Les manœuvres qui se partagent les Attaques gratuites des têtes de `c`, quand `def` en est une. TOS 15 l.251 ; CRB 115 l.154 */
function manoeuvresDesTetes(c: Combatant, def: Pick<ManeuverDef, 'id'>, cat: Catalogue): string[] | undefined {
  const ids = tetesDe({ traits: traitsPortes(c, cat) }, cat)?.regle.manoeuvres;
  return ids?.includes(def.id) ? ids : undefined;
}

/** Les Attaques gratuites que `c` a jouées ce tour par les manœuvres `ids`. */
const gratuitesJouees = (c: Combatant, ids: readonly string[]): number => ids.reduce((n, id) => n + (c.freeAttacksThisTurn?.[id] ?? 0), 0);

/** PRIX de l'attaque `def` pour `c`, en Avantage et en Mouvement — SOURCE UNIQUE lue par `availableAttacks` (option du
 *  héros, débitée au commit) et par l'IA (`aiCreatureFreeAttacks`) ; une manœuvre offerte (`offreDeManoeuvre`) n'en coûte
 *  aucun. LDB 85 l.387 ; LDB 85 l.314 ; CRB 115 l.374 ; ZI 47 l.183 */
export function freeAttackCost(battle: BattleState, c: Combatant, def: ManeuverDef, cat: Catalogue = catalogueDuProcessus()): { advantage: number; movement: boolean } {
  if (maneuverPaidByMovement(traitsPortes(c, cat), def.id, cat) && battle.movementUsed === 0) return { advantage: 0, movement: true };
  const freres = manoeuvresDesTetes(c, def, cat);
  return { advantage: offreDeManoeuvre(c, def) || (freres && gratuitesJouees(c, freres) > 0) ? 0 : def.coutEnAvantage, movement: !!def.movement };
}

/** L'effet de `c` qui lui offre la manœuvre `def` sans dépenser d'Avantage (`ActiveEffect.manoeuvreOfferte`). ZI 47 l.183 */
export const offreDeManoeuvre = (c: Combatant, def: Pick<ManeuverDef, 'id'>): ActiveEffect | undefined =>
  effetsAgissants(c).find((e) => e.manoeuvreOfferte?.manoeuvre === def.id);

/** L'Avantage que débite `def` jouée par `c` dans `battle` : tout l'Avantage dépensable en mode `tout`, son prix sinon ;
 *  `null` sous son prix (`coutEnAvantage`, le minimum du mode `tout`). Lecteur UNIQUE du débit d'une manœuvre sans
 *  Test d'attaquant. AA 84 l.29-37 ; LDB 85 l.170, l.282 */
export function avantageDebite(battle: BattleState, c: Combatant, def: ManeuverDef): number | null {
  const dispo = spendableAdvantage(battle, c);
  return dispo < def.coutEnAvantage ? null : prixSurLElan(def, dispo);
}

/** La source que suspend le délai de la manœuvre `def` (`ManeuverDef.delaiHeures`). */
const sourceDeLaManoeuvre = (def: Pick<ManeuverDef, 'id'>) => ({ category: 'maneuvers', id: def.id }) as const;

/** Les manœuvres que la station `station` donne à qui la tient, par le Trait qu'elle lui pose. SWC 05 l.99-111 ; EW 16 l.17-31 */
const manoeuvresDeLaStation = (station: EntreeDuDataset<'stations'> | undefined, cat: Catalogue): string[] =>
  (station?.passive ?? []).flatMap((o) => (o.op === 'grantTrait' ? entreeDe('traits', o.trait.id, cat)?.grantsManeuvers?.map((m) => m.id) ?? [] : []));

/** Le véhicule de `c`, et la station qu'il y tient quand elle ne se sert qu'une fois par Round (`unParRound`) et lui donne la
 *  manœuvre `def`. EW 16 l.17-31 */
function stationAUnGeste(battle: BattleState, c: Combatant, def: Pick<ManeuverDef, 'id'>, cat: Catalogue): { coque: Combatant; station: EntreeDuDataset<'stations'> } | undefined {
  const [coque, station] = [vehiculeDeBord(battle.combatants, c, cat), stationTenue(battle.combatants, c, cat)];
  const donnee = manoeuvresDeLaStation(station, cat).includes(def.id);
  return coque && station && donnee && ficheDeLaCoque(coque, cat)?.stations?.some((s) => s.unParRound && s.station.id === station.id) ? { coque, station } : undefined;
}

/** Pourquoi la réserve de `coque` ne paie pas `cout` : elle y passerait sous 0. Lu par l'offre, le geste, le tir et l'IA.
 *  EW 16 l.17-31 ; EW 19 l.7 */
function refusDuPrix(coque: Combatant | undefined, { en, points }: NonNullable<ShipPoste['cout']>, cat: Catalogue): RaisonDuRefus & { motif: 'reserveDuVehicule' } | null {
  const jauge = jaugeDuCatalogue(en.id, cat);
  const reserve = coque && tientLaJauge(coque, jauge, cat) ? etatDeLaJauge(coque.jauges, jauge).score : 0;
  return reserve < points ? { motif: 'reserveDuVehicule', jauge: dataLabel(jauge.label), cout: points, reserve } : null;
}

/** L'État de `coque` qui ferme sa conduite, par son nom : elle va sans son conducteur (`gating`) ou ne va plus (`moveScale` nulle).
 *  EDOC 044 l.103 ; EW 17 l.20 */
const etatQuiFerme = (coque: Combatant | undefined, cat: Catalogue): NomDeDonnee | undefined =>
  coque?.conditions.flatMap(({ id }) => { const e = entreeDe('etats', id, cat); return e?.gating?.action === 'none' || e?.passive?.some((o) => o.op === 'moveScale' && o.num === 0) ? [dataLabel(e.label)] : []; })[0];

/** Pourquoi `coque` ne sert plus : l'État que lui a posé sa dernière Blessure (`etatAZeroTenu`). EW 19 l.122 */
function refusDeLEpave(coque: Combatant | undefined, cat: Catalogue): RaisonDuRefus & { motif: 'vehiculeEpave' } | null {
  const etat = coque && entreeDe('etats', etatAZeroTenu(coque, cat), cat);
  return etat ? { motif: 'vehiculeEpave', etat: dataLabel(etat.label) } : null;
}

/** Pourquoi la pièce d'uid `uid` ne tire pas : son porteur est une épave (`refusDeLEpave`), elle est hors service ou détruite, un coup y est coincé (`minuterie`), elle a tiré ce Round (`unParRound`), ou la réserve de son porteur est sous son
 *  prix (`refusDuPrix`) ; `null` hors d'une pièce. EW 16 l.29 ; EW 17 l.32 ; EW 19 l.5-7, l.122 */
export function refusDeLaPiece(combatants: Combatant[], uid: string | undefined, cat: Catalogue): RaisonDuRefus & { motif: 'pieceDejaTiree' | 'pieceHorsService' | 'pieceCoincee' | 'vehiculeEpave' | 'reserveDuVehicule' } | null {
  const { porteur, poste } = (uid !== undefined && posteDeLaBataille(uid, combatants)) || {};
  if (!poste) return null;
  const epave = refusDeLEpave(porteur, cat);
  if (epave) return epave;
  if (poste.horsService || poste.item.destroyed) return { motif: 'pieceHorsService', arme: dataLabel(poste.item.label) };
  if (poste.minuterie) return { motif: 'pieceCoincee', arme: dataLabel(poste.item.label), rounds: poste.minuterie.rounds }; // DPG 30 l.165-167
  if (poste.unParRound && porteur!.servisCeRound?.includes(poste.item.uid)) return { motif: 'pieceDejaTiree', arme: dataLabel(poste.item.label) };
  return poste.cout ? refusDuPrix(porteur, poste.cout, cat) : null;
}

/** Suspend chez `c` la manœuvre `def` qu'il joue, le temps de son délai (`delaiHeures`), et compte servie pour ce Round la station
 *  qui la lui donne (`stationAUnGeste`). CRB 115 l.374 ; EW 16 l.17-31 */
export function poserLeDelai(get: Get, c: Combatant, def: ManeuverDef): void {
  const { battle, catalogue } = get();
  const servie = battle && stationAUnGeste(battle, c, def, catalogue);
  if (servie) servie.coque.servisCeRound = [...(servie.coque.servisCeRound ?? []), servie.station.id];
  if (def.delaiHeures) suspendSource(c, sourceDeLaManoeuvre(def), { scale: 'clock', until: get().gameTime + def.delaiHeures * 60 }, def.label);
}

/** L'op `o` conduit-elle un véhicule ? SWC 05 l.103-111 ; EW 18 l.31-35 */
const seConduitPar = (o: GameOp): boolean => o.op === 'avancerLaCoque' || o.op === 'conduire';

/** Toutes les branches d'un nœud, d'où naissent tous les chemins d'un Flow (`issuesDuFlow`). */
const toutesLesBranches = (n: NoeudABranches): BrancheOuverte[] =>
  (n.kind === 'pourChaque' || n.kind === 'repeter' ? [undefined] : n.kind === 'repartition' ? repartitionHorsDuLancer() : n.kind === 'quantite' ? [n.puis] : n.kind === 'si' ? [n.alors, n.sinon] : n.kind === 'test' ? [n.reussite, n.echec] : n.options.map((o) => o.flow)).map((flow) => ({ flow, poids: 1 }));

/** Les ops de chaque issue d'une manœuvre aux effets `effets` (`maneuverEffects`). */
const issuesDesEffets = (effets: ReturnType<typeof maneuverEffects>): GameOp[][] =>
  issuesDuFlow({ kind: 'sequence', etapes: effets.map((e) => e.flow) }, toutesLesBranches).map((i) => i.feuilles.flatMap((f) => f.effet.ops));

/** La station d'où se conduit la fiche `vehicleId` : la première dont une manœuvre conduit (`seConduitPar`). SWC 05 l.99-111 ; EW 18 l.31-35 */
export const stationDeConduite = (vehicleId: string, cat: Catalogue): string | undefined =>
  entreeDe('vehicles', vehicleId, cat)?.stations?.find(({ station }) => manoeuvresDeLaStation(entreeDe('stations', station.id, cat), cat).some((id) => {
    const def = entreeDe('maneuvers', id, cat);
    return !!def && issuesDesEffets(maneuverEffects(def)).some((ops) => ops.some(seConduitPar));
  }))?.station.id;

/** L'engin que `c` mène par la manœuvre `def`, et sa marche (`marcheDe`) ; `undefined` quand elle ne trace aucune route. EW 18 l.31-35 */
export function enginMene(battle: BattleState, c: Combatant, def: ManeuverDef, cat: Catalogue): { coque: Combatant; marche: NonNullable<ReturnType<typeof marcheDe>> } | undefined {
  const coque = vehiculeDeBord(battle.combatants, c, cat), marche = marcheDe(coque, cat);
  return coque && marche && issuesDesEffets(maneuverEffects(def)).some((ops) => ops.some((o) => o.op === 'avancerLaCoque')) ? { coque, marche } : undefined;
}

/** Pourquoi la manœuvre `def` est fermée à `c` : sa Condition d'ouverture (`ouverte`), jugée sur la vue de `c`
 *  (`conditionLockCtx`), son Engagement et celui où son Tour l'a trouvé (`engageAuDebutDuTour`), est fausse ; son délai court
 *  (`poserLeDelai`) ; la station qui la donne a servi ce Round (`stationAUnGeste`) ; la réserve du véhicule est sous son prix (`refusDuPrix`) ; elle conduit un véhicule hors d'usage (`vehiculeHorsDUsage`) ou dont un État ferme la conduite (`etatQuiFerme`) ; elle conduit une épave ou touche à sa réserve (`refusDeLEpave`) ; elle suit la route d'un véhicule sans attelage en ligne, à l'arrêt ou déjà avancé (`routeVers`), ou frappe du choc d'un véhicule qui n'en a pas (`vehicles.json › choc`) ; un effet interdit l'attaque qu'elle porte (`refusDAttaquer`), sans jet ni contact seulement quand il
 *  interdit toute attaque ; elle mène un engin (`enginMene`) déjà avancé, dont la réserve ne paie pas chaque point de `trace`, ou qu'elle ne peut pas suivre (`routeDuTrace`) ; ou elle prend le Mouvement, qui n'est pas intact. Prédicat UNIQUE du gate `manoeuvre-ouverte`, du
 *  verbe, d'`availableAttacks` et de la file des gratuites. #7491 ; CRB 042 l.61 ; CRB 115 l.374 ; VDM 51 l.310 ; SWC 05 l.141 ; EW 18 l.31-35 */
export function refusDeLaManoeuvre(scene: Scene | null, battle: BattleState, c: Combatant, def: ManeuverDef, cat: Catalogue = catalogueDuProcessus(), trace = ''): RaisonDuRefus | null {
  if (def.ouverte && !evalCondition(def.ouverte, { ...conditionLockCtx(c, cat), faitsDuLieu: () => ({ engaged: adversairesEngages({ active: c, battle }, cat).length > 0 }), engageAuDebutDuTour: battle.engageAuDebutDuTour === c.id }, cat))
    return { motif: 'manoeuvreFermee', manoeuvre: dataLabel(def.label), condition: def.ouverte };
  const delai = suspensionDe(c, sourceDeLaManoeuvre(def))?.duration;
  if (delai?.scale === 'clock') return { motif: 'manoeuvreEnDelai', manoeuvre: dataLabel(def.label), minute: delai.until };
  const coque = vehiculeDeBord(battle.combatants, c, cat);
  const joue = (quoi: (o: GameOp) => boolean): boolean => issuesDesEffets(maneuverEffects(def)).some((ops) => ops.some(quoi));
  const epave = refusDeLEpave(coque, cat);
  if (epave && (def.cout || joue((o) => o.op === 'jauge' || seConduitPar(o)))) return epave;
  if (vehiculeHorsDUsage(coque, cat) && joue(seConduitPar)) return { motif: 'vehiculeHorsDUsage' };
  const ferme = etatQuiFerme(coque, cat);
  if (ferme && joue(seConduitPar)) return { motif: 'vehiculeArrete', etat: ferme };
  const servie = stationAUnGeste(battle, c, def, cat);
  if (servie?.coque.servisCeRound?.includes(servie.station.id)) return { motif: 'stationDejaServie', station: dataLabel(servie.station.label) };
  const cher = def.cout && refusDuPrix(coque, def.cout, cat);
  if (cher) return cher;
  const engin = enginMene(battle, c, def, cat);
  if (engin?.coque.conduite?.avanceAuRound === battle.round) return { motif: 'vehiculeDejaAvance' };
  const route = engin && routeDuTrace(scene, battle, engin.coque, trace, cat);
  if (route === null || (trace && !engin)) return { motif: 'sansCandidatDuContexte' };
  const pas = engin && refusDuPrix(engin.coque, { en: engin.marche.reserve, points: Math.max(1, route!.points) }, cat);
  if (pas) return pas;
  if (def.ciblage === 'surLaRoute') {
    if (!coque || !attelageComplet(battle, coque, cat)) return { motif: 'attelageIncomplet' };
    if (!entreeDe('vehicles', coque.creatureId, cat)?.choc && issuesDesEffets(maneuverEffects(def)).some((ops) => ops.some((o) => o.op === 'grantFreeAttack' && o.weapon === 'choc'))) return { motif: 'vehiculeSansChoc' };
    if (!seDeplace(coque)) return { motif: 'vehiculeALArret' };
    if (coque.conduite?.avanceAuRound === battle.round) return { motif: 'vehiculeDejaAvance' };
  }
  const interdite = def.ciblage === 'soi' ? null : refusDAttaquer(c, def.ciblage === 'melee' ? 'melee' : def.stat ? 'distance' : 'all', cat);
  if (interdite) return interdite;
  if (def.ciblage === 'surLeTrajet' && !battle.trajetDuTour?.length) return { motif: 'sansCandidatDuContexte' };
  return def.movement ? refusSansMouvementIntact(scene, battle, c, cat) : null;
}


/** `c` peut-il jouer la manœuvre sur soi `def` dans `battle` ? Son Avantage en paie le prix (`avantageDebite`), une
 *  gratuite sans prix lui reste ce tour (`gratuitesRestantes`), et une de ses issues au moins (`issuesDuFlow`) n'a que des ops
 *  avec objet, ou l'une vise des adversaires (`pourChaque`) : aucune sans objet pour qui la reçoit, lui ou son véhicule (`opSansObjet`), la Cible de chaque pose psychologique ayant un membre en action, une au moins des ops de conduite d'un véhicule attelé
 *  (`attelageComplet`) y changeant quelque chose, ou menant un engin que meut sa réserve (`enginMene`), ou qu'il ne se conduit plus, que `refusDeLaManoeuvre` dit. Prédicat UNIQUE de l'offre, du verbe et, par l'offre, de l'IA. LDB 21 l.39 ; LDB 85 l.282 */
export function manoeuvreSurSoiJouable(battle: BattleState, c: Combatant, def: ManeuverDef, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (avantageDebite(battle, c, def) == null) return false;
  if (def.activation === 'free' && def.coutEnAvantage === 0 && gratuitesRestantes(c, { def }, cat) === 0) return false; // LDB 85 l.237
  const coque = vehiculeDeBord(battle.combatants, c, cat);
  const effets = maneuverEffects(def);
  // Un effet sur le véhicule atteint d'abord le véhicule : ses `pourChaque` n'offrent rien sans lui. EW 20 l.64-66, l.74-76
  const versLesAdversaires: Flow = { kind: 'sequence', etapes: effets.filter((e) => e.on !== 'sonVehicule').map((e) => e.flow) };
  if (!walkFlow(versLesAdversaires, (n) => (n.kind === 'pourChaque' ? 'stop' : undefined))) return true;
  const auVehicule = new Set<GameOp>();
  for (const e of effets) if (e.on === 'sonVehicule') walkFlow(e.flow, (n) => { if (n.kind === 'effet' && n.effet.on !== 'caster') n.effet.ops.forEach((o) => auVehicule.add(o)); });
  const aObjet = (o: GameOp): boolean => (auVehicule.has(o) ? !!coque && !opSansObjet(coque, o, { catalogue: cat }) : !opSansObjet(c, o, { catalogue: cat }))
    && (o.op !== 'beginPsych' || o.target === undefined || battle.combatants.some((f) => !isOutOfAction(f, cat) && vise(cibleDeRef(o.target!), sourceCombattant(f), 'appartenance', c, cat)));
  const attele = !!coque && attelageComplet(battle, coque, cat);
  const lancee = seDeplace(coque), fermee = vehiculeHorsDUsage(coque, cat) || !!etatQuiFerme(coque, cat);
  const seConduit = (ops: readonly GameOp[]): boolean => {
    const conduites = ops.filter(seConduitPar);
    return !conduites.length || fermee || !!enginMene(battle, c, def, cat) || (attele && conduites.some((o) => (o.op === 'conduire' && (o.virage || o.allure || o.ecart || (lancee && o.arret)))
      || (o.op === 'avancerLaCoque' && lancee && coque!.conduite!.avanceAuRound !== battle.round)));
  };
  const jouees = issuesDesEffets(effets).filter((ops) => ops.length);
  return !jouees.length || jouees.some((ops) => ops.every(aObjet) && seConduit(ops));
}

/** PLAFOND par tour d'une attaque gratuite de créature, DÉRIVÉ de la donnée : `count` pour une attaque
 *  `perTentacle`, sinon 1 (Piétinement, toute attaque sans donnée de compte). SOURCE UNIQUE lue par
 *  `availableAttacks` (héros) et `aiCreatureFreeAttacks` (IA). LDB 85 l.237 ; LDB 85 l.47 ; LDB 85 l.387 ; LDB 85 l.405 */
export const plafondParTour = (a: Pick<CreatureAttack, 'perTentacle' | 'count'>): number => (a.perTentacle ? (a.count ?? 1) : 1);

/** Gratuites de la manœuvre d'`a` qu'il RESTE à `c` ce tour : `plafondParTour(a)` moins le compteur partagé
 *  `freeAttacksThisTurn`, à l'id de la manœuvre ; celles des têtes se partagent leur nombre. TOS 15 l.251 ; CRB 115 l.154 */
export const gratuitesRestantes = (c: Combatant, a: Pick<CreatureAttack, 'def' | 'perTentacle' | 'count'>, cat: Catalogue = catalogueDuProcessus()): number => {
  const freres = manoeuvresDesTetes(c, a.def, cat);
  return freres
    ? Math.max(0, tetesDe({ traits: traitsPortes(c, cat) }, cat)!.tetes - gratuitesJouees(c, freres))
    : Math.max(0, plafondParTour(a) - gratuitesJouees(c, [a.def.id]));
};

/** L'attaque de Tentacule par laquelle `c` tient `foe` en Empoignade, quand il lui en reste une gratuite et son prix :
 *  elle résout l'Empoignade au lieu de l'Action. LDB 85 l.405 */
export function gratuiteDeLaPrise(scene: Scene | null, battle: BattleState, c: Combatant, foe: Combatant, cat: Catalogue = catalogueDuProcessus()): CreatureAttack | undefined {
  if (membreDeLaPrise(c, foe) !== 'tentacules') return undefined;
  const a = attaquesNaturelles(traitsPortes(c, cat), cat).find((x) => x.kind === 'tentacules');
  if (!a || refusDeLaManoeuvre(scene, battle, c, a.def, cat) || gratuitesRestantes(c, a, cat) === 0) return undefined;
  const prix = freeAttackCost(battle, c, a.def, cat).advantage;
  return attaquePayable(battle, c, prix, cat) ? a : undefined;
}

/** Pourquoi `c` ne peut pas payer le Test opposé de l'Empoignade avec `foe` : la prise déjà résolue ce tour
 *  (`cleDeLaPriseResolue`), la mêlée interdite (`refusDAttaquer`), l'Action (`refusActionIndisponible`, `refusPriereImposee`), ou la gratuite `membre` du
 *  Tentacule qui le tient (`gratuiteDeLaPrise`). LDB 14 l.159 ; LDB 40 l.71 ; LDB 85 l.405 */
export function refusDuPrixDeLEmpoignade(scene: Scene | null, battle: BattleState, c: Combatant, foe: Combatant, membre: string | undefined, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (c.freeAttacksThisTurn?.[cleDeLaPriseResolue(foe)]) return { motif: 'grappleResolved' };
  const interdite = refusDAttaquer(c, 'melee', cat);
  if (interdite) return interdite;
  if (!membre) return refusActionIndisponible(battle, c, cat) ?? refusPriereImposee(c);
  return gratuiteDeLaPrise(scene, battle, c, foe, cat)?.kind === membre ? refusHorsDEtatDAgir(c, cat) : { motif: 'sansCandidatDuContexte' };
}

/** Pourquoi `c` ne peut pas ouvrir l'Empoignade avec `foe` par l'offre `membre` : `foe` n'est pas son partenaire
 *  (`grappleActionEligible`), ou ni briser (`voieDEmpoignade`) ni le prix du Test (`refusDuPrixDeLEmpoignade`) ne lui
 *  sont ouverts. Verdict de l'offre, du survol et du clic. LDB 14 l.159 ; CRB 036 l.225 */
export function refusDEmpoignade(scene: Scene | null, battle: BattleState, c: Combatant, foe: Combatant, membre: string | undefined, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (!grappleActionEligible(c, foe, cat)) return { motif: 'sansCandidatDuContexte' };
  return voieDEmpoignade(c, foe, !!refusActionDepensee(battle), false, cat) ? null : refusDuPrixDeLEmpoignade(scene, battle, c, foe, membre, cat);
}

/** Paie la gratuite `a` qui résout l'Empoignade (`gratuiteDeLaPrise`) : son prix (`freeAttackCost`), son
 *  délai (`poserLeDelai`), son compteur du tour. CRB 037 l.21 */
export function payerLaGratuiteDeLaPrise(get: Get, set: SetFn, c: Combatant, a: CreatureAttack): void {
  const prix = freeAttackCost(get().battle!, c, a.def, get().catalogue);
  acheterUneAttaque(get, c, prix.advantage);
  if (prix.movement) set({ battle: { ...get().battle!, ...prendreToutLeMouvement(get().battle!, c, echelleDe(get().scene), get().catalogue) } });
  poserLeDelai(get, c, a.def);
  c.freeAttacksThisTurn = { ...c.freeAttacksThisTurn, [a.def.id]: (c.freeAttacksThisTurn?.[a.def.id] ?? 0) + 1 };
}

/** `target` est-elle une cible VALIDE de l'attaque gratuite `maneuverId` de `c` ? SOURCE UNIQUE du survol, du
 *  clic et de l'IA. LDB 85 l.387 ; LDB 09 l.219 */
export function freeAttackTargetOk(scene: Scene | null, battle: BattleState, c: Combatant, maneuverId: string, target: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  const def = attaqueNaturelle(traitsPortes(c, cat), maneuverId, cat)?.def;
  if (detourneDe(c, target, battle.combatants, cat, def?.id)) return false;
  const ecart = def?.ecartDeTailleMin;
  return ecart == null || !!cibleDEcartDeTaille(scene, battle, c, ecart, target.id, cat);
}

/** Icône par type de manœuvre (id du registre `src/data/schemas/icons/` — la hotbar rend `<Icon id>`).
 *  Typé par l'union GÉNÉRÉE `IconId` (`src/data/schemas/icones.generated.ts`, hors de `ui`). */
export const MANEUVER_ICON: Record<AttackKind, IconId> = {
  arme: 'action/attaquer', morsure: 'creature/morsure', caudale: 'creature/caudale', cornes: 'creature/cornes',
  souffle: 'creature/souffle', vomi: 'creature/vomi', tentacules: 'creature/tentacules',
  etreinte: 'creature/etreinte', regard: 'creature/regard', langue: 'creature/langue', hurlement: 'creature/hurlement',
  pietinement: 'journal/charge', empoignade: 'melee/empoignade', technique: 'drapeau/frenesie',
};

/** Manœuvres de mêlée résolues comme un COUP D'ARME (via `AttaqueDue.freeManeuverId` →
 *  `applyAttackResult` : localisation/critique/FX/défense). Les autres (zone) passent par l'étape `manoeuvre`
 *  (`resolveManeuver`). Classifieur partagé : `availableAttacks` (targeting melee/zone) + le survol. */
export const MELEE_MANEUVER_KINDS: AttackKind[] = ['morsure', 'caudale', 'tentacules', 'pietinement', 'cornes'];

/** L'offre d'Empoignade que paie la gratuite du Tentacule qui tient l'adversaire (`gratuiteDeLaPrise`). LDB 85 l.405 */
export const OFFRE_D_EMPOIGNADE_PAR_TENTACULE = 'grapple-tentacules';

/** ATTAQUE activable par le héros actif — descripteur UNIFIÉ (arme tenue + attaques gratuites/zone),
 *  SOURCE UNIQUE de la liste d'attaques (hotbar) ET de la résolution (`cliquerLeCombattant`). `targeting`
 *  pilote la résolution : 'melee' → approche-puis-frappe (`attackPlan`, puis l'étape d'attaque) ; 'zone' →
 *  l'étape `manoeuvre` puis `resolveManeuver`. `cost.action` = coûte l'Action (Arme), sinon gratuite ;
 *  `cost.movement` = paie l'Action de Mouvement (`freeAttackCost`). `reach`/`forceMelee` = Allonge de
 *  l'attaque (gratuites de mêlée = 1 ; Arme absente → attackPlan lit l'arme tenue). `freeManeuverId`/`weaponUid`
 *  = charge utile de frappe (mêlée). */
export interface AttackOption {
  id: string;
  kind?: AttackKind;
  label: string;
  /** Id d'icône du registre `src/data/schemas/icons/` (la hotbar rend `<Icon id>`). */
  icon: IconId;
  targeting: 'melee' | 'zone' | 'aucontact' | 'grapple';
  reach?: number;
  forceMelee?: boolean;
  cost: { action: boolean; advantage: number; movement?: boolean };
  weaponUid?: string;
  /** La pièce que l'attaquant laisse la sienne pour tenir (`tenirLaPiece`). DPG 29 l.40 */
  pieceATenir?: string;
  freeManeuverId?: string;
  /** Pièce d'artillerie SERVIE à TIR INDIRECT (mortier/catapulte, `Weapon.indirect`) : le tir vise une CASE
   *  au sol (placeur de zone) au lieu d'un combattant. Absent/false = tir DIRECT (cible = combattant). */
  indirect?: boolean;
  def?: ManoeuvreComposee;
  modeDAvantage?: ManeuverDef['modeDAvantage'];
  /** Ce qui ferme l'attaque (`refusDeLaManoeuvre`) : elle se montre avec sa raison, et ne se joue pas. */
  refus?: RaisonDuRefus;
}

/** Les attaques d'Arme que le tour donne encore à `c`, chacune gratuite ou non : celle de l'Action du Tour si elle est
 *  disponible et utilisable (`refusDuTour.ts`), et chaque attaque d'Arme gratuite qui reste. LDB 13 l.14 ; LDB 21 l.33 */
export function frappesDArmeDuTour(battle: BattleState, c: Combatant, cat: Catalogue = catalogueDuProcessus()): { gratuite?: true }[] {
  return [...(refusActionIndisponible(battle, c, cat) ? [] : [{}]), ...gratuitesDArmeRestantes(c, cat).map(() => ({ gratuite: true as const }))];
}

/** L'attaque d'Arme de `c` est-elle jouable (`refusSansFrappeDArme`) ? Prédicat de l'offre `arme` et du budget de la
 *  frappe de l'IA. */
export function frappeDArmeJouable(battle: BattleState, c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return refusSansFrappeDArme(battle, c, cat) === null;
}

/** Adversaire de mêlée VALIDE pour l'action « Au Contact » d'un héros (LDB 62 l.174, Option « Longueur
 *  d'arme ») : ennemi vivant Engagé avec `mover` ET tel qu'une différence d'allonge soit PERTINENTE —
 *  l'un des deux porte une arme de mêlée plus longue que Courte (sinon « au contact » ne reclasse rien).
 *  Source UNIQUE de l'éligibilité (option de la hotbar + clic). Pure. */
export function auContactEligible(mover: Combatant, foe: Combatant): boolean {
  if (campOf(foe) === campOf(mover) || !isEngagedWith(mover, foe)) return false;
  const longer = (c: Combatant) => longerThanShort(c.weapons.find((x) => x.type === 'melee'));
  return longer(mover) || longer(foe);
}

/** Adversaire VALIDE pour l'action d'Empoignade d'un héros (LDB 14 l.159) : un combattant avec qui
 *  `mover` est déjà Empoigné, encore en action. Source UNIQUE de l'éligibilité (option de la hotbar +
 *  clic). Pure. */
export function grappleActionEligible(mover: Combatant, foe: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return areGrappling(mover, foe) && !isOutOfAction(foe, cat); // `areGrappling` d'abord : ne sonde l'état que des partenaires
}

/** Attaques que le héros ACTIF peut lancer MAINTENANT — UNE liste à coût (Arme d'abord, puis gratuites/
 *  zone abordables, mutation Tentacule). Subsume l'attaque d'arme implicite ET la garde de Frénésie.
 *  Source : `active.weapons` (Arme) + `attaquesNaturelles` (gratuites) + les prédicats existants. */
export function availableAttacks(scene: Scene | null, active: Combatant, battle: BattleState, cat: Catalogue = catalogueDuProcessus()): AttackOption[] {
  // KIND-AGNOSTIQUE (un ennemi conduit par le MJ a le MÊME jeu d'attaques qu'un héros — bac-à-sable). Seul un
  // NAVIRE (`camp: 'groupe'`, `'ennemis'`, MDG 59-70) est exclu : il n'a PAS d'attaque-arme PERSONNELLE (`active.weapons`
  // vide → l'option 'arme' planterait `attackPlan`) — ses « attaques » sont la Manœuvre + la Bordée via ses postes.
  // (Un combattant sans arme reste armé de ses poings/Bagarre : `attackPlan` gère l'arme vide, cf. player-maneuvers.)
  if (refusCoque(active)) return [];
  const out: AttackOption[] = [];
  // L'Action du Tour est disponible et utilisable (`refusDuTour.ts`).
  const actionDispo = !(refusActionDepensee(battle) ?? refusHorsDEtatDAgir(active, cat));
  // (0) ARME du Set actif — attaque-Action de base ET attaque d'Arme GRATUITE (`gratuitesDArmeRestantes`), tant que
  //     l'une des deux est dispo. `reach` absent → attackPlan lit l'arme tenue (Allonge,
  //     branche distance pour une arme à distance).
  if (frappeDArmeJouable(battle, active, cat))
    out.push({ id: 'arme', kind: 'arme', label: libelleDeValeur(attackKindSchema, 'arme'), icon: MANEUVER_ICON.arme, targeting: 'melee', cost: { action: !hasFreeWeaponAttack(active, cat), advantage: 0 } });
  // (1) Attaques naturelles (`attaquesNaturelles`) : gratuites de MÊLÉE ou SPÉCIALES de zone. 'arme'
  //     (ci-dessus) exclue ; celle de Charge seulement quand sa Charge l'ouvre (`chargeOuvre`). Mêmes prédicats d'abordabilité (Avantage RAW ou 1 si
  //     variable ; Action si trigger='action') ; une manœuvre d'écart de Taille exige sa cible au contact.
  for (const a of attaquesNaturelles(traitsPortes(active, cat), cat)) {
    if (a.kind === 'arme' || chargeOuvre(active, a.trigger) === false) continue;
    if (a.def.ecartDeTailleMin != null && !cibleDEcartDeTaille(scene, battle, active, a.def.ecartDeTailleMin, undefined, cat)) continue; // LDB 85 l.387
    const cout = freeAttackCost(battle, active, a.def, cat); // LDB 85 l.387 ; LDB 85 l.314
    const prix = cout.advantage;
    const minAdv = a.modeDAvantage === 'variable' ? 1 : prix;
    if (a.trigger === 'free' ? !attaquePayable(battle, active, minAdv, cat) : spendableAdvantage(battle, active) < minAdv) continue; // CRB 037 l.21
    if (a.trigger === 'action' && !actionDispo) continue;
    if (a.trigger !== 'action' && gratuitesRestantes(active, a, cat) === 0) continue; // LDB 85 l.237 ; LDB 85 l.405 ; LDB 85 l.83
    const melee = MELEE_MANEUVER_KINDS.includes(a.kind);
    // LDB 85 l.405 ; #1765
    const repliTentacule = a.kind === 'tentacules' && !a.bfInclus;
    const arme = armeDesTentacules(active, a);
    const refus = refusDeLaManoeuvre(scene, battle, active, a.def, cat);
    if (repliTentacule && (arme?.uid == null || !active.pos ||
        !battle.combatants.some((c) => peutPrendrePourCible(active, c, cat) && c.pos))) continue;
    out.push({
      id: repliTentacule && a.cle === a.def.id ? 'tentacule' : a.cle,
      kind: a.kind, label: repliTentacule && arme ? arme.label : a.def.label, icon: MANEUVER_ICON[a.kind],
      targeting: melee ? 'melee' : 'zone', def: a.def,
      ...(melee ? { reach: 1, forceMelee: true, freeManeuverId: a.def.id } : { modeDAvantage: a.modeDAvantage }),
      ...(refus ? { refus } : {}),
      ...(arme?.uid != null ? { weaponUid: arme.uid } : {}),
      cost: { action: a.trigger === 'action', advantage: prix, ...(cout.movement ? { movement: true } : {}) },
    });
  }
  // (2) Poste d'artillerie SERVI (`mannedPoste`, MDG 54-70) : « servir la pièce » = attaque DÉDIÉE portant
  //     l'arme du poste (`weaponUid` → canon ÉPINGLÉ, même si le servant porte une arme perso de mêlée pour
  //     l'abordage). Arc + portée INTRINSÈQUES (firedAttackBlock garde déjà l'arc de `w.mountSide`). Coûte
  //     l'Action ; `targeting:'melee'` = chemin approche-puis-frappe commun (une arme à distance y tire en
  //     place, comme l'option 'arme'). KIND-AGNOSTIQUE côté donnée (l'IA ennemie a son propre chemin). RÉSERVÉ
  //     au CHEF (`crewIds[0]`) : les membres SUPPORT (Arme d'équipe) occupent la pièce mais ne tirent pas.
  //     Premier servant de plusieurs pièces : une option par pièce, la tenue sous l'id `poste`. DPG 29 l.40
  const pieces = actionDispo ? piecesDuChef(scene, active, battle.combatants) : [];
  for (const [i, { poste }] of pieces.entries()) {
    const tenue = poste.item.uid === active.mannedPoste?.item.uid;
    const w = tenue ? active.weapons.find((x) => x.uid === poste.item.uid) : mannedPosteWeapon(active, poste, cat);
    const rang = pieces.length > 1 ? ` (${i + 1})` : '';
      const piece = w && attaqueDeCle(traitsPortes(active, cat), 'poste', cat, tenue ? active : { weapons: [w], mannedPoste: poste }); // EW 19 l.66
      const { cout } = poste;
      const refus = w && refusDeLaPiece(battle.combatants, w.uid, cat);
    // Pièce INDIRECTE (mortier/catapulte, `w.indirect`) : vise une CASE (placeur de zone), pas un combattant
    // (AA 78 l.35/37). DIRECTE (canon/baliste) : ciblage de combattant classique. Flag DONNÉE, zéro liste en dur.
      if (w) out.push({ id: tenue ? 'poste' : `poste:${poste.item.uid}`, label: `Servir ${w.label}${rang}${cout ? ` (${cout.points} ${jaugeDuCatalogue(cout.en.id, cat).label})` : ''}`, icon: 'action/servir-l-engin', ...(piece ? { targeting: 'zone', kind: piece.kind, def: piece.def, modeDAvantage: piece.modeDAvantage } : { targeting: 'melee' }), weaponUid: w.uid, ...(tenue ? {} : { pieceATenir: poste.item.uid }), ...(refus ? { refus } : {}), cost: { action: true, advantage: piece?.avantage ?? 0 }, ...(w.indirect && !piece ? { indirect: true } : {}) });
  }
  // (3) « Au Contact » (LDB 62 l.174, Option « Longueur d'arme », règle optionnelle `combat-longueur-arme`) :
  //     Test opposé de Corps à corps pour entrer dans la longueur d'arme. Dispo si la règle est ON, l'Action
  //     dispo, l'attaque permise, et un adversaire Engagé présente une différence d'allonge pertinente. Choix EXPLICITE de
  //     l'« Attaque ▾ », pas une frappe.
  if (regleActive('combat-longueur-arme', cat) && actionDispo && !refusDAttaquer(active, 'all', cat) && battle.combatants.some((c) => auContactEligible(active, c)))
    out.push({ id: 'aucontact', label: 'Au contact', icon: 'action/attaquer', targeting: 'aucontact', cost: { action: true, advantage: 0 } });
  // (4) Empoignade EN COURS : Test opposé de Force pour l'Action, ou « Briser » (Avantage supérieur, sans Action). LDB 14 l.159
  if (battle.combatants.some((c) => !refusDEmpoignade(scene, battle, active, c, undefined, cat)))
    out.push({ id: 'grapple', label: 'Empoignade', icon: 'creature/etreinte', targeting: 'grapple', cost: { action: true, advantage: 0 } });
  // La même, résolue par la gratuite du Tentacule qui tient l'adversaire, au lieu de l'Action. LDB 85 l.405
  const parTentacule = battle.combatants.map((c) => gratuiteDeLaPrise(scene, battle, active, c, cat)).find((a, i) => !!a && !refusDEmpoignade(scene, battle, active, battle.combatants[i]!, a.kind, cat));
  if (parTentacule)
    out.push({ id: OFFRE_D_EMPOIGNADE_PAR_TENTACULE, label: `Empoignade (${parTentacule.label})`, icon: 'creature/etreinte', targeting: 'grapple', kind: parTentacule.kind, cost: { action: false, advantage: freeAttackCost(battle, active, parTentacule.def, cat).advantage } });
  return out.filter((m, i) => out.findIndex((n) => n.id === m.id) === i);
}


/** L'attaque se lance-t-elle sans cible ni placement ? Sa manœuvre vise tous ceux d'alentour, de son trajet ou tous les ennemis
 *  (`ManeuverDef.ciblage`, le Hurlement, LDB 85 l.170) ; toute autre se désigne (une cible, un point). */
export function attaqueImmediate(a: AttackOption): boolean {
  return a.def?.ciblage === 'toutAutour' || a.def?.ciblage === 'adversairesAutour' || a.def?.ciblage === 'surLeTrajet';
}

/** Résout l'`AttackOption` à exécuter/prévisualiser : l'attaque ARMÉE (`selectedAttack`, défaut 'arme',
 *  repli sur 'arme' si périmée). `undefined` = mode
 *  non-attaque (cast/heal/focus/…) ou aucune attaque abordable. SOURCE UNIQUE partagée par le clic (store)
 *  et le survol (targeting). */
export function selectedAttackOption(scene: Scene | null, active: Combatant, battle: BattleState, cat: Catalogue = catalogueDuProcessus()): AttackOption | undefined {
  if (battle.action !== null) return undefined; // l'attaque ne vit qu'en mode neutre (cast/heal/… = leurs propres modes)
  const opts = availableAttacks(scene, active, battle, cat);
  const want = battle.selectedAttack ?? 'arme';
  return opts.find((o) => o.id === want) ?? opts.find((o) => o.id === 'arme'); // armée, repli sur l'Arme si périmée
}

// ---------------------------------------------------------------------------
// TEST de l'attaquant d'une manœuvre, et des Tests de combat sans Atout d'arme
// ---------------------------------------------------------------------------

/** `c` tel que le lit son Test quand son geste engage `elanEngage` de son Avantage. LDB 85 l.290 */
function sansLElanEngage(c: Combatant, elanEngage: number): Combatant {
  const lu = { ...c };
  if (elanEngage) poserLElan(lu, Math.max(0, elanDe(c) - elanEngage));
  return lu;
}

/** Le Test de combat « brut » de `c` à `weapon` : ce qu'il teste, et sa ligne avec l'Avantage et les États
 *  (`baseTestModLines`). `elanEngage` : l'Avantage que le geste dépense, qui n'y compte plus. SEUL constructeur des Tests de
 *  Battement, de Désarmer et d'attaquant d'une manœuvre. LDB 14 l.213 ; LDB 16 l.90 ; CRB 115 l.58 */
export function testDeCombatBrut(c: Combatant, kind: 'melee' | 'distance', weapon: Weapon | undefined, cat: Catalogue, elanEngage = 0) {
  const lu = sansLElanEngage(c, elanEngage);
  return {
    teste: attackTestOf(c, weapon, kind, { cat }),
    ligne: {
      combat: { kind, ...(weapon ? { weapon } : {}) },
      surLaCible: baseTestModLines(lu, kind === 'melee' ? 'capacite-de-combat' : 'capacite-de-tir', { skill: { id: weaponSkillId(kind) } }, cat),
    },
  };
}

/** Le Test de l'attaquant `attacker` à la manœuvre `a`, `avantage` dépensé : la Compétence de son `stat`, sinon CC ou CT, sur le
 *  Groupe de la manœuvre quand elle en nomme un (`subType`). LDB 85 l.170, l.290, l.318, l.320 ; CRB 115 l.58 ; EW 19 l.66 */
export function testDeLAttaquant(attacker: Combatant, a: CreatureAttack, avantage: number, cat: Catalogue) {
  const { stat } = a;
  if (typeof stat === 'object') {
    const teste: TestDesigne = { skill: structuredClone(stat) };
    return { teste, ligne: { test: teste, combat: { kind: 'test' as const }, surLaCible: lignesDuRound(sansLElanEngage(attacker, avantage), effectiveSkillCharKey(attacker, teste, undefined, cat), stat, cat) } };
  }
  return testDeCombatBrut(attacker, stat === 'capacite-de-combat' ? 'melee' : 'distance', a.def.subType ? freeAttackWeapon(a, cat) : undefined, cat, avantage);
}

/** L'étape du Test d'attaquant de la manœuvre `attaque` (clé d'`attaqueDeCle`) de `attacker` sur `cible`, `avantage`
 *  dépensé ; `cible` absente d'une manœuvre immédiate. Reconstruite sous le même `id` quand l'Avantage dépensé se règle.
 *  LDB 85 l.290, l.318, l.445 ; CRB 115 l.374 */
export function etapeDeManoeuvre(get: Get, attacker: Combatant, { attaque, cible, avantage, passe }: { attaque: string; cible?: string; avantage: number; passe: LaissezPasser }, id = idDansLaSequence(get, 'manoeuvre')): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const a = garanti(attaqueDeCle(traitsPortes(attacker, cat), attaque, cat, attacker), attacker.id, 'manœuvre armée');
  const source = { kind: 'manoeuvre', id: a.def.id } as const;
  const { teste, ligne } = testDeLAttaquant(attacker, a, avantage, cat);
  return monoStep({
    id, kind: 'manoeuvre', label: dataLabel(a.def.label), actor: attacker,
    ...('test' in ligne ? { ligne } : { teste, ligne }), difficulty: a.def.difficulty ?? DIFFICULTE_PAR_DEFAUT,
    stake: derivedStake(source, cat),
    meta: { source, attaque, ...(cible ? { cible } : {}), avantage, passe },
    annulable: {},
  }, cat);
}

// ---------------------------------------------------------------------------
// RÉSOLVEUR GÉNÉRIQUE — UNE fonction joue TOUTE manœuvre depuis sa `ManeuverDef`
// ---------------------------------------------------------------------------

/** Géométrie d'une manœuvre en MÈTRES depuis sa mesure STRUCTURÉE (`{bonusOf?, charOf?, plus?, parTaille?}`). `ref` =
 *  référent de la caractéristique et de la Taille : l'attaquant, ou la cible au centre (`rayonDeLaCible`). LDB 85 l.318.
 *  PUR/moteur (règle 3) ; Dégâts/États restent data (`GameOp`). Vide ou ≤ 0 → null. Zéro regex (donnée déjà structurée).
 *  CRB 115 l.328 */
function measureMeters(spec: ManeuverMeasure | null | undefined, ref: Combatant, cat: Catalogue): number | null {
  if (!spec) return null;
  const m = (spec.bonusOf ? bonusDe(ref, spec.bonusOf, undefined, cat) : 0) + (spec.charOf ? effectiveChar(ref, spec.charOf, cat) : 0)
    + (spec.parTaille?.[effectiveSize(ref.size)] ?? spec.plus ?? 0);
  return m > 0 ? m : null;
}

/** La route (`routeVers`) où la manœuvre `def`, au ciblage `surLaRoute`, mène à `c` le véhicule que conduit `attacker`. SWC 05 l.141 */
function routeDeLaManoeuvre(scene: Scene | null, battle: BattleState, possessions: Possession[], attacker: Combatant, def: ManeuverDef, c: Combatant, cat: Catalogue): ReturnType<typeof routeVers> {
  const coque = vehiculeDeBord(battle.combatants, attacker, cat);
  const vers = maneuverEffects(def).flatMap((e) => spellEffectOps(e.flow)).find((o) => o.op === 'avancerLaCoque' && o.vers);
  return coque && vers?.op === 'avancerLaCoque' && vers.vers ? routeVers(scene, battle, possessions, coque, c, vers.vers, cat) : null;
}

/** Ce qui écarte `c` de la manœuvre `def` de `attacker` : la cible dont il est détourné (`detourneDe`) ; une cible non vivante quand elle n'en vise que de vivantes
 *  (`cibleVivante`) ; en mêlée, hors de contact (`distanceDeContact`) ; à distance ou de la pièce servie (`arme`), hors de sa Portée (`range`, en mètres depuis l'attaquant), ou hors de sa Ligne de Vue
 *  dégagée, `voile` et ce qui sépare (`motifDeSeparation`) compris ; hors de la route de son véhicule (`routeVers`).
 *  LDB 09 l.219 ; LDB 85 l.138 ; LDB 85 l.170 ; LDB 85 l.213 ; CRB 115 l.198 ; CRB 115 l.328 ; EW 19 l.66 */
export function refusDeCibleDeManoeuvre(scene: Scene | null, battle: BattleState, voile: VoileDeVue, possessions: Possession[], attacker: Combatant, def: ManoeuvreComposee, c: Combatant, cat: Catalogue): 'interdite' | 'range' | 'los' | 'horsDeLaRoute' | null {
  if (detourneDe(attacker, c, battle.combatants, cat, def.id)) return 'interdite';
  if (motifDeSeparation(battle.combatants, attacker, c, cat, def.arme)) return 'los';
  if (def.cibleVivante && !vivante(c, cat)) return 'interdite';
  if (def.ciblage === 'surLaRoute') return routeDeLaManoeuvre(scene, battle, possessions, attacker, def, c, cat) ? null : 'horsDeLaRoute';
  if (def.ciblage === 'melee') return auContact(scene, attacker, c, cat) ? null : 'range';
  if ((def.ciblage !== 'distance' && def.arme === undefined) || !attacker.pos || !c.pos) return null;
  const portee = measureMeters(def.range, attacker, cat);
  if (portee != null && distanceDeContact(scene, attacker, c, cat) * sceneMetresPerTile(scene) > portee) return 'range';
  return scene && !cibleDegagee(scene, pointDeVueDe(attacker, attacker.pos), c, makeLosMemo(scene, voile, cat).clear, cat) ? 'los' : null;
}

/** Une réaction opposée au jet de l'attaquant. */
type ReactionDeManoeuvre = Exclude<NonNullable<ManeuverDef['defense']>, 'resist'>;

/** La réaction que `tgt` oppose à une manœuvre parmi `combatants`, sa valeur, sa base nue et son nom ; `null` : il ne peut pas se défendre
 *  (`cannotDefend`), ou ne peut lancer ce Test. LDB 16 l.135 ; MDG 68 l.47 ; LDB 12 l.160 */
export function reactionDe(tgt: Combatant, defense: ReactionDeManoeuvre, cat: Catalogue, combatants: readonly Combatant[]): { teste: TestDesigne; valeur: number; base: number; libelle: string } | null {
  const choisie = defense === 'init' ? undefined : defenseContreLaManoeuvre(tgt, defense, cat, combatants);
  const teste = choisie ? designeGaranti(defenseTestOf(tgt, choisie.mode, undefined, choisie.competenceSubstituee, cat), tgt.id) : { characteristic: 'initiative' as const };
  if (cannotDefend(tgt, cat) || !peutLancerLeTest(tgt, teste)) return null;
  if (!choisie) {
    const valeur = effectiveChar(tgt, 'initiative', cat);
    return { teste, valeur, base: valeur, libelle: CHAR_LABELS.initiative };
  }
  const { mode } = choisie, sub = substitutionDe(tgt, choisie, cat);
  return { teste, valeur: defenseValue(tgt, mode, undefined, sub, cat), base: defenseBaseValue(tgt, mode, undefined, sub, cat), libelle: sub?.label ?? DEFENSE_LABEL[mode === 'substituee' ? 'parade' : mode] };
}

/** Émet et rend la ZONE (le corps de côté `cote` ancré à `center`, ± rayon, clippée à la scène) que `de` pose, au rendu `rendu` de sa manœuvre — montre
 *  pourquoi plusieurs cibles sont affectées (R7). Émis pour TOUTE manœuvre de zone (ennemi/joueur). */
function emitAoe(get: Get, de: string, center: Pt, radius: number, rendu: string | undefined, cote = 1): PartDeZone[] {
  const echelle = echelleDe(get().scene);
  const cases = footprintTiles(center, cote).flatMap((c) => discTiles(c, radius, undefined, echelle));
  const tiles = clampZoneTiles([...new Map(cases.map((c) => [tileKey(c.x, c.y), c])).values()], get().scene?.dimensions);
  bus.emit(EVT.ANIM_AOE, { de, centre: { ...center }, tiles, ...(rendu ? { rendu } : {}) });
  return tiles;
}

/** Les cases que l'empreinte d'`attacker` a survolées ou traversées par ses Mouvements de ce Tour. SWC 06 l.83 */
const casesDuTrajet = (scene: Scene | null, battle: BattleState, attacker: Combatant, cat: Catalogue): Map<string, Pt> =>
  new Map((battle.trajetDuTour ?? []).flatMap((p) => footprintTiles(p, footprintN(poseEn(scene, attacker, p, cat), cat))).map((c) => [tileKey(c.x, c.y), c]));

/** Ce que la GÉOMÉTRIE d'une manœuvre résout (cibles affectées, centre de zone ou cible unique, rayon
 *  d'impact ou de population, route du véhicule jusqu'à la cible) — pure, lue par la résolution (`resolveManeuver`) et par la porte d'infraction. `chosenTarget` = clic joueur ; absent ou écarté → le plus proche. */
export interface CiblesDeManoeuvre { affected: Combatant[]; center: Combatant | null; blast?: number; radius?: number; route?: ReturnType<typeof routeVers> }
export function ciblesDeManoeuvre(scene: Scene | null, battle: BattleState, voile: VoileDeVue, possessions: Possession[], attacker: Combatant, def: ManoeuvreComposee, chosenTarget: Combatant | undefined, cat: Catalogue): CiblesDeManoeuvre {
  const echelle = echelleDe(scene);
  // La pièce souffle du dehors de son porteur : ni lui, ni ceux de son bord fermé. EW 19 l.66
  const porteur = def.arme === undefined ? undefined : posteDeLaBataille(def.arme, battle.combatants)?.porteur;
  const atteignable = (c: Combatant) => !isOutOfAction(c, cat) && !!c.pos && c.id !== porteur?.id && !bordQuiSepare(battle.combatants, porteur ? undefined : attacker, c, cat);
  const alive = (c: Combatant) => peutPrendrePourCible(attacker, c, cat) && atteignable(c);
  const inPlay = (c: Combatant) => c.id !== attacker.id && atteignable(c); // population SANS camp (`zone`, `toutAutour`)
  const nearest = (cands: Combatant[]) => cands.reduce((p, c) => (distanceEntre(echelle, attacker.pos!, p.pos!) <= distanceEntre(echelle, attacker.pos!, c.pos!) ? p : c));
  if (def.ciblage === 'soi') return { affected: [], center: null };
  if (def.ciblage === 'zone') {
    const rangeTiles = porteeEnCases(measureMeters(def.range, attacker, cat) ?? bonus(effectiveChar(attacker, 'endurance', cat)), echelle);
    const visable = (c: Combatant) => alive(c) && !detourneDe(attacker, c, battle.combatants, cat, def.id);
    const foes = combatantsWithinRadius(scene, attacker.pos!, attacker.altitude, rangeTiles, battle.combatants, visable);
    const aPortee = (c: Combatant) => (def.arme === undefined ? distanceEntre(echelle, attacker.pos!, c.pos!) <= rangeTiles : !refusDeCibleDeManoeuvre(scene, battle, voile, possessions, attacker, def, c, cat));
    const center = foes.find((c) => c.id === chosenTarget?.id && aPortee(c)) ?? foes[0] ?? null; // `foes` est trié par distance (combatantsWithinRadius) → le plus proche d'abord
    if (!center) return { affected: [], center: null };
    // LDB 85 l.318, l.443 ; CRB 115 l.41, l.374
    const blast = porteeEnCases(measureMeters(def.blast, def.rayonDeLaCible ? center : attacker, cat) ?? 0, echelle);
    const autour = combatantsWithinRadius(scene, center.pos!, center.altitude, blast, battle.combatants, inPlay);
    const entre = def.trajet ? trajetDuSouffle(attacker.pos!, center.pos!, echelle) : [];
    return { affected: [...autour, ...occupants(scene, battle.combatants, { centre: { ...center.pos!, altitude: center.altitude }, cases: entre }, cat).filter((c) => inPlay(c) && !autour.includes(c))], center, blast };
  }
  if (def.ciblage === 'adversairesAutour' || def.ciblage === 'toutAutour') {
    // Hurlement fantomatique (LDB 85 l.170) : `toutAutour`, aucun camp ; `adversairesAutour` sert les textes qui
    // DÉSIGNENT le camp (Hurlement de la Bête indomptable, Middenheim 38 l.22). Les vivantes seules : `cibleVivante`.
    const radius = porteeEnCases(measureMeters(def.range, attacker, cat) ?? 0, echelle);
    const pop = def.ciblage === 'toutAutour' ? inPlay : alive;
    const affected = combatantsWithinRadius(scene, attacker.pos!, attacker.altitude, radius, battle.combatants, (c) => pop(c) && !refusDeCibleDeManoeuvre(scene, battle, voile, possessions, attacker, def, c, cat),
      (_ancre, c) => distanceDeCombat(scene, attacker, c, cat));
    return { affected, center: null, radius };
  }
  if (def.ciblage === 'surLeTrajet') {
    const cases = casesDuTrajet(scene, battle, attacker, cat);
    const corps = new Set(corpsDuCouple(battle, attacker).map((c) => c.id));
    const affected = battle.combatants.filter((c) => !corps.has(c.id) && inPlay(c) && !refusDeCibleDeManoeuvre(scene, battle, voile, possessions, attacker, def, c, cat)
      && footprintTiles(c.pos!, footprintN(c, cat)).some((p) => cases.has(tileKey(p.x, p.y))));
    return { affected, center: null };
  }
  // melee / ranged : cible unique (clic joueur, ou la plus proche pour l'IA/auto) que la manœuvre atteint.
  const atteinte = (c: Combatant) => alive(c) && !refusDeCibleDeManoeuvre(scene, battle, voile, possessions, attacker, def, c, cat);
  const foes = battle.combatants.filter(atteinte);
  const tgt = chosenTarget && atteinte(chosenTarget) ? chosenTarget : foes.length ? nearest(foes) : null;
  return { affected: tgt ? [tgt] : [], center: tgt, ...(tgt && def.ciblage === 'surLaRoute' ? { route: routeDeLaManoeuvre(scene, battle, possessions, attacker, def, tgt, cat) } : {}) };
}

/** Les Rounds de la fumée que pose la manœuvre `def`, 0 sans fumée. LDB 85 l.329 ; CRB 070 l.453 ; CRB 115 l.48 */
export const roundsDeLaFumee = (attacker: Combatant, def: ManoeuvreComposee, cat: Catalogue): number =>
  (def.fumee ? def.roundsDeFumee ?? bonus(effectiveChar(attacker, 'endurance', cat)) : 0);

/** Ce que vaut la manœuvre de zone `def` centrée sur `cible` : le mal espéré de ses touches (`malDeLaManoeuvre`) sur les
 *  adversaires, moins celui sur les siens, chacun à la chance de gagner son Test opposé, et celui de sa fumée (`malDeLaFumee`), sans Test ; `undefined` si elle ne se centre pas
 *  sur `cible`. Lu par l'IA, du Souffle d'un Sort. LDB 85 l.318-331 ; CRB 115 l.41 */
export function valeurDeLaZone(scene: Scene | null, battle: BattleState, voile: VoileDeVue, possessions: Possession[], attacker: Combatant, def: ManoeuvreComposee, indice: number, cible: Combatant, cat: Catalogue, lieu: ReturnType<typeof faitsDuLieu>): number | undefined {
  const { affected, center } = ciblesDeManoeuvre(scene, battle, voile, possessions, attacker, def, cible, cat);
  if (center?.id !== cible.id) return undefined;
  const attaque = typeof def.stat === 'object' ? testValue(attacker, { skill: def.stat }, undefined, cat) : combatValue(attacker, def.stat === 'capacite-de-combat' ? 'melee' : 'distance', undefined, cat);
  const oppose = def.defense && def.defense !== 'resist' ? def.defense : undefined;
  const chanceContre = (t: Combatant): number => {
    const reaction = oppose && reactionDe(t, oppose, cat, battle.combatants);
    return reaction ? chanceDeLOppose(attaque, reaction.valeur) : 1;
  };
  const enfume = roundsDeLaFumee(attacker, def, cat) > 0;
  return affected.reduce((s, t) => s + (campOf(t) === campOf(attacker) ? -FRIENDLY_FIRE_AVERSION : 1) * (malDeLaManoeuvre(attacker, def, t, indice, cat, lieu)
    * chanceContre(t) + (enfume ? malDeLaFumee(attacker, def, t, cat, lieu) : 0)), 0);
}

/** La touche de `def` sur `tgt`, en donnée (`ToucheDeManoeuvre`) : l'Indice de l'attaque, ou les Dégâts contre `tgt` du
 *  Projectile magique qu'elle délivre, dont l'Indice est les Dégâts du Sort. Lu par les voies silencieuse et cascade.
 *  LDB 46 l.104 ; LDB 47 l.505 ; LDB 51 l.17 */
const toucheDeManoeuvre = (attacker: Combatant, def: ManoeuvreComposee, tgt: Combatant, indice: number, projectile: IncantationDuProjectile | undefined, issues: ToucheDeManoeuvre['issues'], cat: Catalogue): ToucheDeManoeuvre => ({
  attackerId: attacker.id, targetId: tgt.id, def: structuredClone(def),
  indice: projectile ? degatsDuProjectileContre(attacker, indice, projectile, tgt, cat) : indice,
  ...(projectile ? { sort: { ...projectile.sort, drDIncantation: drDuSortContre(projectile, tgt, cat) } } : {}), ...(issues ? { issues } : {}),
});

/**
 * RÉSOLVEUR UNIQUE de manœuvre — joue ENTIÈREMENT une `ManeuverDef`. `atk` = jet d'attaquant FIGÉ (null = pas de
 * jet, Hurlement), `spent` = Avantage dépensé, `chosenTarget` = clic joueur (victime mêlée/distance, ou
 * centre de zone). La GÉOMÉTRIE dérive de `def.ciblage`+`range`/`blast` ; les effets AUTHORÉS
 * (`def.effects`, GameOp : Dégâts `wounds` + États) sont appliqués aux cibles GAGNÉES avec l'Indice
 * (`{indiceOf}`) et la marge (`ctx.issue` : slThreshold/valueParDR). N'appelle pas `checkBattleOver`.
 */
export function resolveManeuver(
  get: Get, set: SetFn, passe: LaissezPasser, attacker: Combatant, def: ManoeuvreComposee, indice: number, atk: TestResult | null, spent: number, chosenTarget?: Combatant,
  projectile?: IncantationDuProjectile,
): boolean {
  const { battle, catalogue: cat } = get();
  if (!battle || battle.over || !attacker.pos) return false;
  gacherLaVisee(battle, attacker, 'autre', cat);
  // L'Avantage dépensé : réserve du camp en mode groupe, le combattant sinon ; une Attaque gratuite l'achète. AA 84 l.29-37 ;
  // CRB 037 l.21
  if (def.activation === 'free' && def.ciblage !== 'soi') { if (!acheterUneAttaque(get, attacker, spent)) return false; }
  else campSpend(get, attacker, spent);
  let incantation = projectile;
  // Le geste s'écrit avant ses touches : sa ligne nomme la manœuvre, d'où naît sa vignette (`entiteDeLaLigne`).
  journaliser(get, set, [], 'information', { extra: [evDuGeste('attaque', { id: attacker.id, nom: nomDe(attacker) }, { verbe: 'joue', entite: { kind: 'manoeuvre', id: def.id } })] });
  const lines: EntreeDuJournal[] = [];
  // Orientation du geste : l'attaquant vise le centre RÉELLEMENT résolu plus bas (la cible cliquée peut
  // être écartée — morte, hors portée — et le souffle recentré sur le plus proche). UNE écriture par
  // manœuvre ; cible = SOI (transformation) ou case identique ⇒ delta nul, facing inchangé ; population
  // centrée sur l'attaquant (`toutAutour`/`adversairesAutour`) ⇒ rien à viser. Seul l'ATTAQUANT tourne, à la
  // différence de la passe d'armes d'`applyAttackResult` (`combat/toucheDuCoup.ts`) qui tourne AUSSI le
  // défenseur : une manœuvre touche N cibles ou une zone, et son défenseur n'y répond par aucun jet orienté.
  const faceTarget = (tgt?: Combatant | null): void => {
    const from = attacker.pos!, to = tgt?.pos;
    if (!to || tgt!.id === attacker.id || (to.x === from.x && to.y === from.y)) return;
    get().orienterVers(attacker, tgt!);
  };
  const flushLog = () => {
    journaliser(get, set, lines.splice(0), 'attaque', { actorId: attacker.id, extra: drainPendingLog(get, set) });
    bus.emit(EVT.SCENE_DIRTY);
  };

  /** Une fenêtre qu'un effet a ouverte tient la main : sa fermeture reprend le tour (`maneuverResume`). */
  const rendreLaMain = (): boolean => {
    const p = get().pendingCascade;
    if (!p || p.purpose !== 'combat' || p.maneuverResume) return false;
    set({ pendingCascade: { ...p, maneuverResume: { attackerId: attacker.id } } });
    return true;
  };

  const accordeDesFrappes = maneuverEffects(def).some((e) => flowHasFreeAttack(e.flow));

  /** La cible qui ne réagit pas : le jet de l'attaquant est un Test simple, ou rien ne s'y oppose. LDB 16 l.135 ; LDB 85 l.290 */
  const toucherSansReaction = (tgt: Combatant): void => {
    const teste = atk && def.defense && def.defense !== 'resist' ? atk : undefined;
    if (teste && !teste.success) { esquiver(attacker, def, tgt); lines.push(...reagirALaManoeuvre(get, set, attacker, def, tgt)); return; }
    emitCoupDeManoeuvre(attacker, def, tgt, true);
    if (accordeDesFrappes) flushLog();
    const net = teste ? teste.sl + (def.modeDAvantage === 'variable' ? spent : 0) : undefined;
    const issues = teste && net !== undefined ? { attaquant: issueDeTest(teste, { gagne: true, net }, cat), cible: issueDeTest(ECHEC_SANS_JET, { gagne: false, net: -net }, cat) } : undefined;
    lines.push(...appliquerLaManoeuvreSurCible(get, set, toucheDeManoeuvre(attacker, def, tgt, indice, incantation, issues, cat)));
  };

  // SUR SOI (transformation, mue, auto-buff) : aucune cible adverse ni opposition — jamais de cascade.
  if (def.ciblage === 'soi') {
    const frappes = { key: cleDesFrappes(def), porteurs: comptePorteursDeSuite(get()) };
    const contexte = { victim: attacker, indice, set };
    lines.push(...applyTriggeredEffects(get, attacker, maneuverEffects(def), 'onHit', contexte));
    flushLog();
    if (!accordeDesFrappes) return rendreLaMain();
    lines.push(...applyTriggeredEffects(get, attacker, maneuverEffects(def).filter((e) => flowHasFreeAttack(e.flow)), 'onHit', { ...contexte, frappes }));
    flushLog();
    return comptePorteursDeSuite(get()) > frappes.porteurs;
  }

  // Cibles AFFECTÉES (`ciblesDeManoeuvre`, la géométrie partagée avec l'affichage) + émissions propres
  // à la géométrie.
  const { affected, center, blast, radius } = ciblesDeManoeuvre(get().scene, battle, voileDuLieu(get(), attacker), get().possessions, attacker, def, chosenTarget, cat);
  if (def.ciblage === 'zone') {
    if (!center) { flushLog(); return false; }
    faceTarget(center); // le centre de la zone = ce que l'attaquant vise (cliqué, ou recentré sur le plus proche)
    lines.push(...detruireLesHordes(get, set, emitAoe(get, attacker.id, center.pos!, blast!, def.rendu?.id)));
    // Fumée (LDB 85 l.329) : GÉOMÉTRIE moteur (pas un GameOp) ; aucune zone à BE 0.
    const dur = roundsDeLaFumee(attacker, def, cat);
    if (dur > 0) {
      const rawTiles = clampZoneTiles(smokeZone(attacker.pos!, center.pos!, blast!, !!def.trajet, echelleDe(get().scene)), get().scene?.dimensions); // bornée à la carte au site d'écriture
      // z propagé (cf. placeZoneFromOp, combat/coup, zoneAreaTiles §782/#799) : la fumée posée à l'étage du centre
      // ne bloque pas la Ligne de Vue à un autre étage de même (x,y).
      const cz = center.pos!.z;
      const tiles = cz ? rawTiles.map((tl) => ({ ...tl, z: cz })) : rawTiles;
      const zone: BattleZone = { label: dataLabel(garanti(entreeDe('breathTypes', def.fumee?.id, cat), def.id, 'Type de la fumée').label), source: { kind: 'manoeuvre', id: def.id }, tiles, ...(center.altitude ? { altitude: center.altitude } : {}), duration: { scale: 'rounds', left: dur }, blocksLoS: true, vapeur: true, ...(def.suffocation ? { passive: [{ op: 'suffocate' as const }] } : {}), ...(def.rendu ? { rendu: { id: def.rendu.id } } : {}) };
      lines.push(entreeDeZone(zone, 'posee', get().gameTime));
      set({ battle: { ...get().battle!, zones: sansLesVapeursChassees([...(get().battle!.zones ?? []), zone]) } });
    }
  } else if (def.ciblage === 'adversairesAutour' || def.ciblage === 'toutAutour') {
    lines.push(...detruireLesHordes(get, set, emitAoe(get, attacker.id, attacker.pos, radius!, def.rendu?.id, footprintN(attacker, cat))));
  } else if (def.ciblage === 'surLeTrajet') {
    const tiles = clampZoneTiles([...casesDuTrajet(get().scene, battle, attacker, cat).values()], get().scene?.dimensions);
    bus.emit(EVT.ANIM_AOE, { de: attacker.id, centre: { ...attacker.pos }, tiles, ...(def.rendu ? { rendu: def.rendu.id } : {}) });
    lines.push(...detruireLesHordes(get, set, tiles));
  } else {
    faceTarget(center);
  }
  // Trace orientée du Round (LDB 85 l.383, `agressifEnvers`) — MÊME garde qu'aux deux sites de `applyAttackResult` :
  // jamais contre un objet INANIMÉ (il n'a ni psychologie ni Engagement).
  for (const t of affected) if (!isInanimate(t)) markAttacked(attacker, t);
  for (const t of affected) lines.push(...jouerLAgression(get, set, passe, attacker, t));
  // LDB 46 l.24 ; LDB 85 l.302 ; CRB 115 l.174. Une cible du lancement a sa ligne à l'Incantation (`applyCast`).
  if (projectile) {
    const spell = garanti(entreeDe('spells', projectile.sort.id, cat), projectile.sort.id, 'Sort du Souffle');
    const resistance = sousLaResistance(projectile, affected, spell, cat);
    incantation = resistance.res;
    lines.push(...resistance.lignes);
    if (!incantation.cast && incantation.niRequired === undefined) lines.push(entreeDIncantation(attacker, spell, { genre: 'echec' }));
  }
  const atteintes = incantation ? affected.filter((tgt) => {
    const sous = sousLeNiContre(incantation, tgt, cat);
    if (!sous) return incantation.cast;
    if (!projectile?.cibles.includes(tgt.id)) lines.push(entreeDeSansObjet(nomDe(tgt), { motif: 'sortSousLeNi', sort: incantation.sort.id, ...sous }));
    return false;
  }) : affected;

  // Ceux que nul siège ne tient (`defenseSurfaced`, #989) se défendent d'abord, sur place ; les autres, dans leur fenêtre.
  const defenses = new Map(atk && def.defense && def.defense !== 'resist' && def.effects?.length
    ? etapesDeDefense(attacker, def, def.defense, { indice, atk, spent, projectile: incantation }, atteintes, cat, battle.combatants).map((etape) => [etape.actorId, etape] as const) : []);
  const tenues: BuiltCascadeStep[] = [];
  for (const tgt of atteintes) {
    const etape = defenses.get(tgt.id);
    if (!etape) toucherSansReaction(tgt);
    else if (defenseSurfaced(get(), tgt)) tenues.push(etape);
    else { flushLog(); jouerLaSequence(get, set, { title: dataLabel(def.label), purpose: 'combat', steps: [etape] }); }
  }
  flushLog();
  if (tenues.length) {
    openSequence(get, set, { title: dataLabel(def.label), purpose: 'combat', steps: tenues });
    const p = get().pendingCascade;
    if (p) set({ pendingCascade: { ...p, maneuverResume: { attackerId: attacker.id } } });
    return true;
  }
  // Une fenêtre ouverte, la défense comme le Test d'un effet, reprend le tour de la créature à sa fermeture (`resumeManeuverDefense`).
  return rendreLaMain();
}

/** La défense que `tgt` oppose à une manœuvre : l'Esquive ou la Parade qu'elle nomme, sinon (`auto`) sa meilleure, celle de sa station
 *  parmi `combatants` comprise (`defenseDeMelee`). EDOC 047 l.5 */
const defenseContreLaManoeuvre = (tgt: Combatant, defense: Exclude<ReactionDeManoeuvre, 'init'>, cat: Catalogue, combatants: readonly Combatant[]): DefenseChoisie =>
  (defense === 'auto' ? defenseDeMelee(tgt, undefined, cat, combatants) : { mode: defense });

/** L'étape où se défend chacune des `cibles` de la manœuvre `def` qui peut lui réagir (`reactionDe`), contre le jet figé `atk` de
 *  l'attaquant ; qui peut lancer un Contre-sort choisit entre l'Initiative et sa Langue (Magick) (`voieDuContreSort`).
 *  LDB 16 l.135 ; LDB 85 l.290 ; CRB 115 l.198 */
function etapesDeDefense(
  attacker: Combatant, def: ManoeuvreComposee, defense: ReactionDeManoeuvre,
  { indice, atk, spent, projectile }: { indice: number; atk: TestResult; spent: number; projectile?: IncantationDuProjectile }, cibles: readonly Combatant[], cat: Catalogue, combatants: readonly Combatant[],
): BuiltCascadeStep[] {
  const label = dataLabel(def.label);
  const arme = creatureAttacks(traitsPortes(attacker, cat), cat).find((a) => a.def.id === def.id && !!def.subType);
  const test: TestDesigne = typeof def.stat === 'object' ? { skill: structuredClone(def.stat) } : attackTestOf(attacker, arme && freeAttackWeapon(arme, cat), def.stat === 'capacite-de-combat' ? 'melee' : 'distance', { cat });
  return cibles.flatMap((actor) => {
    const reaction = isOutOfAction(actor, cat) ? null : reactionDe(actor, defense, cat, combatants);
    if (!reaction) return [];
    const etape = {
      id: `maneuverDef-${actor.id}`, kind: 'defenseDeManoeuvre', enDefense: true, label, difficulty: 'intermediaire',
      stake: combatStakeRef('combat-manoeuvre-defense', { entryId: def.id, ...(def.enjeu ? { values: def.enjeu } : {}) }, cat),
      meta: {
        opposed: { aT: atk, attackerId: attacker.id, attackerName: nomDe(attacker), test, attackerLabel: label },
        defenseDeManoeuvre: { attackerId: attacker.id, def: structuredClone(def), indice, spent, ...(projectile ? { projectile: structuredClone(projectile) } : {}) },
      },
    } as const;
    // LDB 85 l.290 ; CRB 115 l.198
    const contreSort = defense === 'init' && peutDissiper(actor, cat) ? voieDuContreSort(actor, cat) : undefined;
    if (contreSort?.skill) {
      const voie = (sujet: VoieDuTest['test']): VoieDuTest => {
        const { surLaCible, surLeDR = [] } = colonnesDeLaGarde(actor, sujet, cat);
        return { test: sujet, surLaCible, surLeDR: () => surLeDR };
      };
      return monoStep({ ...etape, groupe: groupeDUnSeul(actor), test: [{ ...voie(reaction.teste), valeur: reaction.valeur }, voie(contreSort)] }, cat) ?? [];
    }
    return monoStep({
      ...etape, actor, rollLabel: reaction.libelle, teste: reaction.teste,
      montee: rollLine({ actor, test: reaction.teste, difficulty: 'intermediaire', valeur: reaction.valeur, valeurEtrangere: true, ...colonnesDeLaGarde(actor, reaction.teste, cat) }, cat),
    }, cat) ?? [];
  });
}

/** La cible `tgt` échappe à la manœuvre `def`. */
function esquiver(attacker: Combatant, def: ManeuverDef, tgt: Combatant): void {
  emitCoupDeManoeuvre(attacker, def, tgt, false);
  floatTag(tgt, def.defense === 'init' ? t('fx.resists') : t('fx.dodge'));
}

/** Le défenseur choisit sa meilleure réaction : Parade (Corps à corps) ou Esquive (Agilité + avances,
 *  pénalité d'Encombrement incluse) — la plus haute valeur ; l'Esquive seule quand il ne pare pas
 *  (`esquiveSeule`). Avec `combatants`, la Compétence que lui ouvre sa station d'un véhicule en marche
 *  (`substitutDeLaStation`) quand elle vaut mieux. EDOC 047 l.5. Vit ICI (feuille) : SOURCE UNIQUE, importée par
 *  `combat/` et `rollFlowSpecs` sans cycle. */
export function bestDefenseMode(defender: Combatant, cat?: Catalogue): 'parade' | 'esquive';
export function bestDefenseMode(defender: Combatant, cat: Catalogue, combatants: readonly Combatant[]): DefenseMode;
export function bestDefenseMode(defender: Combatant, cat: Catalogue = catalogueDuProcessus(), combatants: readonly Combatant[] = []): DefenseMode {
  if (esquiveSeule(defender, cat)) return sansEsquive(defender) ? 'parade' : 'esquive';
  const valeur = (mode: ModeDeDefenseArmee) => defenseValue(defender, mode, undefined, undefined, cat);
  const mode = !sansEsquive(defender) && valeur('esquive') > valeur('parade') ? 'esquive' : 'parade';
  const station = substitutDeLaStation(defender, combatants, cat);
  return station && station.value > valeur(mode) ? 'substituee' : mode;
}

/** La Compétence en laquelle la station que `defender` tient d'un véhicule en marche lui permet de se défendre
 *  (`combatSubstitute`), sa valeur jointe : la plus haute, `undefined` sans aucune. EDOC 047 l.5 */
const substitutDeLaStation = (defender: Combatant, combatants: readonly Combatant[], cat: Catalogue): { skillId: string; value: number } | undefined =>
  maxBy(combatSubstitute(defender, null, 'defense', cat, vehiculeDeBord(combatants, defender, cat)).map(({ skillId }) => ({ skillId, value: testValue(defender, { skill: { id: skillId } }, undefined, cat) })), (x) => x.value)?.item;

/** La Compétence en laquelle `defender` défend la Melee Attack de `attacker` qui le feinte : celle du Talent de
 *  `attacker` (`feinteDe`), quand `attacker` a le Momentum et `defender` non ; `undefined` sinon. CRB 021 l.262 */
export function feinteOfferte(battle: Parameters<typeof spendableAdvantage>[0], attacker: Combatant, defender: Combatant, cat: Catalogue = catalogueDuProcessus()): RefDesignee | undefined {
  const competence = defenseDuVehicule(defender, cat) ? undefined : feinteDe(attacker, cat);
  return competence && spendableAdvantage(battle, attacker) > 0 && spendableAdvantage(battle, defender) <= 0 ? competence : undefined;
}

/** La feinte que l'IA attaquante prend (`feinteOfferte`) : quand la Compétence de la feinte vaut moins que la meilleure
 *  défense de `defender` (`valeurDeSaDefense`). CRB 021 l.262 */
export function feinteDeLIA(battle: Pick<BattleState, 'advantagePools' | 'combatants'> | null, attacker: Combatant, defender: Combatant, cat: Catalogue = catalogueDuProcessus()): RefDesignee | undefined {
  const competence = feinteOfferte(battle, attacker, defender, cat);
  return competence && testValue(defender, { skill: competence }, undefined, cat) < valeurDeSaDefense(defender, cat, battle?.combatants ?? []) ? competence : undefined;
}

/** Les réactions que la fenêtre de Défense de `defender` offre contre une Melee Attack (`esquiveSeule`). LDB 85 l.59 ;
 *  CRB 115 l.23 ; CRB 021 l.63 */
const reactionsDeMelee = (defender: Combatant, cat: Catalogue): Pick<DefenseDue, 'modes'> => {
  if (sansEsquive(defender)) return { modes: esquiveSeule(defender, cat) ? [] : ['parade'] };
  return esquiveSeule(defender, cat) ? { modes: ['esquive'] } : {};
};

/** La défense que la fenêtre de Défense de `defender` ouvre contre une Melee Attack : la Compétence `feinte` seule quand
 *  l'attaquant le feinte (`feinteOfferte`), sinon sa meilleure (`bestDefenseMode`) parmi ses réactions
 *  (`reactionsDeMelee`), celle de sa station parmi `combatants`, et la Caractéristique qu'il oppose à `attaquant`
 *  (`caracteristiquesDeDefense`). CRB 021 l.262 ; CRB 021 l.63 ; EDOC 047 l.5 ; VDM 67 l.19 */
export const defenseDeMelee = (defender: Combatant, feinte: RefDesignee | undefined, cat: Catalogue, combatants: readonly Combatant[], attaquant?: Combatant): Pick<DefenseDue, 'mode' | 'modes' | 'competenceSubstituee' | 'feinte'> => {
  if (feinte) return { mode: 'substituee', competenceSubstituee: { ...feinte }, feinte: true };
  const mode = bestDefenseMode(defender, cat, combatants);
  const station = mode === 'substituee' ? substitutDeLaStation(defender, combatants, cat) : undefined;
  const armee = { mode, ...(station ? { competenceSubstituee: { id: station.skillId } } : {}) };
  const opposee = attaquant && maxBy(caracteristiquesDeDefense(defender, attaquant, cat), ({ characteristic }) => testValue(defender, { characteristic }, undefined, cat));
  const parLaCaracteristique = opposee && opposee.value > defenseValue(defender, mode, undefined, substitutionDe(defender, armee, cat), cat)
    ? { mode: 'substituee' as const, competenceSubstituee: { characteristic: opposee.item.characteristic } } : undefined;
  return { ...(parLaCaracteristique ?? armee), ...reactionsDeMelee(defender, cat) };
};

/** Le mode d'une défense, et la Compétence qu'elle substitue. */
type DefenseChoisie = Pick<DefenseDue, 'mode' | 'competenceSubstituee'>;

/** La Compétence que `defender` jette à la défense `choisie`, `undefined` à la Parade et à l'Esquive (`substitutionJetee`). EDOC 047 l.5 */
export const substitutionDe = (defender: Combatant, { competenceSubstituee }: DefenseChoisie, cat: Catalogue): SubstitutionJetee | undefined =>
  competenceSubstituee && substitutionJetee(defender, competenceSubstituee, cat);

/** Ce que vaut la meilleure défense de `defender` contre une Melee Attack, celle de sa station parmi `combatants` comprise (`defenseDeMelee`). EDOC 047 l.5 */
export function valeurDeSaDefense(defender: Combatant, cat: Catalogue, combatants: readonly Combatant[]): number {
  const choisie = defenseDeMelee(defender, undefined, cat, combatants);
  return defenseValue(defender, choisie.mode, undefined, substitutionDe(defender, choisie, cat), cat);
}

/** La Compétence dont `defender` se garde d'office : celle de sa meilleure défense en mêlée (`defenseDeMelee`). LDB 13 l.110 */
export const gardeParDefaut = (defender: Combatant, combatants: readonly Combatant[], cat: Catalogue): string | undefined => {
  const { mode, competenceSubstituee } = defenseDeMelee(defender, undefined, cat, combatants);
  return defenseTestOf(defender, mode, undefined, competenceSubstituee, cat).skill?.id;
};

/** Les Compétences dont `defender` peut se garder parmi `combatants` : celles de sa Parade et de son Esquive (`reactionsDeMelee`), celles
 *  qu'il y substitue contre l'un de ses engagés (`combatSubstitute`), et celle de son Contre-sort (`voieDuContreSort`).
 *  celle dont il se garde d'office en tête. LDB 13 l.110 ; CRB 034 l.43 */
export function competencesDeGarde(defender: Combatant, combatants: readonly Combatant[], cat: Catalogue): string[] {
  const { modes = ['parade', 'esquive'] } = reactionsDeMelee(defender, cat);
  const bord = vehiculeDeBord(combatants, defender, cat);
  return [...new Set([
    ...[gardeParDefaut(defender, combatants, cat) ?? []].flat(),
    ...modes.flatMap((mode) => defenseTestOf(defender, mode, undefined, undefined, cat).skill?.id ?? []),
    ...[null, ...combatants.filter((c) => isEngagedWith(defender, c))].flatMap((foe) => combatSubstitute(defender, foe, 'defense', cat, bord).map((s) => s.skillId)),
    ...(peutDissiper(defender, cat) ? [voieDuContreSort(defender, cat).skill?.id ?? []].flat() : []),
  ])];
}

// ---------------------------------------------------------------------------
// Manœuvres de TALENT liées à l'Avantage (Battement / Distraire) — LDB 10 / AA
// ---------------------------------------------------------------------------

/** Battement (`LDB 10 l.103` · `AA 86 l.15-17` · `LDB 13 l.114`) est-il déclarable par `attacker` contre
 *  `foe` ? Conditions mesurées ici : camp opposé et actif, `foe` armé, `sizeGap`, Engagement. */
export function battementEligible(attacker: Combatant, foe: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (campOf(foe) === campOf(attacker) || isOutOfAction(foe, cat)) return false;
  const foeArmed = (foe.weapons ?? []).some((w) => w.type === 'melee' || w.type === 'distance');
  return foeArmed && sizeGap(foe.size, attacker.size, cat) < 1 && isEngagedWith(attacker, foe);
}

/** Avantage retiré à l'adversaire par un Battement RÉUSSI de `dr` DR : LDB (l.103) « −1 et −1 par DR » ;
 *  variante « Avantage de groupe » (AA 86 l.17) « −1, et −1 de plus si 6 DR ». PUR — SOURCE UNIQUE du barème. */
export function battementRemoval(dr: number, cat: Catalogue = catalogueDuProcessus()): number {
  return groupAdvantage(cat) ? 1 + (dr >= 6 ? 1 : 0) : 1 + Math.max(0, dr);
}

/** La conséquence d'un Battement sur `foe`, au Test `jet` : sur une réussite, l'Avantage adverse retiré
 *  (`battementRemoval`) par `campSpend`, dit par son fait. MUTE `foe` (et la réserve du camp). LDB 10 l.103 ; AA 86 l.17 */
export function resolveBattement(get: Get, foe: Combatant, jet: { success: boolean; sl: number }): Applique {
  if (!jet.success) return [];
  const fait = campSpend(get, foe, battementRemoval(jet.sl, get().catalogue));
  return fait ? [entreeDeFait(foe, fait, { entite: { kind: 'action', id: 'battement' } })] : [];
}

/** Distraire (`LDB 10 l.362` · `AA 86 l.51`) est-il déclarable par `attacker` contre `foe` ? Conditions
 *  mesurées ici : camp opposé, `foe` peut tenter le Calme du Test opposé (`peutTenter`). LDB 12 l.160 */
export function distraireEligible(attacker: Combatant, foe: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return campOf(foe) !== campOf(attacker) && peutTenter(foe, CALME, cat);
}

/** Les Tests que `mover` mène pour son Distraire (`distraireDe`) : chaque Compétence de son Talent qu'il peut tester
 *  (`possesses`), une par Spécialisation qu'il possède d'une Compétence groupée. LDB 10 l.362 ; CRB 021 l.199 */
export function testsDuDistraire(mover: Combatant, cat: Catalogue = catalogueDuProcessus()): RefDesignee[] {
  return (distraireDe(mover, cat)?.tests ?? []).flatMap((ref) => {
    const specs = ref.spec ? [] : (mover.skills ?? []).filter((s) => !!s.spec && refCouvre(ref, s) && possesses(mover, { id: s.id, spec: s.spec }, cat));
    if (specs.length) return specs.map((s) => ({ id: s.id, spec: s.spec }));
    return possesses(mover, ref, cat) ? [ref] : [];
  });
}

/** Le Test du Distraire de `mover` qui vaut le plus (`meilleurTestDe`), celui qu'il mène par défaut. CRB 021 l.199 */
export function meilleurTestDuDistraire(mover: Combatant, cat: Catalogue = catalogueDuProcessus()): RefDesignee | undefined {
  return meilleurTestDe(mover, testsDuDistraire(mover, cat).map((skill) => ({ skill })), undefined, cat)?.test.skill;
}

/** La conséquence du Distraire de `mover` sur `foe` (`gagne` : le Test opposé l'emporte) : l'événement `onDistraction`
 *  joue sur victoire les effets que le Talent de `mover` déclare sur `foe`. Rend ce que ces effets ont appliqué. MUTE
 *  `foe`. LDB 10 l.362 ; CRB 021 l.199 */
export function resolveDistraire(get: Get, set: SetFn, mover: Combatant, foe: Combatant, gagne: boolean): Applique {
  const sortie: Applique = [];
  if (gagne) emitCombatEvent('onDistraction', { get, set, battle: get().battle, self: mover, audience: [mover], sink: (e) => sortie.push(e), triggerCtx: { victim: foe } });
  return sortie;
}

/** Adversaires ÉLIGIBLES au Battement de `attacker` (LDB 10 l.103) — SOURCE UNIQUE : gate de la case de la barre
 *  (`battement-cible-eligible`), candidats de `faireUnBattement`, choix de l'IA (`combat/`). Pur. */
export function battementFoes(attacker: Combatant, battle: BattleState, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  return battle.combatants.filter((c) => battementEligible(attacker, c, cat));
}

/** Adversaires ÉLIGIBLES au Distraire de `mover`, à la portée de son Talent quand il en a une (`DistraireDuTalent.portee`,
 *  en mètres de `scene`) — SOURCE UNIQUE : gate de la hotbar, défaut de l'ouverture, picker de la modale, IA. LDB 10 l.362 ;
 *  AA 86 l.51 ; CRB 021 l.199. Pur. */
export function distraireFoes(scene: Scene | null, mover: Combatant, battle: BattleState, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  const portee = distraireDe(mover, cat)?.range;
  return battle.combatants.filter((c) => distraireEligible(mover, c, cat) && !!c.pos
    && (portee === undefined || distanceDeContact(scene, mover, c, cat) * sceneMetresPerTile(scene) <= portee));
}

/** Adversaires ÉLIGIBLES au désarmement de `c` : Engagés, pas de Taille supérieure, une arme tenue à perdre, celle du
 *  mode de touche que `c` arme (`armeDeLaParadeOuDeLaMain`), sinon celle de l'action (`armeADesarmer`) — SOURCE UNIQUE :
 *  gate `adversaire-a-desarmer`, candidats de `tenterDeDesarmer`, IA. LDB 10 l.304 ; CRB 021 l.195 ; CRB 115 l.204-215. Pur. */
export function adversairesADesarmer(c: Combatant, combatants: readonly Combatant[], resolveTrapping: TrappingResolver, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  const armeAPerdre = armeLeModeDeTouche(c, 'desarmement', cat)
    ? (f: Combatant) => armeDeLaParadeOuDeLaMain(f, undefined, resolveTrapping, cat)
    : (f: Combatant) => armeADesarmer(f, resolveTrapping, cat);
  return engagesDe(c, combatants, cat).filter((f) =>
    campOf(f) !== campOf(c) && sizeGap(f.size, c.size, cat) <= 0 && !!armeAPerdre(f));
}

/** Les alliés au contact de `c` (`alliesAuContactParmi`) qui portent comme lui le Talent qui transmet le Momentum au rang
 *  (`transmetLElanAuRang`) ; aucun quand `c` ne le porte pas. CRB 021 l.228 ; #6163 (lecture maison : « shoulder to
 *  shoulder » lu au contact) */
export function alliesDuRang(scene: Scene | null, battle: BattleState, c: Combatant, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  if (!transmetLElanAuRang(c, cat)) return [];
  return alliesAuContactParmi(scene, battle.combatants, c, cat).filter((a) => transmetLElanAuRang(a, cat));
}

/** L'étape du Test de Corps à corps, non opposé, du Battement de `attacker` contre `foe`. LDB 10 l.103 ; AA 86 l.17 ;
 *  LDB 14 l.213 ; LDB 16 l.90 */
function etapeDeBattement(get: Get, attacker: Combatant, foe: Combatant): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  return monoStep({
    id: idDansLaSequence(get, 'battement'), kind: 'battement', label: t('fenetre.battement'), actor: attacker,
    ...testDeCombatBrut(attacker, 'melee', undefined, cat), cadreDuTest: { action: 'battement' }, difficulty: DIFFICULTE_PAR_DEFAUT,
    stake: stakeRef('flux', 'battement-test', undefined, cat),
    meta: { source: entiteDAction('battement'), adversaire: foe.id },
    annulable: {},
  }, cat);
}

/** Ouvre le Battement de `attacker` parmi les adversaires `candidats` (`battementFoes`) : l'étape de son Test contre le
 *  seul, sinon celle du choix de l'adversaire, le premier par défaut. LDB 10 l.103 ; AA 86 l.17 */
export function startBattement(get: Get, set: SetFn, attacker: Combatant, candidats: readonly Combatant[]): void {
  const [premier] = candidats;
  if (!premier) return;
  if (candidats.length > 1) return openChoice(get, set, {
    title: t('fenetre.battement'), purpose: 'test', id: idDansLaSequence(get, 'adversaireDuBattement'), kind: 'adversaireDuBattement', label: t('fenetre.battement'), actorId: attacker.id,
    options: candidats.map((c) => ({ key: c.id, label: nomDe(c) })), defaultChoice: premier.id,
    meta: { source: entiteDAction('battement') }, annulable: {},
  });
  const step = etapeDeBattement(get, attacker, premier);
  if (step) ouvrirLEtape(get, set, step, t('fenetre.battement'));
}

/** L'étape du Test opposé de Distraire de `mover` contre `foe` : ses Tests du Talent en voies (`testsDuDistraire`), contre
 *  le Test `contre` de `foe`, figé à la construction. LDB 10 l.360, l.362 ; CRB 021 l.199 ; LDB 12 l.160 */
function etapeDeDistraire(get: Get, mover: Combatant, foe: Combatant): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const sujet: TestDesigne = { skill: structuredClone(garanti(distraireDe(mover, cat), mover.id, 'Talent du Distraire').contre) }; // #2097
  const aT = rollFrozenOpposedAttacker(foe, sujet, 'intermediaire', conditionsTenues(get()), cat);
  return monoStep({
    id: idDansLaSequence(get, 'distraire'), kind: 'distraire', label: t('fenetre.distraire'),
    groupe: { membres: [mover] }, test: testsDuDistraire(mover, cat).map((skill) => ({ test: { skill: structuredClone(skill) } })), cadreDuTest: { action: 'distraire' }, difficulty: 'intermediaire',
    stake: stakeRef('flux', 'distraire-test', undefined, cat),
    meta: { source: entiteDAction('distraire'), opposed: { aT, attackerId: foe.id, attackerName: nomDe(foe), test: sujet, difficulty: 'intermediaire', defenderMustWin: true, issueDuFige: true } },
    annulable: {},
  }, cat);
}

/** Ouvre le Distraire de `mover` parmi les adversaires `candidats` (`distraireFoes`) : l'étape de son Test contre le seul,
 *  sinon celle du choix de l'adversaire, le premier par défaut. LDB 10 l.362 ; CRB 021 l.199 */
export function startDistraire(get: Get, set: SetFn, mover: Combatant, candidats: readonly Combatant[]): void {
  const [premier] = candidats;
  if (!premier) return;
  if (candidats.length > 1) return openChoice(get, set, {
    title: t('fenetre.distraire'), purpose: 'test', id: idDansLaSequence(get, 'adversaireADistraire'), kind: 'adversaireADistraire', label: t('fenetre.distraire'), actorId: mover.id,
    options: candidats.map((c) => ({ key: c.id, label: nomDe(c) })), defaultChoice: premier.id,
    meta: { source: entiteDAction('distraire') }, annulable: {},
  });
  const step = etapeDeDistraire(get, mover, premier);
  if (step) ouvrirLEtape(get, set, step, t('fenetre.distraire'));
}

/** L'étape du Test opposé de Corps à corps du Désarmer de `mover` contre `foe` : le Corps à corps de `foe`
 *  figé à la construction, que `mover` doit remporter. LDB 10 l.304 ; LDB 12 l.160 */
function etapeDuDesarmer(get: Get, mover: Combatant, foe: Combatant): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const { teste, ligne } = testDeCombatBrut(mover, 'melee', armeDeMainPrincipale(mover, cat), cat);
  const tenue = armeADesarmer(foe, objetDuNarratif(get().campaignNarratif, cat), cat);
  const adverse = testDeCombatBrut(foe, 'melee', tenue?.type === 'melee' ? tenue : armeDeMainPrincipale(foe, cat), cat);
  const aT = rollFrozenOpposedAttacker(foe, adverse.teste, DIFFICULTE_PAR_DEFAUT, conditionsTenues(get()), cat, adverse.ligne);
  return monoStep({
    id: idDansLaSequence(get, 'desarmer'), kind: 'desarmer', label: t('fenetre.desarmer'), actor: mover,
    ligne, teste, cadreDuTest: { action: 'desarmer' }, difficulty: DIFFICULTE_PAR_DEFAUT,
    stake: stakeRef('flux', 'desarmer-test', undefined, cat),
    meta: { source: entiteDAction('desarmer'), opposed: { aT, attackerId: foe.id, attackerName: nomDe(foe), test: adverse.teste, difficulty: DIFFICULTE_PAR_DEFAUT, defenderMustWin: true, issueDuFige: true } },
    annulable: {},
  }, cat);
}

/** Ouvre le Désarmer de `mover` parmi les adversaires `candidats` (`adversairesADesarmer`) : l'étape de son Test contre le
 *  seul, sinon celle du choix de l'adversaire, le premier par défaut. LDB 10 l.304 */
export function startDesarmer(get: Get, set: SetFn, mover: Combatant, candidats: readonly Combatant[]): void {
  const [premier] = candidats;
  if (!premier) return;
  if (candidats.length > 1) return openChoice(get, set, {
    title: t('fenetre.desarmer'), purpose: 'test', id: idDansLaSequence(get, 'adversaireADesarmer'), kind: 'adversaireADesarmer', label: t('fenetre.desarmer'), actorId: mover.id,
    options: candidats.map((c) => ({ key: c.id, label: nomDe(c) })), defaultChoice: premier.id,
    meta: { source: entiteDAction('desarmer') }, annulable: {},
  });
  const step = etapeDuDesarmer(get, mover, premier);
  if (step) ouvrirLEtape(get, set, step, t('fenetre.desarmer'));
}

const INTIMIDATION: TestDesigne = { skill: { id: 'intimidation' } };
const CALME: TestDesigne = { skill: { id: 'calme' } };
const COMMANDEMENT: TestDesigne = { skill: { id: 'commandement' } };
const FORCE_MENTALE: TestDesigne = { characteristic: 'force-mentale' };
const DRESSAGE = 'dressage';
/** La clé de choix d'Intimider qui désigne la bande `camp` en entier. */
const CLE_DE_BANDE = 'bande:';

/** Les adversaires de `mover` en vue qui peuvent tenter le Calme du Test opposé (`peutTenter`) : ceux qu'Intimider peut
 *  viser. CRB 037 l.33 ; LDB 09 l.273 */
export function adversairesAIntimider(battle: BattleState, scene: Scene | null, voile: VoileDeVue, mover: Combatant, cat: Catalogue): Combatant[] {
  if (!scene) return [];
  return [...sourcesEnVue(battle, scene, voile, mover, (s) => campOf(s) !== campOf(mover) && campOf(s) !== 'neutre' && peutTenter(s, CALME, cat), cat)];
}

/** L'opposant du Test d'Intimider le groupe `cibles` de la bande `camp` : son chef s'il la mène bien, debout, ni Brisé ni
 *  Inconscient, avec des Augmentations en Commandement, au Commandement ; sinon le plus faible Calme du groupe. CRB 037 l.35-37 ; A50 de #6165 */
function opposantDuGroupe(get: Get, camp: Camp, cibles: readonly Combatant[]): { opposant: Combatant; test: TestDesigne } {
  const { battle, catalogue: cat } = get();
  const aptes = membresDe(garanti(battle, camp, 'combat d’Intimider'), camp).filter((c) => !isOutOfAction(c, cat) && !stacks(c, COND.brise, cat));
  const chef = chefDe(get(), camp, aptes);
  if (chef && hasSkillAdvance(chef, COMMANDEMENT.skill!, cat)) return { opposant: chef, test: COMMANDEMENT };
  return { opposant: garanti(membreAuTest(cibles, CALME, 'plusFaible', cat), camp, 'groupe d’Intimider'), test: CALME };
}

/** L'intimidation que l'opposant tenu par un siège doit encore opposer (genre `defenseDIntimidation`), portée par son étape : son
 *  meneur, son action, ses cibles, son Test et la Difficulté de celui-ci. */
export interface IntimidationEngagee {
  mover: string;
  action: IdDIntimidation;
  cibles: string[];
  test: TestDesigne;
  difficulty: Difficulty;
  stake: StakeRef;
}

/** L'étape qui ouvre l'intimidation `engagee` de `mover`, opposée par `opposition` : le Test de l'opposant dans sa fenêtre
 *  quand un siège le tient, sinon celui de l'intimidateur contre le jet figé de l'opposant. LDB 09 l.204, l.217, l.273 ;
 *  CRB 037 l.33-37 ; HEPG 17 l.21, l.38 */
function etapeDIntimider(get: Get, mover: Combatant, engagee: Omit<IntimidationEngagee, 'mover'>, opposition: { opposant: Combatant; test: TestDesigne }): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const { opposant } = opposition;
  const regle = garanti(entreeDe('actions', engagee.action, cat)?.rule, engagee.action, 'règle de l’action');
  const oppose = {
    ...opposition.test,
    ...(entreeDe('regles', regle.id, cat)?.peurInfligee ? { contexte: 'psych' as const, psych: PSY.peur } : {}),
    ...contexteDeQuiSOppose(engagee.test, cat, mover, opposant), adversaire: mover, vsGroups: groupesDe(mover, cat),
  };
  // La valeur du Chef de guerre de l'opposant y est fondue : l'effet d'Intimider est la Peur. CRB 021 l.720 ; A55 de #6165
  const ligne = valeurDuChefDeGuerre(get().scene, get().battle?.combatants ?? [], { actor: opposant, test: oppose, difficulty: DIFFICULTE_PAR_DEFAUT }, PSY.peur, cat);
  if (!tenuParUnHumain(get(), opposant.id)) return etapeDeLIntimidateur(get, mover, engagee, opposition, rollFrozenOpposedAttacker(opposant, oppose, DIFFICULTE_PAR_DEFAUT, conditionsTenues(get()), cat, ligne));
  return monoStep({
    id: idDansLaSequence(get, 'defenseDIntimidation'), kind: 'defenseDIntimidation', label: titreDeLIntimidation(engagee.action, cat), actor: opposant,
    ligne: { ...ligne, test: oppose, whenHolds: conditionsTenues(get()) }, difficulty: DIFFICULTE_PAR_DEFAUT, contexte: oppose.contexte,
    stake: engagee.stake,
    meta: { source: entiteDAction(engagee.action), intimidation: { ...engagee, mover: mover.id } },
  }, cat);
}

/** L'étape du Test de l'intimidateur `mover` contre le jet posé `aT` de l'opposant. */
function etapeDeLIntimidateur(get: Get, mover: Combatant, { action, cibles, test, difficulty, stake }: Omit<IntimidationEngagee, 'mover'>, { opposant, test: oppose }: { opposant: Combatant; test: TestDesigne }, aT: TestResult): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  return monoStep({
    id: idDansLaSequence(get, 'intimider'), kind: 'intimider', label: titreDeLIntimidation(action, cat), actor: mover,
    ligne: { test: { ...test, adversaire: opposant } }, difficulty,
    stake,
    meta: {
      source: entiteDAction(action), cibles,
      opposed: { aT, attackerId: opposant.id, attackerName: nomDe(opposant), test: oppose, difficulty: DIFFICULTE_PAR_DEFAUT, defenderMustWin: true, issueDuFige: true },
    },
    ...(tenuParUnHumain(get(), opposant.id) ? {} : { annulable: {} }),
  }, cat);
}

/** Ce que déclare chaque action d'intimidation : les clés de ses cibles offertes, et l'étape de la clé choisie. */
interface Intimidation {
  options: (get: Get, mover: Combatant) => { key: string; label: PlayerText }[];
  etape: (get: Get, mover: Combatant, cle: string) => BuiltCascadeStep | undefined;
  /** Combien de ses cibles, dans leur ordre, une réussite de `dr` DR touche au plus ; absent, toutes. */
  plafond?: (mover: Combatant, dr: number, cat: Catalogue) => number;
}

/** Le titre des fenêtres de l'action d'intimidation `action` : son libellé. */
const titreDeLIntimidation = (action: IdDIntimidation, cat: Catalogue): PlayerText => dataLabel(garanti(entreeDe('actions', action, cat), action, 'action d’intimidation').label);

/** L'enjeu du Test de l'action d'intimidation `action` : la règle qu'elle joue (`rule`). */
const enjeuDeLaRegle = (action: IdDIntimidation, cat: Catalogue): DerivedStake => derivedStake({ kind: 'regle', id: garanti(entreeDe('actions', action, cat)?.rule, action, 'règle de l’action').id }, cat);

/** `foe` d'abord, puis les autres `foes` du plus proche au plus loin de `mover` : l'ordre où un Test à plusieurs cibles les
 *  touche (maison de l'action). LDB 09 l.217, l.273 */
function leChoisiPuisLesPlusProches(get: Get, mover: Combatant, foe: Combatant, foes: readonly Combatant[]): Combatant[] {
  const echelle = echelleDe(get().scene), depuis = garanti(mover.pos, mover.id, 'case de l’auteur');
  return [foe, ...foes.filter((c) => c !== foe && c.pos).sort((a, b) => distanceEntre(echelle, depuis, a.pos!) - distanceEntre(echelle, depuis, b.pos!))];
}

/** L'étape de l'Intimidation que désigne la clé `cle` : sous `commandementDuLDB`, l'adversaire en vue `cle`, puis les autres
 *  du plus proche au plus loin, contre le meilleur Calme d'entre eux (LDB 09 l.273 ; maison de l'action) ; sinon cet
 *  adversaire seul, contre son Calme, ou la bande `bande:<camp>` en vue, Difficile (CRB 037 l.33-37). */
function etapeDeLaCle(get: Get, mover: Combatant, cle: string): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const enjeu = stakeRef('flux', 'intimider-test', undefined, cat);
  const foes = get().battle ? adversairesAIntimider(get().battle!, get().scene, voileDuLieu(get(), mover), mover, cat) : [];
  if (!cle.startsWith(CLE_DE_BANDE)) {
    const foe = foes.find((c) => c.id === cle);
    if (!foe) return undefined;
    const seul = { action: 'intimider', test: INTIMIDATION, difficulty: DIFFICULTE_PAR_DEFAUT, stake: enjeu } as const;
    if (!regleDElanJoue('commandementDuLDB', cat)) return etapeDIntimider(get, mover, { ...seul, cibles: [foe.id] }, { opposant: foe, test: CALME });
    const cibles = leChoisiPuisLesPlusProches(get, mover, foe, foes);
    return etapeDIntimider(get, mover, { ...seul, cibles: cibles.map((c) => c.id) }, { opposant: garanti(membreAuTest(cibles, CALME, 'meilleur', cat), mover.id, 'cibles d’Intimider'), test: CALME });
  }
  const camp = cle.slice(CLE_DE_BANDE.length) as Camp;
  const bande = foes.filter((c) => campOf(c) === camp);
  return etapeDIntimider(get, mover, { action: 'intimider', cibles: bande.map((c) => c.id), test: INTIMIDATION, difficulty: 'difficile', stake: enjeu }, opposantDuGroupe(get, camp, bande));
}

/** La Spécialisation de Dressage de l'animal `c` que `mover` possède, absente sinon. LDB 09 l.200-204 */
export function dressageContre(mover: Combatant, c: Combatant, cat: Catalogue): string | undefined {
  const spec = profilDuPorteur(c.porteurDeFiche, cat)?.specialisationDeDressage;
  return spec !== undefined && possesses(mover, { id: DRESSAGE, spec }, cat) ? spec : undefined;
}

/** Les adversaires de `mover` en vue qu'il peut dresser : un animal d'une Spécialisation de Dressage qu'il possède, que la
 *  Peur de son Dresser ne tient pas déjà. LDB 09 l.204 ; maison de l'action */
export function animauxADresser(battle: BattleState, scene: Scene | null, voile: VoileDeVue, mover: Combatant, cat: Catalogue): Combatant[] {
  if (!scene) return [];
  return [...sourcesEnVue(battle, scene, voile, mover, (s) => campOf(s) !== campOf(mover) && campOf(s) !== 'neutre' && !fearsBy(s, mover, 'dresser') && dressageContre(mover, s, cat) !== undefined, cat)];
}

/** Les animaux (`estUnAnimal`) adverses de `mover` en vue, qui peuvent opposer leur Force Mentale (`peutTenter`).
 *  LDB 09 l.217-219 */
export function animauxAdversesEnVue(battle: BattleState, scene: Scene | null, voile: VoileDeVue, mover: Combatant, cat: Catalogue): Combatant[] {
  if (!scene) return [];
  return [...sourcesEnVue(battle, scene, voile, mover, (s) => campOf(s) !== campOf(mover) && campOf(s) !== 'neutre' && estUnAnimal(s, cat) && peutTenter(s, FORCE_MENTALE, cat), cat)];
}

/** Ceux d'entre eux que `mover` peut influencer : ceux qu'il n'a pas déjà détournés de lui (`detourneDe`). LDB 09 l.217-219 */
export const animauxAInfluencer = (battle: BattleState, scene: Scene | null, voile: VoileDeVue, mover: Combatant, cat: Catalogue): Combatant[] =>
  animauxAdversesEnVue(battle, scene, voile, mover, cat).filter((c) => !detourneDe(c, mover, battle.combatants, cat));

/** Les adversaires de `mover` en vue et à portée de sa voix, sensibles à son Charme (`sensibleAuCharme`), de la plus faible
 *  Force Mentale à la plus forte, le plus proche d'abord à égalité. LDB 09 l.91, l.101-105 */
export function adversairesSensibles(battle: BattleState | null, scene: Scene | null, voile: VoileDeVue, mover: Combatant, cat: Catalogue): Combatant[] {
  if (!battle || !scene) return [];
  const distance = (c: Combatant) => distanceEntre(echelleDe(scene), mover.pos!, c.pos!); // `withinVoice` : l'un et l'autre placés
  const fm = (c: Combatant) => effectiveChar(c, 'force-mentale', cat);
  return [...sourcesEnVue(battle, scene, voile, mover, (s) => campOf(s) !== 'neutre' && withinVoice(scene, mover, s) && sensibleAuCharme(mover, s, cat), cat)]
    .sort((a, b) => fm(a) - fm(b) || distance(a) - distance(b));
}

/** Ceux d'entre eux qu'il n'a pas déjà détournés de lui (`detourneDe`). LDB 09 l.108 */
export const sensiblesACharmer = (battle: BattleState | null, scene: Scene | null, voile: VoileDeVue, mover: Combatant, cat: Catalogue): Combatant[] =>
  adversairesSensibles(battle, scene, voile, mover, cat).filter((c) => !detourneDe(c, mover, battle!.combatants, cat));

/** Les actions d'intimidation, par leur id (`IdDIntimidation`). LDB 09 l.101-108, l.204, l.217-219, l.273 ; CRB 037 l.31-37 */
const INTIMIDATIONS: Readonly<Partial<Record<IdDIntimidation, Intimidation>>> = {
  intimider: {
    // Sous `commandementDuCRB`, les bandes d'au moins deux en vue. CRB 037 l.35
    options: (get, mover) => {
      const cat = get().catalogue;
      const foes = get().battle ? adversairesAIntimider(get().battle!, get().scene, voileDuLieu(get(), mover), mover, cat) : [];
      const bandes = regleDElanJoue('commandementDuCRB', cat) ? [...new Set(foes.map(campOf))].filter((camp) => foes.filter((c) => campOf(c) === camp).length > 1) : [];
      return [
        ...foes.map((c) => ({ key: c.id, label: nomDe(c) })),
        ...bandes.map((camp) => ({ key: `${CLE_DE_BANDE}${camp}`, label: t('fenetre.intimiderLaBande', { n: foes.filter((c) => campOf(c) === camp).length }) })),
      ];
    },
    etape: etapeDeLaCle,
    plafond: (mover, dr, cat) => (regleDElanJoue('commandementDuLDB', cat) ? bonusDe(mover, 'force', undefined, cat) + dr : Infinity),
  },
  // Un Test opposé de Dressage, à la Spécialisation de l'animal, contre sa Force Mentale. LDB 09 l.204
  dresser: {
    options: (get, mover) => (get().battle ? animauxADresser(get().battle!, get().scene, voileDuLieu(get(), mover), mover, get().catalogue) : []).map((c) => ({ key: c.id, label: nomDe(c) })),
    etape: (get, mover, cle) => {
      const cat = get().catalogue;
      const animal = (get().battle ? animauxADresser(get().battle!, get().scene, voileDuLieu(get(), mover), mover, cat) : []).find((c) => c.id === cle);
      if (!animal) return undefined;
      return etapeDIntimider(get, mover, { action: 'dresser', cibles: [animal.id], test: { skill: { id: DRESSAGE, spec: dressageContre(mover, animal, cat) } }, difficulty: DIFFICULTE_PAR_DEFAUT, stake: enjeuDeLaRegle('dresser', cat) }, { opposant: animal, test: FORCE_MENTALE });
    },
  },
  // Un seul Test opposé, contre la meilleure Force Mentale des animaux en vue. LDB 09 l.217-219
  'emprise-sur-les-animaux': {
    options: (get, mover) => (get().battle ? animauxAInfluencer(get().battle!, get().scene, voileDuLieu(get(), mover), mover, get().catalogue) : []).map((c) => ({ key: c.id, label: nomDe(c) })),
    etape: (get, mover, cle) => {
      const cat = get().catalogue;
      const animaux = get().battle ? animauxAInfluencer(get().battle!, get().scene, voileDuLieu(get(), mover), mover, cat) : [];
      const choisi = animaux.find((c) => c.id === cle);
      if (!choisi) return undefined;
      const cibles = leChoisiPuisLesPlusProches(get, mover, choisi, animaux);
      return etapeDIntimider(get, mover, {
        action: 'emprise-sur-les-animaux', cibles: cibles.map((c) => c.id), test: { skill: { id: 'emprise-sur-les-animaux' } }, difficulty: DIFFICULTE_PAR_DEFAUT,
        stake: enjeuDeLaRegle('emprise-sur-les-animaux', cat),
      }, { opposant: garanti(membreAuTest(cibles, FORCE_MENTALE, 'meilleur', cat), mover.id, 'cibles de l’Emprise'), test: FORCE_MENTALE });
    },
    plafond: (mover, dr, cat) => bonusDe(mover, 'force-mentale', undefined, cat) + dr,
  },
  // Un seul Test opposé, contre le Calme le plus proche de la moyenne des sensibles. LDB 09 l.91-93, l.101-108
  charmer: {
    options: (get, mover) => sensiblesACharmer(get().battle, get().scene, voileDuLieu(get(), mover), mover, get().catalogue).slice(0, 1).map((c) => ({ key: c.id, label: nomDe(c) })),
    etape: (get, mover, cle) => {
      const cat = get().catalogue;
      const cibles = sensiblesACharmer(get().battle, get().scene, voileDuLieu(get(), mover), mover, cat);
      if (!cibles.some((c) => c.id === cle)) return undefined;
      return etapeDIntimider(get, mover, {
        action: 'charmer', cibles: ceuxQuiEntendent(get, mover, cibles).map((c) => c.id), test: { skill: { id: 'charme' } }, difficulty: DIFFICULTE_PAR_DEFAUT, stake: enjeuDeLaRegle('charmer', cat),
      }, { opposant: garanti(membreAuTest(cibles, CALME, 'moyen', cat), mover.id, 'cibles du Charme'), test: CALME });
    },
    plafond: auditoireGagne,
  },
};

/** Parmi les `visees` de l'action `action` de `mover`, dans leur ordre, celles que touche sa réussite de `dr` DR
 *  (`Intimidation.plafond`). LDB 09 l.105, l.217, l.273 */
export function ciblesGagnees(action: IdDIntimidation, visees: Combatant[], mover: Combatant, dr: number, cat: Catalogue): Combatant[] {
  const { plafond } = garanti(INTIMIDATIONS[action], action, 'action d’intimidation');
  return plafond ? visees.slice(0, Math.max(0, plafond(mover, dr, cat))) : visees;
}

/** Ouvre l'action d'intimidation `action` de `mover` contre la cible de clé `cle`, sinon le choix parmi les cibles qu'elle
 *  offre, la première par défaut. LDB 09 l.204, l.273 ; CRB 037 l.31-37 */
export function startIntimider(get: Get, set: SetFn, mover: Combatant, action: IdDIntimidation, cle?: string): void {
  if (!influenceOuverte(mover, action)) return; // LDB 09 l.108, l.219
  const intimidation = garanti(INTIMIDATIONS[action], action, 'action d’intimidation');
  const titre = titreDeLIntimidation(action, get().catalogue);
  const options = intimidation.options(get, mover);
  const [premier] = options;
  if (!premier) return;
  if (!cle && options.length > 1) return openChoice(get, set, {
    title: titre, purpose: 'test', id: idDansLaSequence(get, 'cibleDIntimidation'), kind: 'cibleDIntimidation', label: titre, actorId: mover.id,
    options, defaultChoice: premier.key, meta: { source: entiteDAction(action) }, annulable: {},
  });
  const step = intimidation.etape(get, mover, cle ?? premier.key);
  if (step) ouvrirLEtape(get, set, step, titre);
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['defenseDeManoeuvre', 'adversaireADistraire', 'adversaireDuBattement', 'adversaireADesarmer', 'cibleDIntimidation', 'defenseDIntimidation'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    // LDB 10 l.362 ; CRB 021 l.199
    adversaireADistraire: (get, _set, step, mover) => {
      const foe = mover && step.chosen !== undefined ? inBattleId(get().battle, step.chosen) : undefined;
      const test = mover && foe && etapeDeDistraire(get, mover, foe);
      if (test) return { insert: [test] };
    },
    // LDB 10 l.304
    adversaireADesarmer: (get, _set, step, mover) => {
      const foe = mover && step.chosen !== undefined ? inBattleId(get().battle, step.chosen) : undefined;
      const test = mover && foe && etapeDuDesarmer(get, mover, foe);
      if (test) return { insert: [test] };
    },
    // CRB 037 l.31-37
    cibleDIntimidation: (get, _set, step, mover) => {
      const action = garanti(entreeDe('actions', garanti(step.meta?.source, step.id, 'action d’intimidation').id, get().catalogue), step.id, 'action d’intimidation').id;
      const test = mover && step.chosen !== undefined && garanti(INTIMIDATIONS[action], action, 'action d’intimidation').etape(get, mover, String(step.chosen));
      if (test) return { insert: [test] };
    },
    // LDB 09 l.204, l.217, l.273 ; CRB 037 l.33-37 ; HEPG 17 l.38
    defenseDIntimidation: (get, _set, step, opposant) => {
      const engagee = garanti(step.meta?.intimidation, step.id, 'intimidation engagée');
      const mover = inBattleId(get().battle, engagee.mover);
      if (!opposant || !mover || !estJete(step.result) || !('teste' in step) || !step.teste || 'puissance' in step.teste) return;
      const test = etapeDeLIntimidateur(get, mover, engagee, { opposant, test: step.teste }, jetDeLOpposition(step, step.result, get().catalogue));
      if (test) return { insert: [test] };
    },
    // LDB 10 l.103 ; AA 86 l.17
    adversaireDuBattement: (get, _set, step, attacker) => {
      const foe = attacker && step.chosen !== undefined ? inBattleId(get().battle, step.chosen) : undefined;
      const test = attacker && foe && etapeDeBattement(get, attacker, foe);
      if (test) return { insert: [test] };
    },
    /** Applier de l'étape `defenseDeManoeuvre` (héros influençable) — SOURCE UNIQUE de la conséquence : le jet du
     *  défenseur est déjà résolu par `FLOWS.cascade` (`meta.opposed` → `resolveOpposed(défenseur, aT)`), on lit
     *  son issue. RÉSISTE (`result.success`) → aucun effet ; sinon l'attaquant l'emporte → marge nette (DR net +
     *  Avantage variable) → effets via `applyManeuverEffects` (le MÊME que le chemin silencieux). Le Critique se
     *  FOLDE dans la MÊME cascade (les ops de Dégâts poussent une révélation → `pushReveal` l'append). */
    defenseDeManoeuvre: (get, set, step, hero) => {
      if (!hero || !estJete(step.result)) return;
      const md = step.meta?.defenseDeManoeuvre;
      if (!md || !step.meta?.opposed) return;
      const attacker = inBattleId(get().battle, md.attackerId);
      const def = md.def;
      if (!attacker) return;
      const syncManeuver = () => {
        set(touchActors(get()));
        bus.emit(EVT.SCENE_DIRTY);
      };
      // `FLOWS.cascade` opposé : `success` = le DÉFENSEUR RÉSISTE (l'attaquant ne l'emporte pas) → aucun effet.
      if (step.result.success) {
        esquiver(attacker, def, hero);
        const applique = reagirALaManoeuvre(get, set, attacker, def, hero);
        syncManeuver();
        return { applique };
      }
      // L'attaquant l'emporte : l'opposition de l'étape (`oppositionDeLEtape`) donne la MARGE NETTE (RAW Regard :
      // +1 DR/Avantage variable), puis on applique les effets.
      const opp = garanti(oppositionDeLEtape(step, step.result), step.id, 'opposition de la défense de manœuvre');
      const net = opp.netSL + (def.modeDAvantage === 'variable' ? md.spent : 0);
      const issues = { attaquant: issueDeTest(opp.attacker, { gagne: true, net }, get().catalogue), cible: issueDeTest(opp.defender, { gagne: false, net: -net }, get().catalogue) };
      emitCoupDeManoeuvre(attacker, def, hero, true);
      const journal = appliquerLaManoeuvreSurCible(get, set, toucheDeManoeuvre(attacker, def, hero, md.indice, md.projectile, issues, get().catalogue));
      syncManeuver();
      return { applique: journal };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: {
    acheverLaManoeuvre: (get, set, { touche, avant }) => {
      const attacker = inBattleId(get().battle, touche.attackerId);
      const tgt = inBattleId(get().battle, touche.targetId);
      if (!attacker || !tgt) { journaliser(get, set, [entreeDeConsequencePerdue({ libelle: dataLabel(touche.def.label) }, 'cible')], 'information'); return; }
      journaliser(get, set, acheverLaManoeuvre(get, set, attacker, touche, tgt, avant), 'attaque', { actorId: attacker.id, extra: drainPendingLog(get, set) });
      set(touchActors(get()));
      bus.emit(EVT.SCENE_DIRTY);
    },
  },
} satisfies FragmentDeTables;
