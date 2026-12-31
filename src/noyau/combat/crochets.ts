import { emporterHorsDuBord } from '../stationABord';
import { echelleDesDeplacementsSubis } from '../../engine/trauma';
import { nomDe } from '../../engine/nom';
import { maxBy } from '../../engine/pick';
import type { Jeu } from '../etat';
import type { BattleState } from '../etatDeBataille';
import type { Get, Set as SetFn } from '../flowTypes';
import type { ScheduledEffect, ScheduledRespawn } from '../pendings/echeances';
import type { CascadeStep, CascadeRoll } from '../pendings/cascade';
import type { DispersionDifferee } from '../pendings/cloture';
import type { SortJoue } from '../pendings/coup';
import { memeLancer, type Combatant, type Weapon, type EffectSource } from '../../engine/types';
import { memeCase } from '../monde/seating';
import { enfilerAuJournal } from '../effets/journal';
import { journaliser } from '../combatLog';
import type { CombatEvent } from '../combatLog';
import { t as tr } from '../../i18n';
import { nomDeSource } from '../../engine/faits';
import type { Applique, FaitApplique } from '../../engine/faits';
import { DIR8_DELTA, DIR8_ORDER } from '../../geometry/dir8';
import type { Dir8 } from '../../geometry/dir8';
import { isEngagedWith, clearEngagementOf } from '../../engine/engagement';
import { groupAdvantage } from '../../engine/advantagePool';
import { gagnerALOppose } from './advantagePool';
import { adversairesEngages } from './surnombre';
import { auContact, footprintN, footprintTiles, porteParLaScene } from '../monde/footprint';
import { portDe } from '../../engine/actesReconnus';
import type { FaitAccompli } from '../../engine/actesReconnus';
import { chaosDomainOf } from '../../engine/combatFeatures/dispatch';
import { slBonus, valeurSansTirage } from '../../engine/formule';
import type { DrsDuCtx } from '../../engine/formule';
import { EMPTY_FLOW, SELF_REF } from '../../engine/flowCore';
import type { FlowTest } from '../../engine/flowCore';
import { applyOps } from '../../engine/ops';
import { formulaExpectation, type FormuleSansTirage } from '../../engine/ops/formules';
import { durationFromCtx, type OpsCtx, type ReconstitutionTiree } from '../../engine/ops/contexte';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { sceneDuLieu } from '../magieDuLieu';
import { blocDuCamp } from '../blocs';
import { applySummon, campDeLInvoque } from '../summonFlow';
import { casterTalents, domaineDeLaFamille, domaineDuLancement } from '../../engine/grimoire';
import { effectiveChar } from '../../engine/characteristics';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { idDeLaStructure, isInanimate, isStructure, structureFaceCells } from '../../engine/structures';
import { inBattleId, porteurParId, corpsEntraines } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { idDEtiquetteDeSort } from '../../lib/entityId';
import { touchActors } from '../combatOrParty';
import { campOf, effectivelyHostile } from '../../engine/relations';
import { objetSourceDeLArme } from '../../engine/weaponLoad';
import { mainLibrePour } from '../../engine/items/reception';
import { lacherLeBouclierDuBinome } from '../objetsAuSol';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { isActionLocked, removeActiveEffects } from '../../engine/conditions';
import { souffleDuType } from '../../engine/creatureAttacks';
import type { ManoeuvreComposee } from '../../engine/creatureAttacks';
import { passifsDesZones } from '../monde/auras';
import { portesMagiquesPour, zoneTraversee, zoneCovers, zoneEpuisee, zonesEnJeu } from '../monde/zones';
import type { Teleportation } from '../monde/zones';
import { batimentDeLArete, batimentTientEn, casesDuBatiment, deplacerLeBatiment } from '../batimentDeplace';
import { casesDuDecor, decorDeLaScene, decorTientEn, decorVise, deplacerLEntite, sansLeDecor } from '../monde/decorVise';
import { facesDuDe } from '../../engine/tables';
import { manqueDAir, prepareBreathHold } from '../../engine/suffocation';
import { deDeDispersion, rangeeADistance, rangeeDeDispersion, scatter } from '../../engine/scatter';
import { lancerDe } from '../../engine/dispel';
import { TIME_COST } from '../../engine/timeCost';
import { MINUTES_PER_DAY } from '../../engine/clock';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Scene } from '../monde/scene';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { bornesDeLaScene } from '../monde/espaceDeLaScene';
import { poseEn } from '../monde/poseDuCorps';
import { placerLeCouple, terrainSousLeCorps } from '../monde/spawn';
import { mountOf, riderOf, dismount, desengagerLeCouple } from '../mount';
import { losClear, pointDeVueDe, trajetDegage, trajetSousTerre, trajetSubi } from '../monde/lineOfSight';
import { adversairesEnVue } from '../visee';
import { canalSubi, idDeSource, libelleDeSource, sourceDejaAffrontee, sansPeurVs, isPsychImmune, PSY, sourceCombattant } from '../../engine/psychology';
import type { SourceEnVue } from '../../engine/psychology';
import { opPsy } from '../../engine/psych/opsPsy';
import { voileDuLieu, type EtatDeLaMeteo } from '../meteoDuLieu';
import { flyReachable, porteeFiltree, reachable, sensDepuis, tientEn, tileKey, tileFromKey } from '../monde/path';
import type { MoveEnv, pushAway, Pt } from '../monde/path';
import { casesDansLaPortee, distanceEntre, porteeEnCases } from '../../engine/grid';
import { harmOfOps, bestAttackEV } from '../monde/aiSpellValue';
import { poidsDuMal } from '../monde/pesees';
import { bus, EVT } from '../bus';
import { moveEnv, combatantsWithinRadius, arriveeOccupee, barrieresContre, seChevauchent } from '../monde/combatGeometry';
import { caseLibreAutourDe, displaceSmaller, occupantsDeLArrivee, placeDArrivee, applyZoneCrossings, emettreLeDeplacement } from '../combatPlacement';
import { revealPurpose } from '../effets/journal';
import { changerLesZones, estLaFinDeLaPeur } from '../effets/echeances';
import { aiDriven } from '../netOwnership';
import { jouerLaRepartition, runCombatFlow } from './triggeredTest';
import { routeTriggeredTest } from './testsSubis';
import type { ExecCtx } from './jetDuTestDeclenche';
import { apresLaMarche } from './etrier';
import { eprouverLeSeuil } from '../entree';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import { pushStep } from '../cascade';
import { surfaceOf } from '../surfaceDesJets';
import { choiceStep } from '../rollSeam';
import { pushDie } from '../etapesSansTest';
import type { BuiltCascadeStep } from '../stepBrand';
import { entreeDeSansObjet, type EntreeDuJournal } from '../../engine/journal';
import { porteurDuFlow } from '../compagnies';
import { avecLaMinuterie } from '../bandesDeJoueurs';
import { DISTANCE_DU_DESARMEMENT, METRES_PAR_UNITE, DISTANCE_DE_DISPERSION } from './zoneDuSort';
import { perdreToutLElan, porteursDuDeplacement, journaliserLEscalade, noteApproachMove } from './tourPilote';
import { avantageDesEngages, epargneParAlliance, poserLesPeurs, passeDePsy, dueDeSource, combatPsychBands } from './psychologie';
import type { SourceNeuve } from './psychologie';
import type { SouffleDuSort, LigneDeSouffle } from './lancer';

/**
 * OUVRE à la porte de dé de monde la Dispersion `d` (#1508) : le dé de direction du diagramme, puis, si sa rangée décale,
 * celui de distance ; l'applier `dispersionDe` pose ce qui tombe à la case d'arrivée (`scatter`) et la suite de l'appelant
 * attend ses dés. LDB 14 l.140-149 ; CRB 036 l.257-259
 */
export function ouvrirLaDispersion(set: SetFn, d: DispersionDifferee, cat: Catalogue): void {
  const direction = d.direction === undefined;
  pushDie(set, {
    id: `dispersion-${direction ? 'direction' : 'distance'}`,
    kind: 'dispersionDe',
    label: tr(!direction ? 'step.dispersion.distance' : d.chute.genre === 'errance' ? 'step.errance.direction' : 'step.dispersion.direction'),
    icon: 'navigation/des',
    spec: structuredClone(direction ? deDeDispersion(cat) : d.distance), // #2097
    worldOwner: true,
    ...(direction ? {} : { unite: d.unite }),
    meta: { differeLaSuite: true, dispersion: d },
  }, revealPurpose('sequence', false));
}

/** La distance et la direction de la Dispersion d'une arme désarmée que le vainqueur d'un Désarmer choisit. LDB 10 l.304 */
export type PoseDuDesarmement = Pick<DispersionDifferee, 'distancePosee' | 'direction'>;

/** Ce que `attaquant` accomplirait en saisissant au vol l'arme `arme` de `porteur` : la prendre en main, si une main libre peut
 *  la tenir. CRB 021 l.195 ; LDB 10 l.304 */
