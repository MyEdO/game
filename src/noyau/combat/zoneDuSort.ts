import { echelleDesDeplacementsSubis } from '../../engine/trauma';
import { nomDe } from '../../engine/nom';
import { METRES_PAR_PIED } from '../../engine/coque';
import type { SansMarqueNonAffichable } from '../../i18n/playerText';
import type { Get, Set as SetFn } from '../flowTypes';
import type { CascadeStep } from '../pendings/cascade';
import type { LancerDuSort, SortJoue } from '../pendings/coup';
import type { DispersionDifferee } from '../pendings/cloture';
import type { Combatant, HitLocation, Weapon, EffectSource } from '../../engine/types';
import { t as tr } from '../../i18n';
import { DIR8_DELTA, DIR8_ORDER } from '../../geometry/dir8';
import type { FaitAccompli } from '../../engine/actesReconnus';
import { agressionDe, choixAverti, sortSEnPrendA } from '../infraction';
import { formeDeLaZdE, reprouve } from '../../engine/magic';
import type { FormeDeZdE } from '../../engine/magic';
import { slBonus, valeurSansTirage, valeurAuDR, quantiteParDR } from '../../engine/formule';
import type { DrsDuCtx } from '../../engine/formule';
import { evalCondition } from '../../engine/conditionsDuFlux';
import { spellOps, EMPTY_FLOW } from '../../engine/flowCore';
import { flowHasImpureOp, reecrireFlow, reecrireLesOps } from '../../engine/marcheDuFlux';
import type { Duration } from '../../engine/duration';
import { combatConditionCtx } from './flowEval';
import type { GameOp, OpPassive } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { domaineDuLancement } from '../../engine/grimoire';
import { isStructure } from '../../engine/structures';
import { acteursEnJeu } from '../monde/combatants';
import { campOf } from '../../engine/relations';
import { sourceDeLArme } from '../../engine/items/arme';
import type { DimensionAuDR } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { discTiles, inMapBounds, semisDeLaPart, casesDeLaZdE, zoneCovers, zoneSansEffetSur, surLaCarte, zoneTargets, poseurDeLaZone } from '../monde/zones';
import type { ImpactEnAttente, BattleZone, SolDeZone, PoseDeZone } from '../monde/zones';
import { collectionDuCatalogue, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Scene } from '../monde/scene';
import { echelleDe, estContinue } from '../../geometry/grid';
import { entrePoints } from '../monde/batiment/plan';
import { placerLeCouple } from '../monde/spawn';
import { mountOf } from '../mount';
import { trajetSubi } from '../monde/lineOfSight';
import { bordQuiSepare } from '../monde/shipPostes';
import { pushAway, sensDepuis } from '../monde/projection';
import type { Pt } from '../monde/path';
import { poseEn } from '../monde/poseDuCorps';
import { distanceEntre } from '../../engine/grid';
import type { DiceSpec } from '../../engine/dice';
import { bus, EVT } from '../bus';
import { moveEnv, occupants } from '../monde/combatGeometry';
import { applyZoneCrossings } from '../combatPlacement';
import { runCombatFlow } from './triggeredTest';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import { porteursDuDeplacement } from './tourPilote';
import { resolveSpell } from './arme';

export type ZoneAImpact = BattleZone & { id: string; impact: ImpactEnAttente };
export const zoneAImpact = (get: Get, zoneId: string): ZoneAImpact | undefined => get().battle?.zones?.find((z): z is ZoneAImpact => z.id === zoneId && !!z.impact);
/** Ceux que frappe, à son altitude, l'impact de `zone` tombé à `point`. LDB 48 l.149 ; LDB 85 l.437 */
export function frappesParLImpact(get: Get, { altitude, impact: { centre, forme } }: Pick<ZoneAImpact, 'altitude' | 'impact'>, point: Pt): Combatant[] {
  const { scene, battle, catalogue } = get();
  return occupants(scene, battle?.combatants ?? [], { centre: { ...point, altitude }, cases: casesDeLaZdE(forme, centre, point, centre.z, scene) }, catalogue);
}
export const memePoint = (a: Pt, b: Pt): boolean => a.x === b.x && a.y === b.y;

