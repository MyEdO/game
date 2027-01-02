/** Ce qui suit un lancer : la touche rendue, la zone posée, les groupes désignés. */
import { acteursPlaces } from '../revelation';
import { detruireLesHordes } from './vortex';
import { spellIsOffensive } from '../../engine/polariteDesOps';
import { drainPendingLog } from '../effets/journal';
import type { Get, Set as SetFn } from '../flowTypes';
import type { CascadeStep } from '../pendings/cascade';
import type { ToucheDeProjectile, LancerDuSort, SortJoue } from '../pendings/coup';
import type { Combatant } from '../../engine/types';
import { hitLocationByShape } from '../../engine/localisationDuCoup';
import { formeDeLaZdE } from '../../engine/magic';
import type { CastResult } from '../../engine/magic';
import type { MissileResult } from '../../engine/testDeMagie';
import { valeurAuDR, valeurSansTirage } from '../../engine/formule';
import type { DrsDuCtx } from '../../engine/formule';
import { evalCondition } from '../../engine/conditionsDuFlux';
import { spellOps, EMPTY_FLOW } from '../../engine/flowCore';
import type { Duration } from '../../engine/duration';
import { combatConditionCtx } from './flowEval';
import { faitsDuLieu } from '../faitsDuLieu';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { reverseRoll } from '../../engine/tests';
import { dataLabel } from '../../data/schemas/dataLabel';
import { acteursEnJeu } from '../monde/combatants';
import { casesDeLaZdE, type PartDeZone } from '../monde/zones';
import type { PoseCouverte, PoseDeZone, VortexDeZone } from '../monde/zones';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { echelleDe } from '../../geometry/grid';
import { bordQuiSepare } from '../monde/shipPostes';
import { nombreDeDesignations } from '../monde/valeurDUneManoeuvre';
import { ancreDeLaZdE, groupesDuSort, vortexDuSort } from '../../engine/spellRange';
import { bus, EVT } from '../bus';
import { occupants } from '../monde/combatGeometry';
import { suiteALaTouche } from '../effets/ops';
import { aiDriven } from '../netOwnership';
import { jouerLaRepartition } from './triggeredTest';
import type { CascadeApplier } from '../cascade';
import { entreeDeSansObjet } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import { aPorteeEnVue, spellSightOf } from './ciblesDeSurincantation';
import { zonesDuSort, poseVoisine } from './zoneDuSort';
import { poseDirecte, aireDuSort, dureeDeLaZone, poserLesVortex, poserLImpact, ctxDuLancer } from './lancer';
import type { ToucheAppliquee } from './lancer';
import { sourceDuLancer } from './critique';
import { placeZoneFromOp } from './coup';
import { domaineDe, occupantsVises, zonesDuLancer } from './incantation';

/** Ids que les répartitions du Sort laissent désigner (`OpsCtx.ciblesDesignables`) : `atteintes`, celles qu'il touche, pour un
 *  Sort à zone ou à nombre de cibles ; sinon tout combattant en jeu à sa portée, étendue de `pasDePortee` pas de Surincantation. VDM 39 l.186 ; VDM 57 l.103 ; Lustria 78 l.77, l.105 */
export function ciblesDesignables(get: Get, caster: Combatant, spell: SortJoue, pasDePortee: number, atteintes: () => readonly Combatant[]): string[] {
  if (spell.target?.kind === 'area' || spell.target?.kind === 'count') return atteintes().map((c) => c.id);
  return aPorteeDuLanceur(get, caster, spell, pasDePortee).map((c) => c.id);
}

/** Les combattants en jeu à portée et en vue de `caster` pour le Sort `spell`, sa Portée étendue de `pasDePortee` pas. LDB 46 l.124 */
function aPorteeDuLanceur(get: Get, caster: Combatant, spell: SortJoue, pasDePortee: number): Combatant[] {
  const s = get();
  const cat = s.catalogue;
  return acteursEnJeu(s).filter((c) => !c.dead && !c.outOfRencontre && aPorteeEnVue(s.scene, caster, c, spell, pasDePortee, spellSightOf(get), cat));
}