export function faitsDeLaSaisie(attaquant: Combatant, porteur: Combatant, arme: Weapon, cat: Catalogue): FaitAccompli[] {
  const objet = objetSourceDeLArme(porteur, arme);
  return objet && !mainLibrePour(attaquant, objet, cat) ? [] : [portDe([objet ?? arme])];
}

/** Les paliers de marge du Désarmer : la distance choisie, la direction choisie, la saisie d'une main libre. LDB 10 l.304 */
const PALIERS_DU_DESARMER = { distance: 2, direction: 4, saisie: 6 } as const;

/** Ce que la marge `marge` d'un Désarmer gagné par `attaquant` sur l'arme `arme` de `porteur` le laisse choisir
 *  (`PALIERS_DU_DESARMER`) : la saisie exige une main libre qui peut la tenir (`mainLibrePour`). LDB 10 l.304 */
export function choixDuDesarmer(attaquant: Combatant, porteur: Combatant, arme: Weapon, marge: number, cat: Catalogue): { distance: boolean; direction: boolean; saisie: boolean } {
  const objet = objetSourceDeLArme(porteur, arme);
  return {
    distance: marge >= PALIERS_DU_DESARMER.distance,
    direction: marge >= PALIERS_DU_DESARMER.direction,
    saisie: marge >= PALIERS_DU_DESARMER.saisie && !!objet && !!mainLibrePour(attaquant, objet, cat),
  };
}

/** Les distances d'une arme désarmée, en pieds, du plus petit au plus grand total de son dé. LDB 10 l.304 ; CRB 021 l.195 */
export const distancesDuDesarmement = (): number[] =>
  Array.from({ length: DISTANCE_DU_DESARMEMENT.n * (DISTANCE_DU_DESARMEMENT.sides - 1) + 1 }, (_, i) => DISTANCE_DU_DESARMEMENT.n + i);

/** Les directions du diagramme de Dispersion qui décalent l'objet (`rangeeADistance`), par leur dé. LDB 14 l.142-149 */
export const directionsQuiDecalent = (cat: Catalogue): number[] =>
  Array.from({ length: facesDuDe(deDeDispersion(cat)) }, (_, i) => i + 1).filter((n) => rangeeADistance(rangeeDeDispersion(n, cat)));

/** La direction qui éloigne le plus de `porteur` l'arme que `attaquant` fait voler à `distancePosee` pieds, la première du
 *  diagramme à égalité. LDB 10 l.304 ; LDB 14 l.142-149 */
export function directionQuiEloigne(get: Get, attaquant: Combatant, porteur: Combatant, distancePosee: number): number {
  const s = get();
  const vers = garanti(porteur.pos, porteur.id, 'case du désarmé');
  const ecart = (n: number) => distanceEntre(echelleDe(s.scene), vers, scatter(attaquant.pos ?? vers, vers, n, distancePosee * METRES_PAR_UNITE.pieds, echelleDe(s.scene), s.scene ? bornesDeLaScene(s.scene, s.catalogue) : undefined, s.catalogue));
  return directionsQuiDecalent(s.catalogue).reduce((m, n) => (ecart(n) > ecart(m) ? n : m));
}

/** L'élan au verdict `jet` du Test opposé de Corps à corps que `meneur` mène contre `adversaire` : le vainqueur gagne +1
 *  Avantage, le vaincu perd le sien ; l'égalité parfaite ne change rien. Rend les faits des pertes. LDB 12 l.160 ;
 *  LDB 14 l.206, l.217 ; CRB 037 l.11, l.17 ; AA 84 l.41-43 */
export function departagerLElan(get: Get, meneur: Combatant, adversaire: Combatant, jet: CascadeRoll): CombatEvent[] {
  if (jet.statuQuo) return [];
  const cat = get().catalogue;
  const [gagnant, perdant] = jet.success ? [meneur, adversaire] : [adversaire, meneur];
  gagnerALOppose(get, gagnant, meneur, 'opposeDeMeleeGagne');
  return [...(groupAdvantage(cat) ? [] : perdreToutLElan(perdant, 'opposeDeMeleePerdu', cat)), ...perdreToutLElan(perdant, 'meleeRate', cat)];
}

/** JOUE l'op `donnerUnOrdre` : l'auteur tenu par un siège désigne la cible parmi les adversaires qu'il voit, puis qui de ses invoqués
 *  de ce Sort l'attaque (`jouerLaRepartition`) ; le moteur prend la plus blessée et les envoie tous. LDB 49 l.85 ; LDB 50 l.43 */
function ordonnerAuxInvoques(get: Get, set: SetFn, op: Extract<GameOp, { op: 'donnerUnOrdre' }>, cible: Combatant, ctx: OpsCtx): EntreeDuJournal[] {
  const { battle, scene, catalogue: cat } = get();
  const auteur = ctx.caster ?? cible, sort = ctx.sourceSpellId ?? lancerDe(ctx)?.spellId;
  const invoques = battle?.combatants.filter((c) => c.summon?.byId === auteur.id && c.summon.spellId === sort && !isOutOfAction(c, cat)) ?? [];
  if (!battle || !scene || !invoques.length) return [];
  const siege = surfaceOf(get, auteur.id), ici: ExecCtx = { get, set, target: auteur, caster: auteur, label: nomDeSource(ctx), opsCtx: ctx };
  const surLElu = (ops: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } });
  if (cible.id === auteur.id) {
    const vus = adversairesEnVue(battle, scene, voileDuLieu(get(), auteur), auteur, cat).filter((c) => !invoques.includes(c));
    if (siege) jouerLaRepartition(ici, { noeud: { kind: 'repartition', effects: surLElu([op]) }, rang: 1, total: 1, ids: vus.map((c) => c.id) }, EMPTY_FLOW);
    const blesse = siege ? undefined : maxBy(vus, (c) => -c.wounds.current)?.item;
    return blesse ? ordonnerAuxInvoques(get, set, op, blesse, ctx) : [];
  }
  const ordre = surLElu([{ op: 'tourImpose', geste: 'attaquer', parmi: 'designee' },
    ...(op.once ? [{ op: 'effetsDeclenches', effects: [{ trigger: 'onAttackResolved', on: 'soi', flow: surLElu([{ op: 'banish' }]) }] } as GameOp] : [])]);
  const total = op.count === undefined ? invoques.length : Math.min(invoques.length, valeurSansTirage(op.count, auteur, cat));
  const vers: ExecCtx = { ...ici, opsCtx: { ...ctx, victime: cible } };
  const libres = invoques.filter((c) => !c.activeEffects?.some((e) => e.cibleDesignee !== undefined)), elus = libres.length === total ? libres : invoques;
  if (siege && elus.length > 1) jouerLaRepartition(vers, { noeud: { kind: 'repartition', distinctes: true, effects: ordre }, rang: 1, total, ids: elus.map((c) => c.id) }, EMPTY_FLOW);
  else for (const c of elus.slice(0, total)) runCombatFlow({ ...vers, target: c }, ordre);
  return [];
}

/** Les crochets d'`applyOps` qui JOUENT les ops `summon` et `donnerUnOrdre` et PROGRAMMENT l'op `scheduleRespawn` (`OpsCtx.onInvocation`,
 *  `onOrdre`, `onReconstitution`) : l'invocateur est le porteur de l'effet, ou le lanceur du sort (`surLaCible` : autour de la zone qui joue l'op, ou de la cible, EDOC 103 l.60, EDOC 104 l.52), dont le contexte porte la durée, les
 *  DR et l'identité. #5698 */
export function crochetsDInvocation(get: Get, set: SetFn): Required<Pick<OpsCtx, 'onInvocation' | 'onReconstitution' | 'onOrdre'>> {
  return {
    onInvocation: (op, cible, ctx) => applySummon(get, set, ctx.caster ?? cible, op, {
      divinite: ctx.divinite,
      issue: ctx.issue, drDIncantation: ctx.drDIncantation, jetDeLAuteur: ctx.jetDeLAuteur, drDOption: ctx.drDOption, ...(op.durationRounds === undefined ? { rounds: ctx.defaultDurationRounds ?? null, jusqua: ctx.defaultUntilTime } : { rounds: valeurSansTirage(op.durationRounds, ctx.caster ?? cible, get().catalogue) }),
      ...(ctx.sourceSpellId ? { label: ctx.label, spellId: ctx.sourceSpellId } : {}), ...(ctx.lancement ? { lancement: ctx.lancement } : {}),
      cibleId: cible.id, centre: ctx.centreDeZone ?? (op.surLaCible ? cible.pos : undefined),
    }),
    onOrdre: (op, cible, ctx) => ordonnerAuxInvoques(get, set, op, cible, ctx),
    onReconstitution: (op, tirage, cible, ctx) => programmerLaReconstitution(get, set, ctx.caster ?? cible, op, tirage, ctx.source),
  };
}

/** Le cap de `corps` vers le personnage debout le plus proche ; `null` seul. VDM 69 l.37 */
export function sensDuPlusProche(battle: BattleState, scene: Scene, corps: Combatant, cat: Catalogue): { gx: number; gy: number } | null {
  const echelle = echelleDe(scene);
  const autres = battle.combatants.filter((c) => c.pos && c.id !== corps.id && c.id !== corps.riderId && !isInanimate(c) && !isOutOfAction(c, cat));
  const proche = maxBy(autres, (c) => -distanceEntre(echelle, corps.pos!, c.pos!))?.item;
  return proche ? sensDepuis(corps.pos!, proche.pos!, echelle) : null;
}