/** Ce que `caster` accomplirait en portant l'impact de `zone` à `point` sur `touches` ; rien à le laisser où il est. LDB 40 l.25-31 */
export const faitsDuGuidage = (get: Get, caster: Combatant, { impact: { centre, lancer } }: ZoneAImpact, point: Pt, touches: readonly Combatant[]): FaitAccompli[] =>
  (memePoint(point, centre) ? [] : touches.filter((c) => sortSEnPrendA(caster, c, lancer.spell, get().catalogue)).map(agressionDe));

/** Une issue de l'impact : la case la plus proche qui la donne, et qui elle frappe, par camp au regard du lanceur ; `reprouvee` :
 *  un dieu qui le tient la réprouve. */
interface IssueDImpact { point: Pt; adverses: Combatant[]; siens: Combatant[]; reprouvee: boolean }

/** Les issues que laisse à `caster` une aire à mettre à `cases` cases au plus de `centre`, qui y frappe `frappes` et y accomplit
 *  `faits`, hors de celles qu'une autre domine (tous ses adversaires sans plus des siens), jamais une réprouvée une permise ; la plus
 *  favorable au lanceur d'abord. CRB 071 l.239 ; LRCC 23 l.269 */
export function issuesDImpact(get: Get, caster: Combatant, centre: Pt, cases: number, frappes: (point: Pt) => Combatant[], faits: (point: Pt, touches: readonly Combatant[]) => FaitAccompli[] = () => []): IssueDImpact[] {
  const { scene, battle } = get();
  const parIssue = new Map<string, IssueDImpact>();
  const echelle = echelleDe(scene);
  // LDB 15 l.12
  const versChacun = estContinue(echelle) ? (battle?.combatants ?? []).flatMap(({ pos }) => (pos ? [{ ...centre, ...entrePoints(centre, pos, cases && cases / Math.max(cases, distanceEntre(echelle, centre, pos))) }] : [])) : [];
  const atteignables = [centre, ...[...discTiles(centre, cases, centre.z, echelle).flatMap(semisDeLaPart), ...versChacun].filter((p) => inMapBounds(scene?.dimensions, p))]
    .sort((a, b) => distanceEntre(echelle, centre, a) - distanceEntre(echelle, centre, b));
  for (const point of atteignables) {
    const touches = frappes(point).filter((c) => !bordQuiSepare(battle?.combatants ?? [], caster, c, get().catalogue));
    const cle = touches.map((t) => t.id).join(' ');
    if (!parIssue.has(cle)) parIssue.set(cle, { point, adverses: touches.filter((t) => campOf(t) !== campOf(caster)), siens: touches.filter((t) => campOf(t) === campOf(caster)), reprouvee: faits(point, touches).some((f) => reprouve(caster, f, get().catalogue)) });
  }
  const issues = [...parIssue.values()];
  const domine = (a: IssueDImpact, b: IssueDImpact): boolean => a !== b && (!a.reprouvee || b.reprouvee)
    && b.adverses.every((t) => a.adverses.includes(t)) && a.siens.every((t) => b.siens.includes(t));
  const solde = (i: IssueDImpact): number => i.adverses.length - i.siens.length;
  return issues.filter((x) => !issues.some((y) => domine(y, x))).sort((a, b) => solde(b) - solde(a));
}

export const cleDuPoint = (p: Pt): string => `${p.x},${p.y}`;
/** Le choix d'une des `issues`, chacune disant qui elle frappe et ce que `faits` y enfreignent, au défaut la première qu'aucun dieu ne
 *  réprouve. CRB 071 l.239 ; LDB 40 l.25-31 */
export function choixDUneIssue(get: Get, caster: Combatant, issues: readonly IssueDImpact[], faits: (point: Pt, touches: readonly Combatant[]) => FaitAccompli[] = () => []): { options: NonNullable<CascadeStep['options']>; defaultChoice?: string } {
  const doffice = cleDuPoint((issues.find((i) => !i.reprouvee) ?? issues[0]).point);
  const frappes = ({ adverses, siens }: IssueDImpact) => [...adverses, ...siens];
  return issues.reduce<{ options: NonNullable<CascadeStep['options']>; defaultChoice?: string }>((choix, i) =>
    choixAverti(get(), caster, choix, [cleDuPoint(i.point)], faits(i.point, frappes(i)), doffice, get().catalogue), {
    options: issues.map((i) => ({ key: cleDuPoint(i.point), label: frappes(i).length ? tr('step.pointDImpact.frapper', { noms: frappes(i).map(nomDe).join(', ') }) : tr('step.pointDImpact.personne') })),
    defaultChoice: doffice,
  });
}

