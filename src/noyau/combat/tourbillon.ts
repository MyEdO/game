/**
 * LE TOURBILLON EN COMBAT NAVAL : une zone de la mer (`BattleZone.tourbillon`). Elle entraîne tout
 * navire vers son centre, l'y retient et l'y endommage, et prend qui y nage ; son M tombe à 0 sous l'op `perilDeMer` (`apaise`).
 * MDG 13 l.514-537 ; MDG 02 l.215-232 ; MDG 10 l.238-242
 */
import { sommeDesModificateursDR, type Combatant, type LigneDeDR } from '../../engine/types';
import { isOutOfAction } from '../../engine/conditions';
import { EMPTY_FLOW, type Flow } from '../../engine/flowCore';
import { estNavire, voieEnVigueur } from '../../engine/coque';
import { casesDansLaPortee } from '../../engine/grid';
import { METRES_PAR_POINT } from '../../engine/movement';
import { findWhirlpool, type WhirlpoolDef } from '../../engine/seaPerils';
import { ECHEC_SANS_JET, estJete, extendedTestStep, isDoubleRoll } from '../../engine/tests';
import { getTestPolicy } from '../../engine/testPolicy';
import { refusPersonneNePeutTenter, testValue } from '../../engine/skills';
import { durationFromCtx, type OpsCtx } from '../../engine/ops';
import { entreeDeRefus, entreeDeSansObjet } from '../../engine/journal';
import { entreeDeFait, nomDeSource, sourceDuLot } from '../../engine/faits';
import { campOf } from '../../engine/relations';
import { nomDe } from '../../engine/nom';
import { RULE_REF } from '../../engine/ruleRefs';
import { facingToward } from '../../geometry/dir8';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { dataLabel } from '../../data/schemas/dataLabel';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { garanti } from '../../lib/garanti';
import { battleRng } from '../battleRng';
import { porteeDuSort } from '../combatFlow';
import { journaliser } from '../combatLog';
import { distanceDeCombat } from '../monde/lineOfSight';
import { damageHull } from '../monde/shipDamage';
import { terrainsElectifs } from '../monde/terrain';
import { shipOfCrew } from '../monde/shipPostes';
import { zoneCovers, type BattleZone } from '../monde/zones';
import { drPlatsDEquipage, navigationDuNavire } from '../shipCrew';
import { bestHelmsman, shipManeuverParams } from '../shipManeuver';
import { pushMono, surfaceDuJet } from '../rollSeam';
import { rollSansPilote } from '../testSansFenetre';
import { inBattleId } from '../monde/combatants';
import { changerLaZone } from './vortex';
import { routeTriggeredTest } from './triggeredTest';
import { t } from '../../i18n';
import type { Get, Set as SetFn } from '../flowTypes';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';

type ZoneTourbillon = BattleZone & Required<Pick<BattleZone, 'id' | 'tourbillon'>>;
const estTourbillon = (z: BattleZone): z is ZoneTourbillon => z.id !== undefined && z.tourbillon !== undefined;

const tourbillonsEnJeu = (get: Get): ZoneTourbillon[] => (get().battle?.zones ?? []).filter(estTourbillon);
const tourbillonDe = (get: Get, zoneId: string): ZoneTourbillon | undefined => tourbillonsEnJeu(get).find((z) => z.id === zoneId);
const caracteristiquesDe = (get: Get, { tourbillon: { id } }: ZoneTourbillon): WhirlpoolDef => garanti(findWhirlpool(id, get().catalogue), id, 'tourbillon');

/** Le M du tourbillon le plus proche, à portée du Sort que joue `oc`, tombe à 0 le temps du Sort : il lâche qui il retenait.
 *  MDG 10 l.238-242 */
export function apaiserUnTourbillon(get: Get, set: SetFn, lanceur: Combatant, oc: OpsCtx): void {
  const { scene, catalogue: cat } = get();
  const sort = oc.source?.kind === 'sort' ? entreeDe('spells', oc.source.id, cat) : undefined;
  const portee = (sort && porteeDuSort(lanceur, sort, echelleDe(scene), cat)) ?? Infinity;
  const [proche] = tourbillonsEnJeu(get).map((zone) => ({ zone, a: distanceDeCombat(scene, lanceur, { pos: zone.tourbillon.centre }, cat) }))
    .filter(({ a }) => a <= portee).sort((x, y) => x.a - y.a);
  if (!proche) { journaliser(get, set, [entreeDeSansObjet(dataLabel(nomDeSource(oc)), { motif: 'zoneSansCible' })], 'information'); return; }
  const { retenus: _, ...libre } = proche.zone;
  changerLaZone(get, set, proche.zone, { ...libre, apaise: durationFromCtx(oc) });
  journaliser(get, set, [entreeDeFait(lanceur, { genre: 'effet', cible: lanceur.id, camp: campOf(lanceur), op: { op: 'perilDeMer', apaise: true }, valeur: 1 }, sourceDuLot(oc))], 'information', { actorId: lanceur.id });
}