/** Le crochet d'`applyOps` qui JOUE les ops `aLAutreEnSelle` et `desarconner` (`OpsCtx.onCavalier`). VDM 69 l.25 */
export function crochetDuCavalier(get: Get, set: SetFn): Required<Pick<OpsCtx, 'onCavalier'>> {
  return {
    onCavalier: (op, cible, ctx) => {
      const { battle, scene } = get();
      if (!battle || !scene) return [];
      if (op.op === 'aLAutreEnSelle') {
        const autre = op.who === 'cavalier' ? riderOf(battle, cible) : mountOf(battle, cible);
        if (autre) routeTriggeredTest(get, set, autre, ctx.caster ?? autre, op.flow, { ...ctx }, true);
        return [];
      }
      const a: Applique = [];
      if (mountOf(battle, cible)) dismount(battle, scene, cible, a);
      return a;
    },
  };
}

/** La source d'une Peur ou d'une Terreur que l'effet `source` de l'auteur `auteurId` inspire à `cible` : le Sort lui-même, sinon
 *  (`deLAuteur` compris) l'auteur, qui ne s'effraie pas lui-même. LDB 21 l.56 ; VDM 51 l.136 ; VDM 57 l.66 ; VDM 63 l.303 */
function sourceDeLaFrayeur(battle: BattleState, cible: Combatant, auteurId: string, source: EffectSource | undefined, deLAuteur: boolean, cat: Catalogue): SourceEnVue | undefined {
  if (source?.kind === 'sort' && !deLAuteur) return { genre: 'etiquette', id: idDEtiquetteDeSort(auteurId, source.id), label: refLabel('spells', { id: source.id }, undefined, cat), groups: [] };
  const auteur = auteurId === cible.id ? undefined : inBattleId(battle, auteurId);
  return auteur && sourceCombattant(auteur);
}

/** Le crochet d'`applyOps` qui fait éprouver à `cible` la Peur ou la Terreur qu'un effet lui inspire (`OpsCtx.onFrayeur`),
 *  sur-le-champ : la Peur se pose et rend ses lignes, la Terreur ouvre son Test à la bande des passes de Round, et la suite l'attend. Rien pour qui est
 *  hors d'action, immunisé, allié connu, ou a déjà affronté la source, dont la Peur portée ne fait que monter. Celle d'un Sort finit
 *  avec lui. Relancé, il garde la plus tardive de ses fins. LDB 21 l.25, l.41, l.54-56 ; LDB 10 l.1047 ; CRB 041 l.23, l.43 ; VDM 51 l.134-136 ; VDM 57 l.62-66 */
export function crochetDeLaFrayeur(get: Get, set: SetFn): Required<Pick<OpsCtx, 'onFrayeur'>> {
  return {
    onFrayeur: (cible, frayeur, auteurId, ctx) => {
      const { battle, catalogue: cat } = get();
      const source = battle && sourceDeLaFrayeur(battle, cible, auteurId, ctx.source, frayeur.source === 'caster', cat);
      if (!battle || !source || isOutOfAction(cible, cat) || isPsychImmune(cible, avantageDesEngages(battle, cible), cat)) return [];
      const subi = canalSubi(cible, source, frayeur, cat);
      if (!subi || epargneParAlliance(cible, source, subi.kind, cat)) return [];
      const id = idDeSource(source);
      const label = libelleDeSource(source);
      const lignes: EntreeDuJournal[] = [];
      if (ctx.source?.kind === 'sort') {
        const duree = durationFromCtx(ctx);
        const estSaFin = estLaFinDeLaPeur(id);
        const finitPlusTard = cible.activeEffects?.some((e) => estSaFin(e)
          && ((e.duration.scale === 'rounds' && duree.scale === 'rounds' && e.duration.left > duree.left)
            || (e.duration.scale === 'clock' && duree.scale === 'clock' && e.duration.until > duree.until)));
        if (!finitPlusTard) {
          removeActiveEffects(cible, estSaFin, lignes, cat);
          const fin: GameOp = { op: 'endPsych', psychType: { id: PSY.peur }, sourceId: id };
          if (duree.scale !== 'permanent') lignes.push(...applyOps(cible, [{ op: 'atExpiry', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [fin] } } }], ctx));
        }
      }
      if (sourceDejaAffrontee(cible, id)) {
        const portee = cible.psychState?.find((p) => p.type === PSY.peur && p.sourceId === id && p.cause === undefined);
        const cumul = portee?.calmeDR ?? 0;
        if (subi.kind !== PSY.peur || portee?.indice === undefined || subi.indice <= Math.max(portee.indice, cumul)) return lignes;
        if (portee.surmontee && sansPeurVs(cible, source, cat)) return lignes; // LDB 10 l.1047
        return [...lignes, ...applyOps(cible, [opPsy.pose(PSY.peur, { indice: subi.indice, sourceId: id, calmeDR: cumul })], { idNeuf: get().forgerUnId, auteurId: null, source: { kind: 'psychologie', id: PSY.peur }, label, catalogue: cat })];
      }
      const neuve: SourceNeuve = { ...subi, source, id, label };
      if (subi.kind === PSY.peur && !sansPeurVs(cible, source, cat)) return [...lignes, ...poserLesPeurs(get, cible, [neuve])];
      const dues = passeDePsy(get, set, (_get, c) => (c.id === cible.id ? [dueDeSource(c, neuve, cat)] : []), battle.round);
      for (const etape of combatPsychBands(cat)(dues)) pushStep(set, (i) => ({ ...etape, id: `${etape.id}-${cible.id}-${i}`, meta: { ...etape.meta, differeLaSuite: true } }), revealPurpose('sequence', false));
      return lignes;
    },
  };
}

/** Le décor `corps` glisse le long de la poussée `r`, jusqu'à la dernière case où il tient (`decorTientEn`). LDB 47 l.390 */
export function pousserLeDecor(get: Get, set: SetFn, corps: Combatant, r: Pick<ReturnType<typeof pushAway>, 'chemin' | 'heurte'>): ReturnType<Required<OpsCtx>['onPoussee']> {
  const { catalogue: cat } = get();
  const scene = garanti(get().scene, corps.id, 'scène du décor poussé');
  const arret = r.chemin.findIndex((p) => !decorTientEn(scene, corps.id, p, cat));
  const franchies = arret < 0 ? r.chemin : r.chemin.slice(0, arret), dest = franchies[franchies.length - 1];
  if (!dest || !corps.pos) return { parcourus: 0, heurte: arret < 0 ? r.heurte : 'obstacle' };
  set({ scene: deplacerLEntite(scene, corps.id, dest, cat) });
  bus.emit(EVT.SCENE_DIRTY);
  return { parcourus: distanceEntre(echelleDe(scene), corps.pos, dest) * sceneMetresPerTile(scene), heurte: arret < 0 ? r.heurte : 'obstacle' };
}

/** Le plus fort (`par`) des adversaires de `caster` en état d'agir au contact du décor `corps`. LDB 47 l.398 ; CRB 070 l.541 */
export const quiRetientLeDecor = (battle: BattleState, scene: Scene, corps: Combatant, caster: Combatant, par: keyof Combatant['characteristics'], cat: Catalogue): Combatant | undefined =>
  battle.combatants.filter((c) => campOf(c) !== campOf(caster) && !isInanimate(c) && !isOutOfAction(c, cat) && auContact(scene, corps, c, cat))
    .sort((a, b) => effectiveChar(b, par, cat) - effectiveChar(a, par, cat))[0];

/** Le sens du courant où se tient `corps`, d'une zone qui en a un (`BattleZone.courant`). ADE II 29 l.210 */
export const sensDuCourant = (battle: BattleState, scene: Scene, corps: Combatant, cat: Catalogue): (typeof DIR8_DELTA)[Dir8] | undefined => {
  const courant = battle.zones?.find((z) => z.courant && zoneCovers(z, corps, scene, cat))?.courant;
  return courant && DIR8_DELTA[courant];
};

/** TÉLÉPORTATION (op `teleport`) de sa cible, lanceur compris : elle entre dans la file `battle.teleportes`, dont la tête
 *  choisit sa case d'arrivée au mode `teleportation`, parmi les cases que sa distance atteint (`teleportationEnTete`).
 *  Rend si elle se téléporte : hors grille, sans file ; hors de combat, non. LDB 47 l.513 ; VDM 51 l.9 ; HEPG 30 */