/** Les ops `zone` du sort que lance `caster`, de ses feuilles `on: caster`, aux branches des `si` jugées sur lui et sur l'`issue` du lancer.
 *  TT 11 l.200 ; HCVM p.503 */
export const zonesDuSort = (spell: SortJoue, caster: Combatant, cat: Catalogue, { issue }: DrsDuCtx = {}): Extract<GameOp, { op: 'zone' }>[] => {
  const zonesDe = (flow: Flow | undefined) => spellOps(flow, 'caster').filter((o): o is Extract<GameOp, { op: 'zone' }> => o.op === 'zone');
  return zonesDe(spell.effects && reecrireFlow(spell.effects, (n) => (n.kind === 'si' && zonesDe(n).length
    ? (evalCondition(n.condition, combatConditionCtx(caster, { caster, catalogue: cat, issue }), cat) ? n.alors : n.sinon ?? EMPTY_FLOW) : n)));
};

/** La `n`-ième pose autour de `pose`, sur la carte, où attend une zone de plus du même lancer. LDB 47 l.158 */
export function poseVoisine(pose: PoseDeZone, n: number, scene: Scene | null): PoseDeZone {
  const { gx, gy } = DIR8_DELTA[DIR8_ORDER[(n - 1) % DIR8_ORDER.length]], pas = Math.ceil(n / DIR8_ORDER.length);
  const centre = surLaCarte({ ...pose.centre, x: pose.centre.x + pas * gx, y: pose.centre.y + pas * gy }, scene?.dimensions);
  return { centre, ...(pose.forme ? { forme: pose.forme } : {}) };
}

/** Projette hors de la zone `zone`, avant qu'elle ne se ferme, chacun de ceux qu'elle couvre et que rien n'en protège, à l'opposé
 *  de son `centre`, ou par le côté libre le plus proche de ce sens ; cerné de toutes parts, il y reste. VDM 63 l.269 */
export function expulserDeLaZone(get: Get, set: SetFn, zone: BattleZone, centre: Pt): void {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene) return;
  for (const c of battle.combatants.filter((x) => x.pos && !isStructure(x) && zoneCovers(zone, x, scene, cat) && zoneTargets(zone, x, poseurDeLaZone(zone, battle.combatants), cat) && !zoneSansEffetSur(zone, x, cat))) {
    const corps = mountOf(battle, c) ?? c;
    if (!echelleDesDeplacementsSubis(corps, cat)) continue;
    const depart = { ...corps.pos! };
    const env = moveEnv(scene, battle, corps, cat);
    const voulu = sensDepuis(centre, depart, echelleDe(scene));
    const ecart = (s: { gx: number; gy: number }): number => -(s.gx * voulu.gx + s.gy * voulu.gy) / Math.hypot(s.gx, s.gy);
    const sens = [...(voulu.gx || voulu.gy ? [voulu] : []), ...Object.values(DIR8_DELTA).sort((a, b) => ecart(a) - ecart(b))];
    const sortie = sens.flatMap((s) => {
      for (let n = 1; ; n++) {
        const r = pushAway(scene, s, depart, n, env, cat);
        if (!zoneCovers(zone, poseEn(scene, corps, r.dest, cat, corps.altitude), scene, cat)) return [r.dest];
        if (r.heurte) return [];
      }
    })[0];
    if (!sortie || !placerLeCouple(battle, scene, c, sortie, cat)) continue;
    for (const id of porteursDuDeplacement(battle, c)) bus.emit(EVT.ANIM_MOVE, { id, path: [{ ...sortie }] });
    applyZoneCrossings(get, set, c, depart, trajetSubi(scene, depart, sortie));
  }
}

/** Les mètres de la dimension `d` au lancer `drs` de `caster` : ses mètres, étirés de ceux de chaque tranche de DR, au plus `max`. VDM 27 l.78, l.108 */
function metresAuDR({ metres, parDR, max }: DimensionAuDR, caster: Combatant, drs: DrsDuCtx, cat: Catalogue): number {
  const m = valeurAuDR(metres, caster, drs, cat);
  return Math.sign(m) * Math.min(max === undefined ? Infinity : valeurSansTirage(max, caster, cat), Math.abs(m) + quantiteParDR(parDR, drs, caster, cat));
}