/** Les Blessures de la dernière touche de Projectile close pendant la reprise en cours (`rendreLaTouche`) ; `null` hors d'elle. */
let toucheDeLaReprise: Parameters<typeof suiteALaTouche>[1] | null = null;

/** Joue `reprise` de l'étape `step` ; close, sa touche de Projectile écrit ses Blessures dans la suite du Flow qui l'a émise
 *  (`suiteALaTouche`). Ré-entrante. LDB 48 l.43 ; VDM 63 l.301 */
export function rendreLaTouche(step: CascadeStep, reprise: () => ReturnType<CascadeApplier>): ReturnType<CascadeApplier> {
  const avant = toucheDeLaReprise;
  toucheDeLaReprise = {};
  try {
    const rendu = reprise();
    const suite = step.meta?.apresSuite;
    return suite && toucheDeLaReprise.blessuresRecues !== undefined ? { ...rendu, suite: suiteALaTouche(suite, toucheDeLaReprise) } : rendu;
  } finally {
    toucheDeLaReprise = avant;
  }
}

/** LA CLÔTURE d'une touche de Projectile, seul émetteur de son `ANIM_ATTACK`. LDB 46 l.30 ; LDB 18 l.17. */
export function clore(get: Get, touche: ToucheDeProjectile, lignes: EntreeDuJournal[], resultat: CastResult & Partial<MissileResult>, critiques: number, blessures = 0, perdues = blessures): ToucheAppliquee {
  const result = touche.destin?.nie ? { ...resultat, hit: false, woundsLost: 0, defenderDefeated: false, critiques: 0 } : { ...resultat, critiques }; // CRB 025 l.25
  if (toucheDeLaReprise) toucheDeLaReprise = { blessuresRecues: blessures, woundsDealt: perdues };
  if (get().battle) bus.emit(EVT.ANIM_ATTACK, { from: touche.de, to: touche.targetId, result, kind: 'spell', projectile: true, spell: touche.spell.id, ...domaineDe(touche.spell), defense: 'aucune' });
  return { issue: 'appliquee', lignes, blessures, touche };
}

/** Les acteurs en jeu que `pose` couvre, encore au combat, hors de `sauf`. LDB 47 l.28 */
function occupantsDeLaPose(get: Get, pose: PoseCouverte, sauf: readonly Combatant[] = []): Combatant[] {
  const s = get(), { battle, scene, catalogue } = s;
  const places = battle ? battle.combatants.map((c) => ({ acteur: c, place: c })) : acteursPlaces(s);
  const couverts = occupants(scene, places.map((p) => p.place), pose, catalogue);
  return places.filter(({ acteur, place }) => couverts.includes(place) && !sauf.includes(acteur)).map((p) => p.acteur);
}

/** Les cases de la Zone de `spell` centrée en `centre`, ou de celle de ses `voisins.metres`. LDB 48 l.250 */
function casesDesVoisins(get: Get, caster: Combatant, spell: SortJoue, centre: PoseDeZone['centre'] | undefined, paliers: number): PartDeZone[] | undefined {
  const { target, voisins } = spell;
  return poseDirecte(get, caster, target?.kind === 'area' && voisins?.metres !== undefined ? { ...spell, target: { ...target, metres: voisins.metres } } : spell, centre, paliers)?.cases;
}

/** Dissipe les hordes que couvre la Zone, centrée sur sa cible, d'un Sort offensif (`detruireLesHordes`). LRCC 23 l.175 */
export const detruireLesHordesVoisines = (get: Get, set: SetFn, caster: Combatant, spell: SortJoue, centre: PoseDeZone['centre'] | undefined, paliers: number): EntreeDuJournal[] =>
  (spellIsOffensive(spell, get().catalogue) ? detruireLesHordes(get, set, casesDesVoisins(get, caster, spell, centre, paliers) ?? []) : []);

/** Les autres cibles de la Zone centrée en `centre`, ou de celle de `voisins.metres`, tout camp, que ses `voisins` admettent (`parmi`),
 *  hors du lanceur que le Sort exclut. LDB 48 l.250 ; CRB 071 l.207 ; HEPG 45 l.135 */