export function crochetDeTeleportation(get: Get, set: SetFn): Required<Pick<OpsCtx, 'onTeleportation'>> {
  return {
    onTeleportation: (op, metres, cible, ctx) => {
      const battle = get().battle;
      const scene = get().scene;
      if (!scene || !cible.pos) return true;
      if (!battle) { demanderLArriveeDuDecor(get, set, ctx.caster ?? cible, cible, casesDansLaPortee(metres, echelleDe(scene)), nomDeSource(ctx)); return true; }
      if (inBattleId(battle, cible.id) && (isOutOfAction(cible, get().catalogue) || (ctx.caster !== undefined && ctx.caster.id !== cible.id && !echelleDesDeplacementsSubis(cible, get().catalogue)))) return false;
      const file = battle.teleportes ?? [], lanceur = ctx.caster ?? cible;
      const { devie, survolM, ...reste } = op;
      const jouee = { ...reste, ...(devie && effectivelyHostile(lanceur, cible) ? { devie } : {}), ...(survolM === undefined ? {} : { survolM: valeurSansTirage(survolM, lanceur, get().catalogue) }) };
      const origine = op.depuisLeLanceur ? { ...garanti(ctx.caster?.pos, cible.id, 'case du lanceur') } : op.ensemble ? ctx.centreDeZone : undefined;
      const teleportes = [...file, structuredClone({ id: cible.id, cases: casesDansLaPortee(metres, echelleDe(scene)), op: jouee, label: nomDeSource(ctx), source: ctx.source, ...(origine ? { origine } : {}) })]; // #2097
      set({ battle: { ...battle, ...teleportationEnTete({ ...get(), scene, battle: { ...battle, teleportes } }, get().catalogue) } });
      suivreLeGroupe(get, set);
      if (!file.length && aiDriven(get(), lanceur)) while (get().battle?.teleportes) poserLeTeleporte(get, set, arriveeDuMoteur(get, lanceur));
      bus.emit(EVT.SCENE_DIRTY);
      return true;
    },
  };
}

/** Hors combat, demande au siège de `lanceur` où surgit le décor ou le bâtiment `c`, à `cases` cases au plus, l'écart d'Est en Ouest puis
 *  celui du Nord au Sud (étape `arriveeDuDecor`) ; ni le groupe ni une personne de la scène ne l'accueillent. Sans siège, il reste. VDM 51 l.165 */
function demanderLArriveeDuDecor(get: Get, set: SetFn, lanceur: Combatant, c: Combatant, cases: number, source: string): void {
  const { catalogue: cat, partyPos } = get(), scene = garanti(get().scene, c.id, 'scène du décor téléporté'), ici = garanti(c.pos, c.id, 'case du décor téléporté');
  if (!surfaceOf(get, lanceur.id)) return;
  const bati = isStructure(c) ? batimentDe(scene, SANS_COMBATTANT, c, cat)?.corps : undefined, ent = decorDeLaScene(scene, c.id);
  const empreinte = bati ? [...casesDuBatiment(scene, bati)].map((k) => k.split(',').map(Number)) : ent ? casesDuDecor(scene, ent, cat).map((p) => [p.x, p.y]) : [];
  const siennes = new Set(empreinte.map(String));
  const tenues = [partyPos, ...scene.entities.filter((e) => e.kind === 'personnage').map((e) => e.pos)].filter((p) => !siennes.has(`${p.x},${p.y}`)).map((p) => `${p.x},${p.y}`);
  const possibles = isStructure(c) ? arriveesDuBatiment(scene, SANS_COMBATTANT, c, cases, cat) : arriveesDuDecor(scene, SANS_COMBATTANT, c, cases, { blocked: new Set() }, cat);
  const ecarts = [...possibles.keys()].map(tileFromKey).map((p): [number, number] => [p.x - ici.x, p.y - ici.y])
    .filter(([dx, dy]) => !empreinte.some(([x, y]) => tenues.includes(`${x + dx},${y + dy}`)));
  pushStep(set, (index) => etapeDeLArrivee(scene, index, lanceur.id, { decorId: c.id, source, ecarts }), revealPurpose('sequence', false));
}
const SANS_COMBATTANT: Pick<BattleState, 'combatants'> = { combatants: [] };

/** L'étape `arriveeDuDecor` : les écarts offerts d'Est en Ouest, ou, `dx` retenu, du Nord au Sud ; par défaut, la place d'où il part. */
export function etapeDeLArrivee(scene: Scene, index: number | string, actorId: string, meta: NonNullable<NonNullable<CascadeStep['meta']>['arriveeDuDecor']>): BuiltCascadeStep | undefined {
  const axe = meta.dx === undefined ? 0 : 1, offerts = [...new Set(meta.ecarts.map((e) => e[axe]))].sort((a, b) => a - b);
  const cap = (n: number): 'O' | 'E' | 'N' | 'S' => (axe ? (n < 0 ? 'N' : 'S') : n < 0 ? 'O' : 'E');
  return choiceStep({
    id: `arriveeDuDecor-${actorId}-${index}`, kind: 'arriveeDuDecor', actorId, icon: 'magie/puissance',
    label: tr(axe ? 'step.arriveeDuDecor.nordSud' : 'step.arriveeDuDecor.estOuest', { src: meta.source }),
    options: offerts.map((n) => ({ key: String(n), label: n ? tr('step.arriveeDuDecor.ecart', { n: Math.abs(n) * sceneMetresPerTile(scene), cap: tr(`incantation.direction.${cap(n)}`) }) : tr('step.arriveeDuDecor.surPlace') })),
    defaultChoice: offerts.includes(0) ? '0' : String(offerts[0]), meta: { arriveeDuDecor: meta },
  });
}

/** Le mode de la file `teleportes` du combat de `s` : sa tête encore en jeu tient le mode `teleportation` et les cases qu'elle survole,
 *  ou, `terrain`, qu'elle atteint à la marche, en vue du lanceur quand elle y mène son groupe (`ensemble`), ou la seule où son groupe est déjà parti ; file vide, le mode se
 *  referme. HEPG 30 ; VDM 51 l.258 */
export function teleportationEnTete(s: EtatDeLaTeleportation, cat: Catalogue): Pick<BattleState, 'action' | 'reachable' | 'teleportes'> {
  const { scene, battle: b } = s;
  const [tete, ...reste] = b.teleportes ?? [];
  if (!tete) return { action: null, reachable: new Map(), teleportes: undefined };
  const enFile = inBattleId(b, tete.id), c = enFile ?? decorVise(scene, tete.id, cat);
  if (!c?.pos || (enFile && isOutOfAction(enFile, cat))) return teleportationEnTete({ ...s, battle: { ...b, teleportes: reste } }, cat);
  const la = destinationDuGroupe(b, tete);
  if (la) return { action: 'teleportation', reachable: new Map([[tileKey(la.x, la.y, la.z), 0]]), teleportes: b.teleportes };
  const possibles = arriveesPossibles(scene, b, c, tete.op, tete.cases, cat, tete.origine);
  const lanceur = tete.op.ensemble ? inBattleId(b, tete.source?.lancer?.parId) : undefined;
  return { action: 'teleportation', reachable: lanceur?.pos ? porteeFiltree(possibles, (k) => enVue(s, lanceur, tileFromKey(k), cat)) : possibles, teleportes: b.teleportes };
}

/** L'état que lit une téléportation : la scène, son combat, et le ciel qui borne la vue. */
export type EtatDeLaTeleportation = EtatDeLaMeteo & { scene: Scene; battle: BattleState };

/** `pt` est-il dans la Ligne de Vue de `c` ? LDB 46 l.124 */
const enVue = (s: EtatDeLaTeleportation, c: Combatant, pt: Pt, cat: Catalogue): boolean =>
  !!c.pos && losClear(s.scene, pointDeVueDe(c, c.pos), pt, voileDuLieu(s, c), cat);

/** La case où le groupe de la téléportation `t` (`ensemble`) est déjà parti, du même lancer et du même point. VDM 51 l.258 */
const destinationDuGroupe = (b: BattleState, t: Teleportation): Pt | undefined =>
  (t.op.ensemble ? b.zones?.find((z) => z.arrivee?.op.ensemble && memeLancer(z.arrivee.source, t.source) && (z.arrivee.origine === t.origine || (!!z.arrivee.origine && !!t.origine && memeCase(z.arrivee.origine, t.origine))))?.tiles[0] : undefined);

/** Les compagnons de groupe (`ensemble`) en tête de file partent où le premier est parti ; sans case où partir, le premier reste.
 *  VDM 51 l.258 */
function suivreLeGroupe(get: Get, set: SetFn): void {
  for (;;) {
    const { battle, scene, catalogue: cat } = get(), tete = battle?.teleportes?.[0];
    if (!battle || !scene || !tete?.op.ensemble) return;
    const la = destinationDuGroupe(battle, tete);
    if (la) return poserLeTeleporte(get, set, la);
    if (battle.reachable.size) return;
    enfilerAuJournal(get, set, [entreeDeSansObjet(nomDe(garanti(porteurParId(get(), tete.id), tete.id, 'téléporté du groupe')), { motif: 'zoneSansPlace' })], tete.id);
    const suite = { ...battle, teleportes: battle.teleportes!.slice(1) };
    set({ battle: { ...suite, ...teleportationEnTete({ ...get(), scene, battle: suite }, cat) } });
  }
}

/** Les cases où l'op `op` peut faire arriver `c`, à `cases` cases au plus de la sienne ou d'`origine`, à la marche quand elle suit le `terrain` ; celles d'autrui comprises quand l'op dit ce
 *  qu'elle fait de leur occupant. LDB 47 l.513 ; CRB 071 l.319 ; HEPG 30 */