/** Sans échéance, une zone dont la Condition `permanentSi` tient sur le camp de `caster` ; `durationHours` : ce temps, et non `duration`. VDM 27 l.110 ; ISS 12 l.21 */
function dureeDeLOp(get: Get, caster: Combatant, { permanentSi, durationHours }: Extract<GameOp, { op: 'zone' }>, duration: Duration): Duration {
  const { catalogue: cat, gameTime } = get();
  const party = acteursEnJeu(get()).filter((c) => campOf(c) === campOf(caster) && !isOutOfAction(c, cat));
  if (permanentSi && evalCondition(permanentSi, { ...combatConditionCtx(caster, { caster, now: gameTime, catalogue: cat }), party }, cat)) return { scale: 'permanent' };
  return durationHours === undefined ? { ...duration } : { scale: 'clock', until: gameTime + valeurSansTirage(durationHours, caster, cat) * 60 };
}

/** Le sol `sol` d'une op `zone`, son élévation résolue au lancer de `caster`. VDM 27 l.11, l.78 */
export const solDeLOp = ({ surEau, ...sol }: Omit<SolDeZone, 'hauteurM' | 'sur'> & { hauteurM?: DimensionAuDR; sur?: { id: string }; surEau?: true }, caster: Combatant, drs: DrsDuCtx, cat: Catalogue): SolDeZone => ({
  ...(sol.terrain ? { terrain: sol.terrain } : {}), ...(sol.sur ? { sur: [sol.sur] } : surEau ? { sur: collectionDuCatalogue('terrains', cat).filter((x) => x.eau).map(({ id }) => ({ id })) } : {}), ...(sol.hauteurM === undefined ? {} : { hauteurM: metresAuDR(sol.hauteurM, caster, drs, cat) }),
});

/** Le passif `op` d'une zone, ce que le DR du lancer lui donne figé à la pose. VDM 27 l.165 */
function passifAuDR(op: OpPassive, drs: DrsDuCtx): OpPassive {
  if (op.op !== 'testMod' || !op.parDR) return op;
  const { parDR, ...reste } = op;
  return { ...reste, amount: op.amount + slBonus(drs, parDR) };
}

/** La zone de l'op `pz` à la pose `pose`, autour de `centre`, posée par `caster` pour `duration`. */
export function zoneDeLOp(get: Get, caster: Combatant, pz: Extract<GameOp, { op: 'zone' }>, label: SansMarqueNonAffichable, pose: Pick<BattleZone, 'tiles' | 'altitude'>, centre: Pt, duration: Duration, drs: DrsDuCtx, source?: EffectSource, domaineLance?: string, location?: HitLocation): BattleZone {
  const { battle } = get();
  const sort = source?.kind === 'sort' ? resolveSpell(source.id, get().catalogue) : undefined;
  const domaine = domaineLance ?? (sort && domaineDuLancement(caster, sort, get().catalogue));
  return {
    label, tiles: pose.tiles, ...(pose.altitude ? { altitude: pose.altitude } : {}), duration: dureeDeLOp(get, caster, pz, duration), casterId: caster.id,
    ...(pz.barriere?.test || pz.passiveDesPris || pz.count !== undefined || pz.structure || (pz.sol && !pz.sol.permanent) || pz.tourbillon ? { id: get().forgerUnId('zone') } : {}),
    ...(pz.sol && !pz.sol.permanent ? { sol: solDeLOp(pz.sol, caster, drs, get().catalogue) } : {}),
    ...(pz.sol?.apresRounds === undefined ? {} : { solAVenir: { sol: solDeLOp(pz.sol, caster, drs, get().catalogue), apresRounds: pz.sol.apresRounds, tenus: 0 } }),
    ...(drs.drDIncantation !== undefined ? { drDIncantation: drs.drDIncantation } : {}),
    ...(pz.duLanceur ? { duLanceur: pz.duLanceur } : {}),
    ...(drs.drDOption !== undefined ? { drDOption: drs.drDOption } : {}),
    ...(location ? { location } : {}),
    ...(pz.blocksLoS ? { blocksLoS: true } : {}),
    ...(pz.vapeur ? { vapeur: true } : {}),
    ...(pz.hauteurM ? { hauteurM: metresAuDR(pz.hauteurM, caster, drs, get().catalogue) } : {}),
    ...(pz.structure ? { structure: { id: pz.structure.id } } : {}),
    ...(pz.abri ? { abri: pz.abri } : {}),
    ...(pz.portes ? { portes: pz.portes } : {}),
    ...(pz.chasse ? { chasse: pz.chasse } : {}),
    ...(pz.cielAlentour ? { cielAlentour: pz.cielAlentour } : {}),
    ...(pz.onCross ? { onCross: pz.onCross } : {}),
    ...(pz.perRound ? { perRound: pz.perRound } : {}),
    ...(pz.parRoundDes === 'roundSuivant' && battle ? { parRoundDes: battle.round + 1 } : {}),
    ...(pz.quiLEntend ? { quiLEntend: pz.quiLEntend, entendueAM: pz.entendueAM } : {}),
    ...(pz.quiLaVoit ? { quiLaVoit: pz.quiLaVoit } : {}),
    ...(pz.franchit ? { franchit: pz.franchit } : {}),
    ...(pz.barriere ? { barriere: pz.barriere } : {}),
    ...(pz.who ? { qui: pz.who } : {}),
    ...(pz.noCorruption ? { noCorruption: true } : {}),
    ...(pz.passive ? { passive: pz.passive.map((op) => passifAuDR(op, drs)) } : {}),
    ...(pz.passiveDesPris ? { passiveDesPris: pz.passiveDesPris } : {}),
    ...(pz.franchitAuDelaDe ? { franchitAuDelaDe: pz.franchitAuDelaDe } : {}),
    ...(pz.tourbillon ? { tourbillon: { id: pz.tourbillon.id, centre: { ...centre } } } : {}),
    ...(pz.vueMaxM === undefined ? {} : { vueMaxM: valeurSansTirage(pz.vueMaxM, caster, get().catalogue) }),
    ...(!pz.lumiere ? {} : { lumiere: pz.lumiere === 'tenebres' ? pz.lumiere : { centre: { ...centre }, radiusM: valeurSansTirage(pz.lumiere.radiusM, caster, get().catalogue), ...(pz.lumiere.tone ? { tone: pz.lumiere.tone.id } : {}) } }),
    ...(source ? { source } : {}),
    ...(domaine ? { domain: { id: domaine } } : {}),
    ...(pz.rendu ? { rendu: pz.rendu } : {}),
  };
}