export function voisinsDeLaZone(get: Get, caster: Combatant, spell: SortJoue, centre: PoseDeZone['centre'] | undefined, frappees: readonly Combatant[], paliers: number): Combatant[] {
  const { target, voisins } = spell;
  const cases = casesDesVoisins(get, caster, spell, centre, paliers);
  if (!centre || !cases) return [];
  const { catalogue, gameTime: now } = get(), parmi = voisins?.parmi;
  return occupantsDeLaPose(get, { centre, cases }, target?.kind === 'area' && target.excludesCaster ? [...frappees, caster] : frappees)
    .filter((c) => !bordQuiSepare(get().battle?.combatants ?? [], caster, c, catalogue) && (!parmi || evalCondition(parmi, combatConditionCtx(c, { caster, now, catalogue, centreDeZone: centre }, faitsDuLieu(get)), catalogue)));
}

/** Les Rounds où la zone de `spell` reste où elle est posée : ceux de sa Durée initiale, quand son lanceur ne la mène qu'aux Rounds ajoutés. Lustria 53 l.113 */
const roundsSansMouvement = ({ dirige }: VortexDeZone['mouvement'], { duration }: SortJoue, caster: Combatant, drs: DrsDuCtx, cat: Catalogue): number =>
  (dirige?.auxRoundsAjoutes && duration?.kind === 'rounds' ? valeurAuDR(duration.value, caster, drs, cat) : 0);

/** Pose les zones du lancer `opts.lancer` (`zonesDuSort`) à la pose choisie ou au centre direct de son ancrage, pour sa durée ; dirigée
 *  par son lanceur, une zone le garde (`vortex`), et hors du combat les effets du Sort à sa cible se posent sans elle. Seul poseur d'une zone
 *  sans durée : `applyLeafOps` ne la joue pas. #5676 ; HEPG 46 l.243 */
export function poserLaZoneDuSort(
  get: Get, set: SetFn, caster: Combatant, ancre: Combatant | undefined, centreDirect: PoseDeZone['centre'] | undefined,
  opts: { pose?: PoseDeZone; paliers: number; drs: DrsDuCtx; lancer: LancerDuSort; jet?: number }, logLines: EntreeDuJournal[],
): void {
  const { spell, duree } = opts.lancer;
  const { battle, catalogue: cat } = get();
  const zones = zonesDuSort(spell, caster, cat, opts.drs).filter((z) => !z.vortex || battle || !spellOps(spell.effects, 'target').length);
  if (!zones.length) return;
  const pose = opts.pose ?? poseDirecte(get, caster, spell, centreDirect, opts.paliers);
  if (!pose && (!ancre || (ancreDeLaZdE(spell) === 'point' && battle))) return;
  const rayon = aireDuSort(get, caster, spell, pose?.centre, opts.paliers)?.rayon;
  const vortexDe = (mouvement: VortexDeZone['mouvement'] | undefined): VortexDeZone | undefined => (mouvement && battle && pose && rayon !== undefined
    ? structuredClone({ centre: pose.centre, rayon, deplaceAu: battle.round - 1 + roundsSansMouvement(mouvement, spell, caster, opts.drs, cat), mouvement, lancer: opts.lancer }) : undefined); // #2097
  placeSpellZone(get, set, caster, pose, spell, zones.map((pz) => ({ pz, vortex: vortexDe(pz.vortex) })), opts.drs, dureeDeLaZone(spell, duree), logLines, opts.jet);
}