function arriveesPossibles(scene: Scene, b: BattleState, c: Combatant, op: OpDeTeleportation, cases: number, cat: Catalogue, origine?: Pt): Map<string, number> {
  const env = moveEnv(scene, b, c, cat);
  if (!inBattleId(b, c.id)) return arriveesDuDecor(scene, b, c, cases, env, cat);
  if (isStructure(c)) return arriveesDuBatiment(scene, b, c, cases, cat);
  const ici = garanti(c.pos, c.id, 'case du téléporté'), depart = origine ?? ici;
  const possibles = (op.terrain ? reachable : flyReachable)(scene, depart, cases, op.surLOccupant ? { ...env, ...barrieresContre(scene, b, c, cat), noStop: undefined, corpsTraverses: undefined } : env, cat);
  if (origine && tileKey(origine.x, origine.y, origine.z) !== tileKey(ici.x, ici.y, ici.z) && (op.depuisLeLanceur || !tientEn(scene, origine, env, cat))) possibles.delete(tileKey(origine.x, origine.y, origine.z));
  const { survolM, terrainsFermes } = op;
  if (typeof survolM !== 'number' && !terrainsFermes) return possibles;
  return porteeFiltree(possibles, (k) => {
    const p = tileFromKey(k);
    return (typeof survolM !== 'number' || trajetDegage(scene, depart, p, survolM, cat))
      && (!terrainsFermes || (!terrainsFermes.some((t) => t === terrainSousLeCorps(scene, p, cat)) && trajetSousTerre(scene, depart, p, terrainsFermes, cat)));
  });
}

/** Les cases (`tileKey`) de l'empreinte du décor `id`. */
function casesDeLEmpreinte(scene: Scene, id: string, cat: Catalogue): Set<string> {
  const ent = decorDeLaScene(scene, id);
  return new Set(ent ? casesDuDecor(scene, ent, cat).map((p) => tileKey(p.x, p.y, p.z)) : []);
}

/** Les occupants de l'empreinte du décor `id`, qu'il emmène. VDM 51 l.165 */
function occupantsDuDecor(scene: Scene, b: Pick<BattleState, 'combatants'>, id: string, cat: Catalogue): Combatant[] {
  const cases = casesDeLEmpreinte(scene, id, cat);
  return b.combatants.filter((o) => o.pos && !porteParLaScene(o, cat) && cases.has(tileKey(Math.round(o.pos.x), Math.round(o.pos.y), o.pos.z)));
}

/** Les cases à `cases` cases au plus où tient l'empreinte du décor `c`, sur nul autre que ceux qu'il emmène. VDM 51 l.165 */
function arriveesDuDecor(scene: Scene, b: Pick<BattleState, 'combatants'>, c: Combatant, cases: number, env: MoveEnv, cat: Catalogue): Map<string, number> {
  const depart = garanti(c.pos, c.id, 'case du décor téléporté'), ent = garanti(decorDeLaScene(scene, c.id), c.id, 'décor téléporté');
  const emmenes = occupantsDuDecor(scene, b, c.id, cat);
  const occupees = new Set(b.combatants.filter((o) => o.pos && !emmenes.includes(o) && !isOutOfAction(o, cat) && !porteParLaScene(o, cat)).flatMap((o) => footprintTiles(garanti(o.pos, o.id, 'case'), footprintN(o, cat)).map((p) => tileKey(p.x, p.y, o.pos?.z))));
  const libre = (k: string): boolean => {
    const p = tileFromKey(k);
    return k === tileKey(depart.x, depart.y, depart.z) || (decorTientEn(scene, c.id, p, cat) && casesDuDecor(scene, { ...ent, pos: { x: p.x, y: p.y }, z: p.z }, cat).every((q) => !occupees.has(tileKey(q.x, q.y, q.z))));
  };
  return new Map([...flyReachable(sansLeDecor(scene, c.id), depart, cases, { ...env, blocked: new Set(), noStop: undefined }, cat)].filter(([k]) => libre(k)));
}

/** Le bâtiment que borde la structure `c`, et ceux qui s'y trouvent. VDM 51 l.165 */
function batimentDe(scene: Scene, b: Pick<BattleState, 'combatants'>, c: Combatant, cat: Catalogue): { corps: string; occupants: Combatant[] } | undefined {
  const corps = c.structureEdge && batimentDeLArete(scene, c.structureEdge);
  if (!corps) return undefined;
  const cases = casesDuBatiment(scene, corps);
  return { corps, occupants: b.combatants.filter((o) => o.pos && !porteParLaScene(o, cat) && cases.has(`${Math.round(o.pos.x)},${Math.round(o.pos.y)}`)) };
}

/** Les cases à `cases` cases au plus où la structure `c` peut mener son bâtiment, sur nul autre que ses occupants. VDM 51 l.165 */
function arriveesDuBatiment(scene: Scene, b: Pick<BattleState, 'combatants'>, c: Combatant, cases: number, cat: Catalogue): Map<string, number> {
  const depart = garanti(c.pos, c.id, 'case de la structure'), bati = batimentDe(scene, b, c, cat), possibles = new Map<string, number>([[tileKey(depart.x, depart.y, depart.z), 0]]);
  if (!bati) return possibles;
  const empreinte = casesDuBatiment(scene, bati.corps);
  const occupees = new Set(b.combatants.filter((o) => o.pos && !bati.occupants.includes(o) && !isOutOfAction(o, cat) && !porteParLaScene(o, cat)).flatMap((o) => footprintTiles(garanti(o.pos, o.id, 'case'), footprintN(o, cat)).map((p) => `${p.x},${p.y}`)));
  const libre = (dx: number, dy: number): boolean => ![...empreinte].some((k) => { const [x, y] = k.split(',').map(Number); return occupees.has(`${x + dx},${y + dy}`); });
  const n = Math.floor(cases);
  for (let dx = -n; dx <= n; dx++) for (let dy = -n; dy <= n; dy++) {
    const p = { x: depart.x + dx, y: depart.y + dy, z: depart.z }, loin = distanceEntre(echelleDe(scene), depart, p);
    if ((dx || dy) && loin <= cases && libre(dx, dy) && batimentTientEn(scene, { corps: bati.corps, dx, dy }, cat)) possibles.set(tileKey(p.x, p.y, p.z), loin);
  }
  return possibles;
}

/** Le bâtiment de la structure `c` surgit, elle en `pt`, avec ses murs, ses portes et ceux qui s'y trouvent. VDM 51 l.165 */
export function teleporterLeBatiment(get: Get, set: SetFn, c: Combatant, pt: Pt): void {
  const { battle, scene, catalogue: cat, partyPos } = get();
  const bati = scene && batimentDe(scene, battle ?? SANS_COMBATTANT, c, cat);
  if (!scene || !bati || !c.pos) return;
  const dx = pt.x - c.pos.x, dy = pt.y - c.pos.y, cases = casesDuBatiment(scene, bati.corps);
  if (!dx && !dy) return;
  const apres = deplacerLeBatiment(scene, { corps: bati.corps, dx, dy }, cat);
  set({ scene: apres, ...(!battle && cases.has(`${partyPos.x},${partyPos.y}`) ? { partyPos: { ...partyPos, x: partyPos.x + dx, y: partyPos.y + dy } } : {}) });
  if (!battle) return;
  for (const s of battle.combatants) {
    if (!s.structureEdge || !s.pos || !structureFaceCells(s).some((f) => cases.has(`${f.x},${f.y}`))) continue;
    s.structureEdge = { ...s.structureEdge, x: s.structureEdge.x + dx, y: s.structureEdge.y + dy };
    s.pos = { ...s.pos, x: s.pos.x + dx, y: s.pos.y + dy };
    s.id = idDeLaStructure(s.structureEdge);
  }
  deplacerLesOccupants(battle, apres, bati.occupants, { dx, dy, dz: 0 }, cat);
}

/** `occupants` suivent de `d` ce qui les emmène dans `scene`. VDM 51 l.165 */
function deplacerLesOccupants(battle: BattleState, scene: Scene, occupants: readonly Combatant[], d: { dx: number; dy: number; dz: number }, cat: Catalogue): void {
  for (const o of occupants.filter((e) => !e.mountId)) {
    const depart = garanti(o.pos, o.id, 'case de l’occupant');
    const la = { x: depart.x + d.dx, y: depart.y + d.dy, z: (depart.z ?? 0) + d.dz };
    placerLeCouple(battle, scene, o, la, cat);
    for (const corps of corpsEntraines(battle, o)) bus.emit(EVT.ANIM_MOVE, { id: corps.id, path: [{ ...la }] });
  }
}