const SE_NOYER: Flow = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'suffocate', durationRounds: 1 }] } };

/** Le Round des tourbillons que rien n'apaise : chaque navire pris dedans (`subirLeTourbillon`), et le Test de qui y nage.
 *  MDG 13 l.522-537 */
export function jouerLesTourbillons(get: Get, set: SetFn): void {
  const { catalogue: cat, scene, forgerUnId } = get();
  for (const zone of tourbillonsEnJeu(get).filter((z) => !z.apaise)) {
    const { combatants } = garanti(get().battle, zone.id, 'combat du tourbillon');
    const { label } = caracteristiquesDe(get, zone);
    for (const c of combatants.filter((x) => !isOutOfAction(x, cat) && zoneCovers(zone, x, scene, cat))) {
      if (estNavire(c, cat)) subirLeTourbillon(get, set, zone, c);
      else if (!shipOfCrew(combatants, c.id)) routeTriggeredTest(get, set, c, c, {
        kind: 'si', condition: { kind: 'terrain', who: 'target', est: terrainsElectifs(cat).flatMap((x) => (x.walkable || x.solide ? [] : [x.id])) },
        alors: { kind: 'test', test: structuredClone(cat['sea-perils.json'].tourbillonSwim.test), reussite: EMPTY_FLOW, echec: SE_NOYER }, // #2097
      }, { idNeuf: forgerUnId, auteurId: zone.casterId ?? null, label, ...(zone.source ? { source: zone.source } : {}) });
    }
  }
}

/** Le navire `hull` est-il au centre du tourbillon `zone` ? */
const auCentre = (get: Get, { tourbillon: { centre } }: ZoneTourbillon, hull: Combatant): boolean => zoneCovers({ tiles: [centre] }, hull, get().scene, get().catalogue);

/** Un Round du navire `hull` dans le tourbillon `zone` : au centre, les Dégâts et une manche du Test étendu d'Évasion ; hors du
 *  centre, un Test de Manœuvre pour tenir sa route. MDG 13 l.524-537 */
function subirLeTourbillon(get: Get, set: SetFn, zone: ZoneTourbillon, hull: Combatant): void {
  const w = caracteristiquesDe(get, zone);
  const centre = auCentre(get, zone, hull);
  if (centre) {
    journaliser(get, set, damageHull(hull, w.ic, { label: w.label, idNeuf: get().forgerUnId }), 'degats', { actorId: hull.id });
    retenir(get, set, zone.id, hull.id, zone.retenus?.[hull.id] ?? 0);
  }
  const { catalogue: cat, battle, travelPlan } = get();
  const skill = navigationDuNavire(get, hull);
  const barreur = bestHelmsman((hull.crewIds ?? []).flatMap((id) => inBattleId(battle, id) ?? []), skill, cat);
  const kind = centre ? EVASION : MANOEUVRE;
  const meta = { hullId: hull.id, zoneId: zone.id };
  if (!barreur) {
    journaliser(get, set, [entreeDeRefus(refusPersonneNePeutTenter({ skill }))], 'deplacement', { actorId: hull.id });
    denouer(get, set, kind, meta, { ...ECHEC_SANS_JET, isDouble: false });
    return;
  }
  const difficulty = centre ? w.evasion.difficulty : 'intermediaire';
  const p = shipManeuverParams(hull, voieEnVigueur(hull, travelPlan, cat), cat);
  const surLeDR: LigneDeDR[] = [
    { label: dataLabel(w.label), famille: 'jet' as const, dr: w.manDR, ref: RULE_REF['echouer-en-mer'] },
    { label: nomDe(hull), famille: 'jet' as const, dr: p.manoeuvre + p.extraDR + drPlatsDEquipage(get, hull, 'manoeuvre'), ref: { category: 'vehicles' as const, id: garanti(hull.creatureId, hull.id, 'modèle du navire') } },
  ].filter(({ dr }) => dr);
  if (surfaceDuJet(get, barreur.id)) {
    pushMono(set, (i) => ({
      id: `${kind}-${hull.id}-${i}`, kind, icon: 'voyage/navire-a-voile', label: t(centre ? 'step.tourbillon.evasion' : 'step.tourbillon.manoeuvre', { navire: nomDe(hull) }),
      actor: barreur, ligne: { test: { skill }, surLeDR }, difficulty, contexte: 'perilDesEaux', stake: stakeRef('combat', kind, undefined, cat), ...(centre ? { extendedDrTarget: w.evasion.drCible } : {}), meta,
    }), cat);
    return;
  }
  journaliser(get, set, rollSansPilote(get, barreur, { skill }, testValue(barreur, { skill }, undefined, cat), difficulty, battleRng(), (jet) => {
    denouer(get, set, kind, meta, jet);
    return [];
  }, { dr: sommeDesModificateursDR(surLeDR), contexte: 'perilDesEaux' }), 'deplacement', { actorId: hull.id });
}