/** LDB 47 l.15, l.28 ; LDB 48 l.250, l.282. */
function placeSpellZone(
  get: Get,
  set: SetFn,
  caster: Combatant,
  pose: PoseDeZone | undefined,
  spell: SortJoue,
  zones: readonly { pz: Extract<GameOp, { op: 'zone' }>; vortex?: VortexDeZone }[],
  drs: DrsDuCtx,
  duration: Duration,
  logLines: EntreeDuJournal[],
  jet?: number,
): void {
  if (!pose) { logLines.push(entreeDeSansObjet(dataLabel(spell.label), { motif: 'zoneSansPlace' })); return; }
  const source = sourceDuLancer(caster.id, spell, drs.drDIncantation ?? 0), { scene, catalogue } = get();
  for (const { pz, vortex } of zones) {
    const nombre = pz.count === undefined ? 1 : Math.max(1, Math.floor(valeurSansTirage(pz.count, caster, catalogue)));
    for (let n = 0; n < nombre; n++) placeZoneFromOp(get, set, caster, n ? poseVoisine(pose, n, scene) : pose, pz, spell.label, duration, drs, logLines, source,
      spell.domain?.id, spell.missile && jet !== undefined ? hitLocationByShape(reverseRoll(jet), undefined, catalogue) : undefined, vortex); // LDB 46 l.104 ; LDB 48 l.284
    if (nombre > 1 && get().battle && !aiDriven(get(), caster)) {
      const deplacee = { spellId: spell.id, casterId: caster.id }, seconde = zonesDuLancer(get().battle, deplacee, catalogue)[1]?.id;
      if (seconde !== undefined) set({ pendingZoneADeplacer: { ...deplacee, zoneId: seconde } });
    }
  }
}

/** Pose ce que touche le lancer `lancer` après le Sort : ses vortex, son impact différé au point `centre`, ou les groupes que le lanceur
 *  désigne. VDM 10 l.78 ; VDM 45 l.230 ; LDB 48 l.147 */
export function poserApresLeLancer(get: Get, set: SetFn, caster: Combatant, lancer: LancerDuSort, paliers: { zone: number; range: number }, centre: PoseDeZone['centre'] | undefined, logLines: EntreeDuJournal[]): void {
  if (vortexDuSort(lancer.spell.effects)) poserLesVortex(get, set, caster, lancer, paliers.zone, centre, logLines);
  else if (lancer.spell.impactDiffere) poserLImpact(get, set, caster, lancer, paliers.zone, centre, logLines);
  else designerLesGroupes(get, set, caster, lancer, paliers, logLines);
}

/** Fait désigner au lanceur les groupes du lancer `lancer` (`groupesDuSort`), chacun la Zone d'Effet autour d'une cible à portée,
 *  par la répartition (`jouerLaRepartition`). VDM 45 l.230 */
function designerLesGroupes(get: Get, set: SetFn, caster: Combatant, lancer: LancerDuSort, paliers: { zone: number; range: number }, logLines: EntreeDuJournal[]): void {
  const { spell, res } = lancer;
  const { catalogue: cat, battle, scene } = get();
  const noeud = groupesDuSort(spell.effects);
  const forme = formeDeLaZdE(spell, caster, { zone: paliers.zone, range: 0 }, echelleDe(scene), cat);
  if (!battle || !caster.pos || !noeud || !forme) {
    logLines.push(entreeDeSansObjet(dataLabel(spell.label), { motif: 'zoneSansPlace' }));
    return;
  }
  const { pos } = caster;
  const centres = aPorteeDuLanceur(get, caster, spell, paliers.range).flatMap((c) => (c.pos ? [{ id: c.id, pos: c.pos, altitude: c.altitude }] : []));
  const couverts = Object.fromEntries(centres.map((c) => [c.id,
    occupantsVises(scene, battle.combatants, caster, spell, forme, { centre: { ...c.pos, altitude: c.altitude }, cases: casesDeLaZdE(forme, pos, c.pos, c.pos.z, scene) }, undefined, { now: get().gameTime, sl: res.sl, resistance: res.resistance }, cat, faitsDuLieu(get)).map((v) => v.id)]));
  const opsCtx = ctxDuLancer(get, set, caster, spell, { sl: res.sl, drDOption: lancer.drDOption, duree: lancer.duree, sourceSpell: lancer.sourceSpell });
  jouerLaRepartition({ get, set, target: caster, caster, label: spell.label, opsCtx },
    { noeud: structuredClone(noeud), rang: 1, total: nombreDeDesignations(noeud, opsCtx, caster, cat), ids: centres.map((c) => c.id), groupes: { lancer: structuredClone(lancer), couverts } }, EMPTY_FLOW); // #2097
  logLines.push(...drainPendingLog(get, set).map((e) => e.entree));
}
