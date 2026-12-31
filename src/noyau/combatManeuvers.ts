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
import { ceuxQuiEntendent } from './combat/voixDansLeBruit';
import { groupesDe } from '../engine/groups';
import { traitsPortes } from '../engine/talentsPossedes';
import { campOf, type Camp } from '../engine/relations';
import type { Get, Set as SetFn } from './flowTypes';
import type { BattleState } from './etatDeBataille';
import { Combatant, DIFFICULTE_PAR_DEFAUT, type EffectSource, CHAR_LABELS } from '../engine/types';
import { regleDElanJoue } from '../engine/elan';
import { sansEsquive } from '../engine/jambes';
import { nomDe } from '../engine/nom';
import { routeVers } from './conduiteDeCoque';
import { bordQuiSepare, motifDeSeparation, posteDeLaBataille, vehiculeDeBord } from './monde/shipPostes';
import { contexteDeQuiSOppose } from '../engine/decisionDuTest';
import { rollFrozenOpposedAttacker } from './combat/jetDuTestDeclenche';
import { gacherLaVisee } from './visee';
import { comptePorteursDeSuite } from './effets/suites';
import { drainPendingLog } from './effets/journal';
import { conditionsTenues } from './soldeDuJet';
import { entiteDAction, evDuGeste, journaliser } from './combatLog';
import {
  type DefenseMode,
  type ModeDeDefenseArmee,
  type SubstitutionJetee,
  substitutionJetee,
  defenseValue,
  defenseBaseValue,
  attackTestOf,
  defenseTestOf,
  combatValue,
} from '../engine/modeDeCombat';
import { esquiveSeule } from '../engine/toucheResolue';
import { DEFENSE_LABEL, lignesDuRound } from '../engine/modificateursDAttaque';
import { freeAttackWeapon } from '../engine/combat';
import { defenseDuVehicule } from '../engine/coque';
import { isInanimate, peutLancerLeTest, vivante } from '../engine/structures';
import { estJete, type TestResult, ECHEC_SANS_JET } from '../engine/tests';
import { issueDeTest } from '../engine/issueDeTest';
import { effectiveChar, bonus, bonusDe } from '../engine/characteristics';
import { effectiveSkillCharKey, membreAuTest, testValue, possesses, peutTenter, type TestDesigne } from '../engine/skills';
import { isOutOfAction } from '../engine/poseDesEtats';
import { peutPrendrePourCible } from '../engine/conditions';
import { cannotDefend } from '../engine/porteeDUnTest';
import type { Possession } from '../engine/possession';
import { PSY } from '../engine/psych/registry';
import { attaqueDeCle, creatureAttacks, type CreatureAttack, type ManoeuvreComposee } from '../engine/creatureAttacks';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import {
  degatsDuProjectileContre,
  drDuSortContre,
  sousLeNiContre,
  entreeDIncantation,
  type IncantationDuProjectile,
  sousLaResistance,
} from '../engine/testDeMagie';
import { combatStakeRef, derivedStake, stakeRef, type DerivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { jetDeLOpposition, oppositionDeLEtape } from './jetDeLEtape';
import { tenuParUnHumain } from './sieges';
import { idDansLaSequence, jouerLaSequence, monoStep, openChoice, openSequence, ouvrirLEtape } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import { maxBy } from '../engine/pick';
import { garanti } from '../lib/garanti';
import { designeGaranti, rollLine } from './ligneDeJet';
import { defenseSurfaced } from './netOwnership';
import { corpsDuCouple, inBattleId } from './monde/combatants';
import { sourcesEnVue } from './monde/porteurs';
import { touchActors } from './combatOrParty';
import type { DefenseDue } from './pendings/defense';
import type { ToucheDeManoeuvre } from './pendings/suiteDuCoup';
import { effectiveSize } from '../engine/size';
import { feinteDe } from '../engine/combatFeatures/dispatch';
import { type RefDesignee } from '../data/schemas/grammaire/ref';

/** Op d'attaque gratuite (Frénésie/talent) — narrowing partagé. */
import {
  distanceDeContact,
  footprintN,
  footprintTiles,
  auContact,
} from './monde/footprint';
import { type Scene } from './monde/scene';
import type { IdDIntimidation } from './designations';
import type { PlayerText } from '../i18n/playerText';
import { profilDuPorteur } from '../engine/statblock';
import { combatSubstitute, fearsBy, caracteristiquesDeDefense } from '../engine/skillCombatApps';
import { valeurDuChefDeGuerre, withinVoice } from './monde/commandTeam';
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
import {
  cibleDegagee,
  makeLosMemo,
  pointDeVueDe,
  smokeZone,
  type VoileDeVue,
  trajetDuSouffle,
  distanceDeCombat,
} from './monde/lineOfSight';
import { FRIENDLY_FIRE_AVERSION } from './monde/pesees';
import { malDeLaFumee, malDeLaManoeuvre } from './monde/aiSpellValue';
import { chanceDeLOppose } from './monde/chanceDuTest';
import type { faitsDuLieu } from './faitsDuLieu';
import { clampZoneTiles, discTiles, entreeDeZone, sansLesVapeursChassees, type BattleZone, type PartDeZone } from './monde/zones';
import { detruireLesHordes } from './combat/vortex';
import type { LaissezPasser } from '../engine/actesReconnus';
import { applyTriggeredEffects, jouerLAgression, maneuverEffects } from './declenchement';
import { detourneDe, markAttacked } from '../engine/engagement';
import { estUnAnimal } from '../engine/healing';
import { acheterUneAttaque, campSpend, direAuJournal, spendableAdvantage } from './combat/advantagePool';
import { flowHasFreeAttack } from '../engine/marcheDuFlux';
import { spellEffectOps } from '../engine/flowCore';
import { bus, EVT } from './bus';
import { t } from '../i18n';
import { type FragmentDeTables, type PartDeTable } from './tablesPosees';
import { entreeDeConsequencePerdue, entreeDeSansObjet, type EntreeDuJournal } from '../engine/journal';
import {
  acheverLaManoeuvre,
  appliquerLaManoeuvreSurCible,
  type AttackOption,
  availableAttacks,
  cleDesFrappes,
  emitCoupDeManoeuvre,
  floatTag,
  type ManeuverDef,
  type ManeuverMeasure,
  reagirALaManoeuvre,
} from './effetsDeManoeuvre';
import {
  adversairesAIntimider,
  CALME,
  CLE_DE_BANDE,
  DRESSAGE,
  etapeDeBattement,
  etapeDeDistraire,
  etapeDuDesarmer,
  FORCE_MENTALE,
  INTIMIDATION,
  type IntimidationEngagee,
  opposantDuGroupe,
  sansLElanEngage,
  testDeCombatBrut,
} from './battement';

/** Résout l'`AttackOption` à exécuter/prévisualiser : l'attaque ARMÉE (`selectedAttack`, défaut 'arme',
 *  repli sur 'arme' si périmée). `undefined` = mode
 *  non-attaque (cast/heal/focus/…) ou aucune attaque abordable. SOURCE UNIQUE partagée par le clic (store)
 *  et le survol (targeting). */
export function selectedAttackOption(scene: Scene | null, active: Combatant, battle: BattleState, cat: Catalogue = catalogueDuProcessus()): AttackOption | undefined {
  if (battle.action !== null) return undefined; // l'attaque ne vit qu'en mode neutre (cast/heal/… = leurs propres modes)
  const opts = availableAttacks(scene, active, battle, cat);
  return opts.find((o) => o.id === battle.selectedAttack) ?? opts.find((o) => o.kind === 'arme');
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
  const manoeuvre: EffectSource = { kind: 'manoeuvre', id: def.id };
  // L'Avantage dépensé : réserve du camp en mode groupe, le combattant sinon ; une Attaque gratuite l'achète. AA 84 l.29-37 ;
  // CRB 037 l.21
  if (def.activation === 'free' && def.ciblage !== 'soi') { if (!acheterUneAttaque(get, set, attacker, spent, manoeuvre)) return false; }
  else direAuJournal(get, set, attacker, campSpend(get, attacker, spent), manoeuvre);
  let incantation = projectile;
  // Le geste s'écrit avant ses touches : sa ligne nomme la manœuvre, d'où naît sa vignette (`entiteDeLaLigne`).
  journaliser(get, set, [], 'information', { extra: [evDuGeste('attaque', { id: attacker.id, nom: nomDe(attacker) }, { verbe: 'joue', entite: manoeuvre })] });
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
 *  l'attaquant. LDB 16 l.135 */
function etapesDeDefense(
  attacker: Combatant, def: ManoeuvreComposee, defense: ReactionDeManoeuvre,
  { indice, atk, spent, projectile }: { indice: number; atk: TestResult; spent: number; projectile?: IncantationDuProjectile }, cibles: readonly Combatant[], cat: Catalogue, combatants: readonly Combatant[],
): BuiltCascadeStep[] {
  const label = dataLabel(def.label);
  const arme = creatureAttacks(traitsPortes(attacker, cat), cat).find((a) => a.def.id === def.id && !!def.subType);
  const test: TestDesigne = typeof def.stat === 'object' ? { skill: structuredClone(def.stat) } : attackTestOf(attacker, arme && freeAttackWeapon(arme, cat), def.stat === 'capacite-de-combat' ? 'melee' : 'distance', { cat });
  return cibles.flatMap((actor) => {
    const reaction = isOutOfAction(actor, cat) ? null : reactionDe(actor, defense, cat, combatants);
    return reaction ? monoStep({
      id: `maneuverDef-${actor.id}`, kind: 'defenseDeManoeuvre', actor, enDefense: true, label, rollLabel: reaction.libelle,
      teste: reaction.teste, difficulty: 'intermediaire', montee: rollLine({ actor, test: reaction.teste, difficulty: 'intermediaire', valeur: reaction.valeur, valeurEtrangere: true }, cat),
      stake: combatStakeRef('combat-manoeuvre-defense', { entryId: def.id, ...(def.enjeu ? { values: def.enjeu } : {}) }, cat),
      meta: {
        opposed: { aT: atk, attackerId: attacker.id, attackerName: nomDe(attacker), test, attackerLabel: label },
        defenseDeManoeuvre: { attackerId: attacker.id, def: structuredClone(def), indice, spent, ...(projectile ? { projectile: structuredClone(projectile) } : {}) },
      },
    }, cat) ?? [] : [];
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