/** Le décor `c` surgit en `pt` avec ce qu'il porte et ceux qui s'y trouvent. VDM 51 l.165 */
export function teleporterLeDecor(get: Get, set: SetFn, c: Combatant, pt: Pt): void {
  const { battle, scene, catalogue: cat, partyPos } = get();
  if (!scene || !c.pos) return;
  const { x, y, z = 0 } = c.pos, d = { dx: pt.x - x, dy: pt.y - y, dz: (pt.z ?? 0) - z };
  const suivre = (p: Pt): Pt => ({ ...p, x: p.x + d.dx, y: p.y + d.dy, ...(d.dz ? { z: (p.z ?? 0) + d.dz } : {}) });
  const cases = casesDeLEmpreinte(scene, c.id, cat), surLui = (p: Pt): boolean => cases.has(tileKey(Math.round(p.x), Math.round(p.y), p.z));
  const emmenes = battle ? occupantsDuDecor(scene, battle, c.id, cat) : [];
  const personnes = scene.entities.filter((e) => e.kind === 'personnage' && !inBattleId(battle, e.id) && surLui({ ...e.pos, z: e.z }));
  const apres = personnes.reduce((s, e) => deplacerLEntite(s, e.id, suivre({ ...e.pos, z: e.z }), cat), deplacerLEntite(scene, c.id, pt, cat));
  set({ scene: apres, ...(!battle && surLui(partyPos) ? { partyPos: suivre(partyPos) } : {}) });
  if (battle) deplacerLesOccupants(battle, apres, emmenes, d, cat);
}

type OpDeTeleportation = Teleportation['op'];

/** Les hostiles à `c` encore en action que `filtre` retient. */
const hostilesDe = (battle: BattleState, c: Combatant, cat: Catalogue, filtre: (o: Combatant) => boolean): Combatant[] =>
  battle.combatants.filter((o) => !isOutOfAction(o, cat) && effectivelyHostile(c, o) && filtre(o));

/** Les hostiles au contact de `c`, posé en `p`. LDB 13 l.169 */
const hostilesAuContactDe = (scene: Scene, battle: BattleState, c: Combatant, p: Pt, cat: Catalogue): Combatant[] => {
  const la = poseEn(scene, mountOf(battle, c) ?? c, p, cat);
  return hostilesDe(battle, c, cat, (o) => auContact(scene, la, o, cat));
};

/** Pose les États `etats` de la téléportation `t` à `cibles`. */
function poserLesEtatsDeLaTeleportation(get: Get, set: SetFn, t: Teleportation, cibles: readonly Combatant[], etats: OpEtats): void {
  const caster = porteurParId(get(), t.id);
  const flow: Flow = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: etats.map((id) => ({ op: 'condition', id: { id } })) } };
  for (const target of cibles) runCombatFlow({ get, set, target, caster, label: t.label, opsCtx: { caster, source: t.source } }, flow);
}
/** Qui se tient au rayon `auxDeuxBouts` de `centre`, un bout de la téléportation `t`, passe son Test. TOS 28 l.206 */
function eprouverAuxBouts(get: Get, set: SetFn, t: Teleportation, centre: Pt): void {
  const { battle, scene, catalogue: cat } = get();
  const { auxDeuxBouts } = t.op;
  const caster = porteurParId(get(), t.id);
  if (!battle || !scene || !auxDeuxBouts || !caster) return;
  const rayon = porteeEnCases(valeurSansTirage(auxDeuxBouts.radiusM, caster, cat), echelleDe(scene));
  const flow: Flow = { kind: 'test', test: auxDeuxBouts.test, reussite: EMPTY_FLOW, echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: auxDeuxBouts.echec } } };
  for (const target of combatantsWithinRadius(scene, centre, caster.altitude, rayon, battle.combatants, (c) => c.id !== t.id && !c.dead && !isInanimate(c)))
    runCombatFlow({ get, set, target, caster, label: t.label, opsCtx: { caster, source: t.source } }, flow);
}
type OpEtats = NonNullable<OpDeTeleportation['surLesEngages']>['etats'];

/** La tête de la file `teleportes` quitte sa case pour `pt`, l'une de ses cases en surbrillance : elle y arrive, ou elle
 *  disparaît jusqu'au Round suivant. La file passe à la suivante. LDB 47 l.513 ; LDB 48 l.677, l.721 ; CRB 071 l.319, l.563 */
export function poserLeTeleporte(get: Get, set: SetFn, pt: Pt): void {
  const { battle, scene, catalogue: cat } = get();
  const [tete, ...reste] = battle?.teleportes ?? [];
  const c = tete && (inBattleId(battle, tete.id) ?? decorVise(scene, tete.id, cat));
  if (!battle || !scene || !c?.pos || !battle.reachable.has(tileKey(pt.x, pt.y, pt.z))) return;
  const { cases: _, ...t } = tete;
  if (isStructure(c) || !inBattleId(battle, c.id)) {
    (isStructure(c) ? teleporterLeBatiment : teleporterLeDecor)(get, set, c, pt);
    const suite = garanti(get().battle, undefined, 'combat du décor téléporté');
    set({ battle: { ...suite, ...teleportationEnTete({ ...get(), scene: garanti(get().scene, undefined, 'scène du décor téléporté'), battle: { ...suite, teleportes: reste } }, cat), preview: null } });
    bus.emit(EVT.SCENE_DIRTY);
    return;
  }
  const depart = { ...c.pos };
  const engages = t.op.surLesEngages?.depart ? hostilesDe(battle, c, cat, (o) => isEngagedWith(c, o, cat)) : [];
  journaliser(get, set, emporterHorsDuBord(battle, c, { idNeuf: get().forgerUnId, catalogue: cat }), 'etat', { actorId: c.id });
  if (t.op.auRoundSuivant) {
    battle.zones = [...(battle.zones ?? []), { id: get().forgerUnId('zone'), label: t.label, tiles: [{ ...pt }], duration: { scale: 'rounds', left: 1 }, casterId: c.id, source: t.source, arrivee: t }];
    for (const corps of corpsEntraines(battle, c)) { delete corps.pos; clearEngagementOf(battle.combatants, corps.id); }
  } else faireArriver(get, set, t, pt);
  const apres = garanti(get().battle, undefined, 'combat du téléporté');
  set({ battle: { ...apres, ...teleportationEnTete({ ...get(), scene, battle: { ...apres, teleportes: reste } }, cat), preview: null } });
  if (t.op.surLesEngages) poserLesEtatsDeLaTeleportation(get, set, t, engages, t.op.surLesEngages.etats);
  if (t.op.devie) laisserDevier(get, set, t, t.op.devie);
  eprouverAuxBouts(get, set, t, depart);
  suivreLeGroupe(get, set);
  bus.emit(EVT.SCENE_DIRTY);
}

/** Le téléporté, son Test `test` réussi, glisse de DR mètres au cap de son choix, ou reste ; le moteur prend le meilleur
 *  (`valeurDeLArrivee`). LRCC 23 l.117 */
function laisserDevier(get: Get, set: SetFn, t: Teleportation, test: FlowTest): void {
  const { battle, scene, catalogue: cat } = get();
  const c = inBattleId(battle, t.id);
  if (!battle || !scene || !c?.pos) return;
  const ici = c.pos, vaut = (cap: Dir8): number => valeurDeLArrivee(scene, battle, c, { op: 'teleport', metres: 0 }, { ...ici, x: ici.x + DIR8_DELTA[cap].gx, y: ici.y + DIR8_DELTA[cap].gy }, cat);
  const sur = (ops: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } });
  const options = [...DIR8_ORDER].sort((a, b) => vaut(b) - vaut(a))
    .map((cap) => ({ id: cap, label: tr(`incantation.direction.${cap}`), flow: sur([{ op: 'push', metres: 0, parDR: { every: 1, formule: 1 }, direction: cap }]) }));
  runCombatFlow({ get, set, target: c, caster: c, label: t.label, opsCtx: { source: t.source } }, {
    kind: 'test', test, echec: EMPTY_FLOW,
    reussite: { kind: 'choix', invite: tr('step.devierLArrivee'), options: [...options, { id: 'rester', label: tr('step.devierLArrivee.rester'), flow: EMPTY_FLOW }] },
  });
}

/** Le téléporté arrive en `pt` : qui l'occupe est rejeté quand l'op le dit, sinon il arrive à la case libre la plus proche. Les
 *  hostiles à son contact prennent les États de l'arrivée. LDB 48 l.677, l.721 ; CRB 071 l.319 */
function faireArriver(get: Get, set: SetFn, t: Teleportation, pt: Pt): void {
  const { battle, scene, catalogue: cat } = get();
  const c = battle && inBattleId(battle, t.id);
  if (!battle || !scene || !c) return;
  const geom = mountOf(battle, c) ?? c;
  const couple = corpsEntraines(battle, c);
  const depart = c.pos && { ...c.pos };
  if (depart && tileKey(pt.x, pt.y, pt.z) !== tileKey(depart.x, depart.y, depart.z)) for (const f of adversairesEngages({ active: c, battle }, cat)) desengagerLeCouple(battle, c, f);
  const { surLOccupant, surLesEngages } = t.op;
  const occupes = surLOccupant && occupantsDeLArrivee(scene, battle, c, pt, cat);
  const la = occupes ? pt : placeDArrivee(scene, battle, c, pt, cat);
  placerLeCouple(battle, scene, c, la, cat);
  if (!surLOccupant) displaceSmaller(get, set, geom); // LDB 85 l.373-374
  if (depart) get().orienterSelonLeChemin(c.id, [depart, la]);
  for (const corps of couple) bus.emit(EVT.ANIM_MOVE, { id: corps.id, path: [{ ...la }] });
  if (occupes) for (const o of occupes) {
    ouvrirLaDispersion(set, {
      depuis: la, vers: { ...garanti(o.pos, o.id, 'case de l’occupant') }, unite: 'm', distance: DISTANCE_DE_DISPERSION, distancePosee: Math.max(surLOccupant.recul, sceneMetresPerTile(scene)),
      chute: { genre: 'eruption', occupantId: o.id, teleportation: t },
    }, cat);
  }
  if (surLesEngages?.arrivee) poserLesEtatsDeLaTeleportation(get, set, t, hostilesAuContactDe(scene, battle, c, la, cat), surLesEngages.etats);
  eprouverAuxBouts(get, set, t, la);
}