/** Le tourbillon `zoneId` retient `hullId` à `cumul` DR de son Évasion ; `undefined` : il le lâche. */
function retenir(get: Get, set: SetFn, zoneId: string, hullId: string, cumul: number | undefined): void {
  const zone = tourbillonDe(get, zoneId);
  if (!zone) return;
  const { [hullId]: _, ...autres } = zone.retenus ?? {};
  changerLaZone(get, set, zone, { ...zone, retenus: cumul === undefined ? autres : { ...autres, [hullId]: cumul } });
}

/** Ce que l'issue `jet` du Test `kind` fait au navire : l'Évasion s'accumule, la Manœuvre ratée le laisse aller de M vers le
 *  centre. LDB 12 l.174 ; MDG 13 l.524, l.531-535 */
function denouer(get: Get, set: SetFn, kind: typeof EVASION | typeof MANOEUVRE, { hullId, zoneId }: { hullId: string; zoneId: string }, jet: { success: boolean; sl: number; isDouble: boolean }): void {
  const zone = tourbillonDe(get, zoneId);
  const hull = inBattleId(get().battle, hullId);
  const { catalogue: cat, scene } = get();
  if (!zone || !hull?.pos) return;
  const w = caracteristiquesDe(get, zone);
  if (kind === EVASION) {
    const { drCible } = w.evasion;
    const { total, done, echoue } = extendedTestStep(zone.retenus?.[hullId] ?? 0, jet, drCible, getTestPolicy(cat));
    const evasion = { sorte: 'etendu', test: 'evasion', objet: dataLabel(w.label), cible: drCible } as const;
    journaliser(get, set, [echoue ? { ...evasion, cumul: 0, echoue: true } : { ...evasion, cumul: total }], 'deplacement', { actorId: hullId });
    retenir(get, set, zoneId, hullId, done ? undefined : echoue ? 0 : total);
    return;
  }
  if (jet.success) return;
  const { centre } = zone.tourbillon;
  for (let reste = casesDansLaPortee(METRES_PAR_POINT.marche * w.m, sceneMetresPerTile(scene)); reste > 0;) {
    const { pos } = garanti(inBattleId(get().battle, hullId), hullId, 'navire entraîné');
    const ecarts = [Math.abs(centre.x - pos!.x), Math.abs(centre.y - pos!.y)].filter(Boolean);
    if (!ecarts.length || auCentre(get, zone, garanti(inBattleId(get().battle, hullId), hullId, 'navire entraîné'))) break;
    const fait = get().avancerLeNavire(hullId, Math.min(reste, ...ecarts), facingToward(pos!, centre));
    if (!fait) break;
    reste -= fait;
  }
  if (auCentre(get, zone, garanti(inBattleId(get().battle, hullId), hullId, 'navire entraîné'))) retenir(get, set, zoneId, hullId, 0);
}

const EVASION = 'tourbillon-evasion';
const MANOEUVRE = 'tourbillon-manoeuvre';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [EVASION, MANOEUVRE] as const;

const appliquer = (kind: typeof EVASION | typeof MANOEUVRE): NonNullable<PartDeTable<'appliers', typeof GENRES_D_ETAPE>[typeof kind]> => (get, set, step) => {
  const { hullId, zoneId } = step.meta ?? {};
  if (step.result && hullId && zoneId) denouer(get, set, kind, { hullId, zoneId }, { success: step.result.success, sl: step.result.sl, isDouble: estJete(step.result) && isDoubleRoll(step.result.roll) });
};

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: { [EVASION]: appliquer(EVASION), [MANOEUVRE]: appliquer(MANOEUVRE) } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