/** L'op `zone` à vortex du lancer `lancer` et la forme de sa Zone d'Effet, surincantée de `paliers` pas. */
export function zoneDuLancer(get: Get, caster: Combatant, { spell, drDOption }: LancerDuSort, paliers: number): { pz: Extract<GameOp, { op: 'zone' }> | undefined; forme: FormeDeZdE | null } {
  return {
    pz: structuredClone(zonesDuSort(spell, caster, get().catalogue).find((z) => z.vortex)), // #2097
    forme: formeDeLaZdE(spell, caster, { zone: paliers, range: 0, option: drDOption }, echelleDe(get().scene), get().catalogue),
  };
}

/** Les zones des effets à la touche d'une arme LANCÉE qui manque se posent à son point d'arrivée (`land`, Dispersion) ;
 *  ses autres effets à la touche n'ont pas lieu. #4202 ; LDB 14 l.140 */
export function poserLesZonesALArrivee(get: Get, set: SetFn, attacker: Combatant, target: Combatant, weapon: Weapon, land: Pt): void {
  const source = sourceDeLArme(weapon);
  for (const eff of weapon.onHitEffects ?? []) {
    if (eff.trigger !== 'onHit') continue;
    const zones = reecrireLesOps(eff.flow, (o) => (o.op === 'zone' ? o : null));
    if (!flowHasImpureOp(zones)) continue;
    runCombatFlow({ get, set, target, caster: attacker, label: weapon.label, opsCtx: { caster: attacker, source: eff.source ?? source, centreDeZone: land } }, zones);
  }
}

/** Les dés de distance d'une arme de jet dispersée, en mètres. LDB 14 l.149 */
export const DISTANCE_DE_DISPERSION: DiceSpec = { n: 2, sides: 10 };
/** La distance d'une arme désarmée, en pieds. CRB 021 l.195 */
export const DISTANCE_DU_DESARMEMENT: DiceSpec = { n: 1, sides: 10 };
/** Mètres par unité de distance d'une Dispersion. CRB 021 l.195 */
export const METRES_PAR_UNITE: Readonly<Record<DispersionDifferee['unite'], number>> = { m: 1, pieds: METRES_PAR_PIED };