/** Qui a suivi `chemin` jusque dans une porte, sans s'y tenir déjà, ressort par sa jumelle (`BattleZone.porte`) ; qui l'a quittée
 *  pourra y rentrer. TOS 28 l.31 */
export function franchirLesPortes(get: Get, set: SetFn, c: Combatant, chemin: readonly Pt[]): void {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !c.pos || isOutOfAction(c, cat)) return;
  const zones = battle.zones ?? [];
  const franchie = portesMagiquesPour(zones, c).find(({ entree, dedans }) => !dedans && zoneTraversee(entree, c, chemin, scene, cat));
  if (franchie) faireArriver(get, set, { id: c.id, op: { op: 'teleport', metres: 0 }, label: franchie.sortie.label, ...(franchie.sortie.source ? { source: franchie.sortie.source } : {}) }, franchie.arrivee);
  battle.zones = zones.map((z) => (z.porte ? { ...z, porte: { ...z.porte, dedans: [...z.porte.dedans.filter((id) => id !== c.id), ...(zoneCovers(z, c, scene, cat) ? [c.id] : [])] } } : z));
}

/** L'occupant `id` sous qui la téléportation `t` surgit est rejeté en `land`, ou à la case libre la plus proche. CRB 071 l.319 */
export function rejeterLOccupant(get: Get, set: SetFn, id: string, t: Teleportation, land: Pt): void {
  const { battle, scene, catalogue: cat } = get();
  const o = battle && inBattleId(battle, id);
  if (!battle || !scene || !o?.pos || !t.op.surLOccupant) return;
  const depart = { ...o.pos };
  const geom = mountOf(battle, o) ?? o;
  const tient = land.x !== depart.x || land.y !== depart.y ? !arriveeOccupee(scene, battle, geom, { ...land, z: depart.z }, cat) : false;
  const dest = tient ? { ...land, z: depart.z } : caseLibreAutourDe(scene, battle, geom, depart, cat);
  if (dest) {
    placerLeCouple(battle, scene, o, dest, cat);
    for (const id of porteursDuDeplacement(battle, o)) bus.emit(EVT.ANIM_MOVE, { id, path: [depart, { ...dest }], allure: 'repousse' });
    applyZoneCrossings(get, set, o, depart, trajetSubi(scene, depart, dest));
  }
  poserLesEtatsDeLaTeleportation(get, set, t, [o], t.op.surLOccupant.etats);
  bus.emit(EVT.SCENE_DIRTY);
}

/** Les téléportations dues au franchissement : la zone épuisée (`decayZones`) rend qui l'attendait. LDB 48 l.721 ; CRB 071 l.319 */
export function arriveesDues(get: Get, set: SetFn): void {
  for (const zone of (get().battle?.zones ?? []).filter((z) => z.arrivee && zoneEpuisee(z, get().gameTime))) {
    journaliser(get, set, changerLesZones(get, set, (get().battle?.zones ?? []).filter((z) => z !== zone)), 'sort');
    faireArriver(get, set, garanti(zone.arrivee, zone.id, 'téléportation en attente'), zone.tiles[0]);
    set(touchActors(get()));
    bus.emit(EVT.SCENE_DIRTY);
  }
}

/** `id` a disparu, seul ou emmené (`corpsEntraines`), son arrivée en attente dans une zone. LDB 48 l.721 ; CRB 071 l.319 */
export const estDisparu = (battle: BattleState | null, id: string): boolean => !!battle?.zones?.some(({ arrivee }) => {
  const c = arrivee && inBattleId(battle, arrivee.id);
  return !!c && corpsEntraines(battle, c).some((k) => k.id === id);
});

/** Ce que vaut pour `c` d'arriver en `p` par l'op `op` : les États qu'elle pose à ses hostiles, moins ceux qu'elle pose à
 *  son camp et les coups de qui reste à son contact, et, porté là par autrui (`depuisLeLanceur`), son meilleur coup. LDB 48 l.677, l.721 ; CRB 071 l.319 */
function valeurDeLArrivee(scene: Scene, battle: BattleState, c: Combatant, op: OpDeTeleportation, p: Pt, cat: Catalogue): number {
  const { surLOccupant, surLesEngages } = op;
  const menace = (etats: OpEtats, sur: readonly Combatant[]): number =>
    sur.reduce((n, o) => n + harmOfOps(c, o, etats.map((id) => ({ op: 'condition', id: { id } })), cat, undefined), 0);
  const auContact = hostilesAuContactDe(scene, battle, c, p, cat);
  const occupant = surLOccupant && battle.combatants.find((o) => o.id !== c.id && o.pos && !isOutOfAction(o, cat) && seChevauchent(scene, poseEn(scene, mountOf(battle, c) ?? c, p, cat), o, cat));
  return (surLesEngages?.depart ? menace(surLesEngages.etats, hostilesDe(battle, c, cat, (o) => isEngagedWith(c, o, cat))) : 0)
    + (surLesEngages?.arrivee ? menace(surLesEngages.etats, auContact) : 0)
    + (occupant ? menace(surLOccupant.etats, [occupant]) * poidsDuMal(c, occupant) : 0)
    + (op.depuisLeLanceur ? Math.max(0, ...auContact.map((o) => bestAttackEV(c, o, cat))) : 0)
    - (surLesEngages?.arrivee ? 0 : auContact.reduce((n, o) => n + bestAttackEV(o, c, cat), 0));
}

/** La meilleure des arrivées `possibles` du téléporté `c`, et ce qu'elle vaut de plus que de rester, au regard de `lanceur`. */
function meilleureArrivee(scene: Scene, battle: BattleState, lanceur: Combatant, c: Combatant, op: OpDeTeleportation, possibles: ReadonlyMap<string, number>, cat: Catalogue): { item: Pt; value: number } | null {
  const signe = effectivelyHostile(lanceur, c) ? -1 : 1;
  const ici = garanti(c.pos, c.id, 'case du téléporté');
  const reste = valeurDeLArrivee(scene, battle, c, { op: 'teleport', metres: 0, ...(op.depuisLeLanceur ? { depuisLeLanceur: true } : {}) }, ici, cat);
  const ailleurs = [...possibles.keys()].filter((k) => k !== tileKey(ici.x, ici.y, ici.z));
  return maxBy((ailleurs.length ? ailleurs : [...possibles.keys()]).map(tileFromKey), (p) => signe * (valeurDeLArrivee(scene, battle, c, op, p, cat) - reste));
}

/** Ce que vaut pour le lanceur conduit par le moteur l'arrivée où le portent les `ops` d'un Sort ou d'une manœuvre qu'il
 *  joue (`OpEvalCtx.arrivee`). */
export function arriveeEsperee(get: Get, lanceur: Combatant, ops: readonly GameOp[]): { arrivee?: number } {
  const { battle, scene, catalogue: cat } = get();
  const op = ops.find((o): o is OpDeTeleportation => o.op === 'teleport');
  if (!op || !battle || !scene || !lanceur.pos) return {};
  const cases = casesDansLaPortee(formulaExpectation(op.metres, lanceur, cat), echelleDe(scene));
  return { arrivee: meilleureArrivee(scene, battle, lanceur, lanceur, op, arriveesPossibles(scene, battle, lanceur, op, cases, cat), cat)?.value ?? 0 };
}

/** La case que le moteur choisit pour la tête de la file `teleportes` de son `lanceur`. */
function arriveeDuMoteur(get: Get, lanceur: Combatant): Pt {
  const battle = garanti(get().battle, undefined, 'combat du téléporté');
  const tete = garanti(battle.teleportes?.[0], undefined, 'téléporté en tête');
  const c = garanti(inBattleId(battle, tete.id) ?? decorVise(get().scene, tete.id, get().catalogue), tete.id, 'téléporté');
  return garanti(meilleureArrivee(garanti(get().scene, undefined, 'scène du combat'), battle, lanceur, c, tete.op, battle.reachable, get().catalogue), tete.id, 'case d’arrivée').item;
}

/** RECONSTITUTION DIFFÉRÉE (op `scheduleRespawn`, Gardien éternel) : PROGRAMME la
 *  ré-invocation de la créature à son échéance d'horloge, en jours (`scheduledEffects`) ou en Rounds
 *  (`BattleState.reconstitutions`), délai, nombre et Blessures tirés à la porte (`DES_DUNE_OP`). `SELF_REF` se
 *  résout au porteur de fiche du défunt (`Combatant.porteurDeFiche`, #1882). Un INSTANTANÉ minimal du défunt (id/name/kind/pos)
 *  sert de lanceur à `applySummon` au déclenchement. Le `cancelFlag` (précautions) reste désamorçable par un Effet de
 *  scène. Hors combat, ce qui naît d'un membre du groupe vient à la case du groupe dans la scène où il se trouve, ou en route à la première
 *  scène où le groupe se tient. Tout autre défunt sans case ne programme rien.
 *  Middenheim 38 p.115 ; SWC 06 l.85 ; LRCC 65 l.84 */
function programmerLaReconstitution(
  get: Get, set: SetFn, actor: Combatant, op: Extract<GameOp, { op: 'scheduleRespawn' }>, { echeance, nombre, blessures }: ReconstitutionTiree, source: EffectSource | undefined,
): EntreeDuJournal[] {
  const s = get();
  const soi = op.creature.id === SELF_REF;
  const duGroupe = !soi && !actor.pos && !s.battle && s.party.some((h) => h.id === actor.id);
  const enRoute = duGroupe && !sceneDuLieu(s);
  const pos = actor.pos ?? (duGroupe && !enRoute ? s.partyPos : undefined);
  if ((!pos && !enRoute) || actor.ameBannie || actor.corpsPerdu && actor.corpsPerdu.jusqua === undefined) return [];
  // LDB 76 l.11 ; #1882
  const porteur = soi ? actor.porteurDeFiche : { ref: op.creature.id };
  if (!porteur) throw new Error(`[scheduleRespawn] « ${actor.id} » n'a été spawné d'aucune fiche : \`creature: { id: 'self' }\` ne peut le reconstituer (#1882)`);
  const respawn: ScheduledRespawn = {
    ...(enRoute ? {} : { sceneId: garanti(s.scene, actor.id, 'scène du défunt').id }),
    caster: { id: actor.id, label: actor.label, camp: actor.camp, ...(pos ? { pos: { ...pos } } : {}) },
    summon: { porteur, count: nombre, camp: op.camp, ...(blessures === undefined ? {} : { blessures }), ...(soi ? {} : { naissance: true as const }) },
    ...(source ? { source } : {}),
  };
  const { battle, gameTime } = get();
  const programmee = (delai: number): ScheduledEffect => ({ executeAt: Math.max(gameTime + delai, actor.corpsPerdu?.jusqua ?? 0), cancelFlag: op.cancelFlag, respawn });
  if ('jours' in echeance) set((s: Jeu) => avecLaMinuterie(s, programmee(echeance.jours * MINUTES_PER_DAY), porteurDuFlow(s, actor.id)?.compagnie));
  else if (battle) battle.reconstitutions = [...(battle.reconstitutions ?? []), programmee(echeance.rounds * TIME_COST.combatRound)];
  const surLeChamp = 'jours' in echeance && echeance.jours === 0;
  if (surLeChamp && !enRoute) return [];
  const fait: FaitApplique = { genre: 'presence', cible: actor.id, camp: soi ? campOf(actor) : blocDuCamp(battle ?? {}, campDeLInvoque(battle, actor, op.camp)), raison: soi ? 'reconstitution' : 'invocation', valeur: 1 };
  return [{ sorte: 'differe', echeance: surLeChamp ? 'prochaineScene' : echeance, fait, nom: soi ? nomDe(actor) : refLabel('creatures', op.creature, undefined, get().catalogue) }];
}

/** Le Type de Souffle du Sort et sa ligne de Dégâts : le Type fixé du Sort, sinon celui que donne le Domaine où `caster` le lance,
 *  à défaut son dieu du Chaos, à défaut le Domaine de sa famille d'incantation (`domains.json › famille`), par la table du Sort,
 *  puis par son Domaine des Arcanes (`DomainData.arcane`). LDB 47 l.505 ; CRB 070 l.445-453 */
function typeDuSouffleDuSort(caster: Combatant, spell: SortJoue, souffle: SouffleDuSort, cat: Catalogue): { type?: string; ligne?: LigneDeSouffle } {
  if (spell.breathType) return { type: spell.breathType.id };
  const ouvert = domaineDuLancement(caster, spell, cat);
  const dieu = ouvert === undefined ? chaosDomainOf(caster, cat) : undefined;
  const domaine: string | undefined = ouvert
    ?? (dieu === undefined ? casterTalents(caster, cat).flatMap((talent) => domaineDeLaFamille(talent.kind, cat) ?? [])[0] : undefined);
  const directe = souffle.types?.find((l) => l.domains.some((d) => d === domaine) || l.dieux?.some((d) => d === dieu));
  const type = directe?.type.id ?? entreeDe('domains', domaine, cat)?.arcane?.id;
  return { type, ligne: directe ?? souffle.types?.find((l) => l.type.id === type) };
}

/** L'attaque de Souffle que délivre le Sort `spell` : la manœuvre Souffle de son Type, à ses mesures et à ses Dégâts.
 *  LDB 47 l.505 ; LDB 51 l.17 ; CRB 070 l.441-453 ; CRB 074 l.33 */
export function souffleDuSort(caster: Combatant, spell: SortJoue, souffle: SouffleDuSort, drs: DrsDuCtx, cat: Catalogue): { type?: string; def: ManoeuvreComposee; indice: number } {
  const { type, ligne } = typeDuSouffleDuSort(caster, spell, souffle, cat);
  const composee = souffleDuType(garanti(entreeDe('maneuvers', 'souffle', cat), 'souffle', 'manœuvre du Trait Souffle'), type, undefined, cat);
  const mesure = (f: FormuleSansTirage): number => valeurSansTirage(f, caster, cat);
  const sansDegats = ligne !== undefined && ligne.damage === undefined;
  const { defense, ...sansDefense } = composee;
  return {
    type,
    indice: mesure(souffle.indice) + (ligne?.damage ?? 0) + slBonus(drs, spell.damageParDR),
    def: {
      ...sansDefense,
      ...(souffle.sansOpposition || sansDegats || !defense ? {} : { defense }),
      ...(souffle.range !== undefined ? { range: { plus: mesure(souffle.range) } } : {}),
      ...(souffle.radiusM !== undefined ? { blast: { plus: mesure(souffle.radiusM) } } : {}),
      ...(souffle.fumee !== undefined ? { roundsDeFumee: mesure(souffle.fumee) } : {}),
      ...(sansDegats ? { effects: [] } : {}),
    },
  };
}

/** `c` et les corps qu'il emmène vont au bout de `chemin`, les zones de `traversees` et leurs effets de déplacement joués ; rien n'en est
 *  dépensé. Entré de son gré où l'air manque, `c` a retenu son souffle (`prepareBreathHold`, LDB 18 l.344 ; maison : son
 *  propre déplacement le trouve prêt, une fuite forcée non). Rend si l'un de ces effets a joué (`emettreLeDeplacement`) ou
 *  s'il a éprouvé une barrière ou un seuil (`eprouverLeSeuil`) : il ne s'annule plus. */
export function menerLeCouple(get: Get, set: SetFn, c: Combatant, chemin: Pt[], traversees: Pt[], allure?: 'course'): boolean {
  const battle = garanti(get().battle, c.id, 'combat du déplacement');
  const from = { ...garanti(c.pos, c.id, 'case du mobile') };
  const { catalogue: cat } = get(), fuiteForcee = isActionLocked(c, cat), respirait = !manqueDAir(c, cat);
  if (fuiteForcee) lacherLeBouclierDuBinome(get, set, c); // ZI 44 l.55
  const corps = corpsEntraines(battle, c);
  placerLeCouple(battle, get().scene, c, chemin[chemin.length - 1], cat);
  if (respirait && !fuiteForcee) {
    const passifsProjetes = passifsDesZones(get().scene, battle.combatants, zonesEnJeu({ battle }), cat).get(c.id);
    if (manqueDAir({ ...c, passifsProjetes }, cat)) prepareBreathHold(c, cat);
  }
  displaceSmaller(get, set, mountOf(battle, c) ?? c); // un grand « dégage » les plus petits sous son empreinte (LDB 85 l.374)
  apresLaMarche(get, c, chemin);
  for (const k of corps) get().orienterSelonLeChemin(k.id, chemin);
  for (const k of corps) bus.emit(EVT.ANIM_MOVE, { id: k.id, path: chemin, ...(allure ? { allure } : {}) });
  const auxZones = applyZoneCrossings(get, set, c, from, traversees); // Mur de feu & co (L11) : traverser coûte
  const { scene } = get();
  const eprouve = (!!scene && eprouverLeSeuil(get, set, scene, [from, ...chemin], corps)) || auxZones;
  journaliserLEscalade(get, c, chemin);
  noteApproachMove(c, from); // LDB 21 l.27 — événement EN ATTENTE, scellé quand le déplacement ne se défait plus
  franchirLesPortes(get, set, c, chemin);
  return emettreLeDeplacement(get, set, c) || eprouve;
}
