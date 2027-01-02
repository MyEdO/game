/**
 * LA PLONGÉE D'UN VÉHICULE : l'ordre de plonger ou de remonter, qui prend effet en fin de Round, la remontée qu'un effet
 * force, l'équipage qui sent venir la limite de la coque, et la plongée d'une traversée, par pas (`pasDePlongee`), celle du navire ou
 * d'une coque qu'il porte et met à l'eau. DPG 30 l.107-119 ; MDG 21 l.31-39 ; #7491
 */
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { estPeriodeDHorloge } from '../engine/clock';
import { catalogueDu } from '../engine/catalogueDu';
import { excesDeProfondeur, isVehicle, voieDePlongee } from '../engine/coque';
import { entreeDeFait, faitDeJauge, type Applique } from '../engine/faits';
import { entreeDeRefus } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { nomDe } from '../engine/nom';
import { campOf, effectivelyHostile } from '../engine/relations';
import { mApresAvarie } from '../engine/shipCritical';
import { etatDeLaJauge, sureteDe } from '../engine/jauges';
import type { Combatant, ShipPoste } from '../engine/types';
import { tireSousLEau } from '../engine/weaponGroup';
import { DIR8_ORDER, DIR8_DELTA } from '../geometry/dir8';
import { MINUTES_PER_DAY } from '../engine/clock';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { garanti } from '../lib/garanti';
import { bus, EVT } from './bus';
import { accueilDuMonde } from './sequenceOuverte';
import { pushStep } from './cascade';
import { pasDeLaReserve, reserveEpuisee, reserveSousHorloge } from './clockHooks';
import { touchActors } from './combatOrParty';
import type { BattleState } from './etatDeBataille';
import type { Jeu } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import { entrepris } from './gardesDuTest';
import { refuserGeste } from './refusVisible';
import { estAmarree } from './grappins';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { equipageApte, inBattleId } from './monde/combatants';
import { footprintChebyshev, footprintN, footprintTiles, footprintsOverlap } from './monde/footprint';
import { tileAt, type Scene } from './monde/scene';
import { eauxDeLaPlongee, motifDeSeparation, poserLAltitude, shipOfCrew, translaterFormation } from './monde/shipPostes';
import type { CascadeStep } from './pendings/cascade';
import { choiceStep, idDansLaSequence, monoStep, ouvrirLEtape } from './rollSeam';
import { coqueDuNavireDeCampagne, persistHullWounds } from './voyageEnMer/coque';
import { vogueDeNuit } from './voyageEnMer/croisiere';
import { millesDeCroisiere } from './voyageEnMer/traversee';
import { navigationDuNavire } from './shipCrew';
import { propulsionEnJeu } from './conseilDeBord';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { avancerLeTrajet } from './travelFlow';
import { coqueDuVehicule, type VehiculePossede } from './attelage';
import { vivantsABord } from './triggeredEffects';
import { possessionLaOuEstLeGroupe } from './compagnies';
import type { GestesDe } from './classesDesActions';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['limiteALaBarre', 'limiteALaMachine', 'choixDeRemonter', 'plongeeEnMer'] as const;

/** La voie où plonge `coque`. */
const voieSousLEau = (coque: Combatant, cat: Catalogue) => entreeDe('voiesDeDeplacement', voieDePlongee(coque.creatureId, cat), cat);

/** Les minutes d'un pas de plongée de `coque` : celles d'un Test de pression de sa voie. DPG 30 l.119 */
function pasDePlongee(coque: Combatant, cat: Catalogue): number {
  const periode = voieSousLEau(coque, cat)?.pression?.effects[0].tousLes;
  return garanti(estPeriodeDHorloge(periode) && 'minutes' in periode ? periode.minutes : undefined, coque.id, 'minutes de la pression de la voie');
}

type Etat = Pick<Jeu, 'battle' | 'scene'> & Partial<CatalogueDeLaPartie>;

/** Le véhicule `vehicleId` n'avance-t-il par aucune de ses propulsions : un câble le tient ? MDG 21 l.31-39 */
const tenuParUnCable = (vehicleId: string | undefined, cat: Catalogue): boolean => !!entreeDe('vehicles', vehicleId, cat)?.propulsions?.every(({ m }) => m === 0);

/** La coque que mène `active`, elle-même ou celle qui le porte, si son véhicule plonge ; sinon celle de son camp que la sienne touche et
 *  descend au bout de son câble (`tenuParUnCable`, valeur maison). DPG 30 l.107 ; MDG 21 l.31-39 */
export function coqueQuiPlonge(battle: Pick<BattleState, 'combatants'>, active: Combatant, cat: Catalogue): Combatant | undefined {
  const bord = [active, shipOfCrew(battle.combatants, active.id)].filter((c) => !!c && isVehicle(c)), plonge = (c: Combatant | undefined) => !!c && !!voieDePlongee(c.creatureId, cat);
  const coque = bord.find(plonge) ?? battle.combatants.find((c) => isVehicle(c) && plonge(c) && tenuParUnCable(c.creatureId, cat)
    && bord.some((b) => b?.pos && c.pos && footprintChebyshev(b.pos, footprintN(b, cat), c.pos, footprintN(c, cat)) <= 1));
  return coque && campOf(coque) === campOf(active) ? coque : undefined;
}

/** La profondeur où `coque` descend d'un ordre : une fois de plus la profondeur sûre de son véhicule. DPG 30 l.115, l.119 */
const profondeurSuivante = (coque: Combatant, cat: Catalogue): number =>
  (coque.altitude ?? 0) - garanti(entreeDe('vehicles', coque.creatureId, cat)?.profondeurSure, coque.id, 'profondeur sûre');

/** Ce qui empêche `coque` de plonger d'où elle est : ses lignes d'abordage, ses ponts posés sur la scène, le défaut d'eau sous elle, ou
 *  quelqu'un sur son pont qui n'est pas de son bord. DPG 30 l.107 */
export function refusDePlonger(s: Etat, coque: Combatant): RaisonDuRefus | null {
  const { battle, scene } = s, cat = catalogueDu(s);
  const { pos, altitude = 0 } = coque;
  if (!battle || !pos) return null;
  if (estAmarree(battle, coque.id, cat)) return { motif: 'navireAmarre', navire: nomDe(coque) };
  const cases = footprintTiles(pos, footprintN(coque, cat)), eaux = eauxDeLaPlongee(coque.creatureId, cat);
  if (coque.surSesPonts || (scene && !cases.every(({ x, y }) => eaux.has(tileAt(scene, x, y, 0, cat))))) return { motif: 'sansEauSousLaCoque', qui: nomDe(coque) };
  const dehors = altitude === 0 ? battle.combatants.find((c) => c.pos && !c.dead && !isVehicle(c) && !c.altitude && (coque.crewIds?.includes(c.id) ? effectivelyHostile(c, coque) : footprintsOverlap(c.pos, footprintN(c, cat), pos, footprintN(coque, cat)))) : undefined;
  return dehors ? { motif: 'pontOccupe', qui: nomDe(dehors) } : null;
}

const poserLesOrdres = (set: SetFn, battle: BattleState, profondeurs: BattleState['profondeurs']): void => set({ battle: { ...battle, profondeurs } });

/** Pose la formation de `coque` à la première place libre autour d'elle, la sienne d'abord. */
function seFairePlace({ combatants }: BattleState, scene: Scene, coque: Combatant, cat: Catalogue = catalogueDuProcessus()): void {
  const bord = [coque.id, ...(coque.crewIds ?? [])], n = footprintN(coque, cat);
  for (let r = 0; r <= Math.max(scene.dimensions.w, scene.dimensions.h); r += 1) {
    for (const d of r ? DIR8_ORDER : DIR8_ORDER.slice(0, 1)) {
      if (translaterFormation(combatants, scene, bord, ({ x, y, ...reste }) => ({ ...reste, x: x + DIR8_DELTA[d].gx * r, y: y + DIR8_DELTA[d].gy * r }), cat)) return;
    }
    if (r > n + combatants.length * n) return;
  }
}

/** Porte `coque` et son bord à `pieds` de la surface, en bataille comme en route, sur une place libre à cette profondeur. DPG 30 l.107 */
export function changerDeProfondeur(get: Get, set: SetFn, coque: Combatant, pieds: number): Applique {
  const { battle, scene, catalogue } = get();
  const avant = coque.altitude ?? 0;
  if (avant === pieds) return [];
  const pressee = excesDeProfondeur(coque, catalogue) > 0;
  if (inBattleId(battle, coque.id)) {
    poserLAltitude(battle!.combatants, coque, pieds);
    if (scene) seFairePlace(battle!, scene, coque, catalogue);
  } else {
    poserLAltitude([], coque, pieds);
    persistHullWounds(get, set, coque);
  }
  set(touchActors(get()));
  bus.emit(EVT.SCENE_DIRTY);
  if (!pressee && excesDeProfondeur(coque, catalogue) > 0) sentirLaLimite(get, set, coque);
  return [entreeDeFait(coque, faitDeJauge(coque, 'altitude', pieds - avant, pieds))];
}

/** Ramène `coque` à la surface sur-le-champ, son ordre de profondeur oublié ; rien à la surface ni en vol. DPG 30 l.115 */
export function forcerLaRemontee(get: Get, set: SetFn, coque: Combatant): Applique {
  if ((coque.altitude ?? 0) >= 0) return [];
  const { battle } = get();
  if (battle?.profondeurs?.[coque.id] !== undefined) {
    const { [coque.id]: _oubliee, ...profondeurs } = battle.profondeurs;
    poserLesOrdres(set, battle, profondeurs);
  }
  return changerDeProfondeur(get, set, coque, 0);
}

/** Note l'ordre de porter `coque` un cran plus bas, ou à la surface : il prend effet en fin de Round. DPG 30 l.107, l.111 */
export function ordonnerLaProfondeur(get: Get, set: SetFn, coque: Combatant, sens: 'plonger' | 'remonter'): void {
  const battle = garanti(get().battle, coque.id, 'combat de la plongée');
  poserLesOrdres(set, battle, { ...battle.profondeurs, [coque.id]: sens === 'plonger' ? profondeurSuivante(coque, get().catalogue) : 0 });
}

/** Rester sous la surface perdrait-il `coque` : sa réserve finit avec le Round, ou elle est sous sa profondeur sûre ? DPG 30 l.115-119 */
export function doitRemonter(s: Jeu & Partial<CatalogueDeLaPartie>, coque: Combatant): boolean {
  const cat = catalogueDu(s), reserve = reserveSousHorloge(coque, s), surete = reserve && sureteDe(coque, reserve, cat);
  return excesDeProfondeur(coque, cat) > 0 || (!!surete && etatDeLaJauge(coque.jauges, reserve).score <= surete.min);
}

/** Les pièces en état de `coque` qui tirent sous l'eau, une munition encore à leur coffre s'il est tenu. DPG 30 l.107 */
export const piecesSousLEau = (coque: Combatant, cat: Catalogue): ShipPoste[] =>
  (coque.postes ?? []).filter(({ item, horsService, ammo }) => !horsService && !item.destroyed && tireSousLEau(item, cat) && (!ammo || ammo.some((m) => (m.qty ?? 0) > 0)));

/** L'IA ordonne-t-elle à `coque`, à la surface, de plonger : une de ses pièces y frappe une coque de `cibles`, et rien ne l'en
 *  empêche ni ne la ramènerait aussitôt, la moitié de sa réserve au moins devant elle (maison). DPG 30 l.107-119, l.151 */
export function veutPlonger(s: Jeu & Partial<CatalogueDeLaPartie>, coque: Combatant, cibles: readonly Combatant[]): boolean {
  const { battle } = s, cat = catalogueDu(s);
  if (!battle || coque.altitude || battle.profondeurs?.[coque.id] !== undefined || !voieDePlongee(coque.creatureId, cat)) return false;
  const atteinte = piecesSousLEau(coque, cat).some(({ item }) => cibles.some((c) => isVehicle(c) && !motifDeSeparation(battle.combatants, coque, c, cat, item.uid)));
  const reserve = reserveSousHorloge(coque, s), surete = reserve && sureteDe(coque, reserve, cat);
  return atteinte && !refusDePlonger(s, coque) && (!surete || etatDeLaJauge(coque.jauges, reserve).score - surete.min >= (reserve.base - surete.min) / 2);
}

// ── L'équipage sent venir la limite ──────────────────────────────────────────────────────────────

/** L'équipage apte de `coque` : ses gens (`vivantsABord`), de son camp. */
const quiSentLaLimite = (get: Get, coque: Combatant): Combatant[] => {
  return equipageApte(vivantsABord(get(), coque, get().catalogue).filter((c) => campOf(c) === campOf(coque)), get().catalogue);
};

/** Le Test de la barre, puis celui de la machine, avant que la coque n'ait le sien à jouer. DPG 30 l.119 */
function etapeDeLaLimite(get: Get, coque: Combatant, kind: 'limiteALaBarre' | 'limiteALaMachine'): BuiltCascadeStep | undefined {
  const { catalogue } = get();
  const membres = quiSentLaLimite(get, coque);
  if (!membres.length) return undefined;
  const pression = garanti(voieSousLEau(coque, catalogue)?.pression, coque.id, 'pression de la voie');
  return monoStep({
    id: idDansLaSequence(get, kind, 'test'), kind, label: t(`plongee.${kind}`), icon: 'action/tenir-la-barre', difficulty: pression.anticipation.difficulty,
    stake: stakeRef('combat', 'limite-de-profondeur', undefined, catalogue), meta: { hullId: coque.id },
    groupe: { membres }, test: { skill: kind === 'limiteALaBarre' ? navigationDuNavire(get, coque) : pression.anticipation.machine },
  }, catalogue);
}

/** Ouvre le Test de la barre, quand le bord a de quoi passer aussi celui de la machine. DPG 30 l.119 */
function sentirLaLimite(get: Get, set: SetFn, coque: Combatant): void {
  const step = etapeDeLaLimite(get, coque, 'limiteALaBarre');
  if (step && etapeDeLaLimite(get, coque, 'limiteALaMachine')) pushStep(set, step, accueilDuMonde);
}

const coqueDeLEtape = (get: Get, step: CascadeStep): Combatant | undefined =>
  inBattleId(get().battle, step.meta?.hullId) ?? [get().travelPlan?.vehicle, get().travelPlan?.aLEau].find((c) => c?.id === step.meta?.hullId);

/** Les deux Tests réussis disent la limite et offrent de remonter avant le premier Test de la coque. DPG 30 l.119 */
function choixDeRemonter(get: Get, coque: Combatant, qui: string): BuiltCascadeStep | undefined {
  const { catalogue } = get();
  const fiche = entreeDe('vehicles', coque.creatureId, catalogue);
  const limite = { pieds: fiche?.profondeurSure ?? 0, profondeur: -(coque.altitude ?? 0), minutes: pasDePlongee(coque, catalogue) };
  return choiceStep({
    id: idDansLaSequence(get, 'choixDeRemonter'), kind: 'choixDeRemonter', icon: 'interface/attention', actorId: qui, label: t('plongee.limite', limite),
    options: [{ key: 'remonter', label: t('plongee.remonter') }, { key: 'rester', label: t('plongee.rester'), detail: t('plongee.rester.detail', limite) }],
    defaultChoice: 'remonter', meta: { hullId: coque.id },
  });
}

// ── En mer, par pas de plongée ───────────────────────────────────────────────────────────────

/** Le véhicule qui plonge que le groupe a avec lui sur le navire de campagne, sa coque encore entière. MDG 21 l.31-39 */
const plongeurEmbarque = (s: EtatDePlongee, cat: Catalogue): VehiculePossede | undefined => s.possessions.find((p): p is VehiculePossede =>
  p.nature === 'vehicule' && !p.destroyed && !!voieDePlongee(p.vehicleId, cat) && p.wounds?.current !== 0 && possessionLaOuEstLeGroupe(s, p));

/** Ce qui plonge en mer : le navire de campagne, sinon la coque qu'il a mise à l'eau, sinon le véhicule qu'il porte (`plongeurEmbarque`) ;
 *  `null` : rien ne plonge. DPG 30 l.107 ; MDG 21 l.31-39 */
export function plongeurEnMer(s: EtatDePlongee): { coque: Combatant } | { embarque: VehiculePossede } | null {
  const cat = catalogueDu(s), navire = coqueDuNavireDeCampagne(s.travelPlan, s.vessel);
  if (!navire || !s.travelPlan?.sea) return null;
  const coque = voieDePlongee(navire.creatureId, cat) ? navire : s.travelPlan.aLEau;
  const embarque = coque ? undefined : plongeurEmbarque(s, cat);
  return coque ? { coque } : embarque ? { embarque } : null;
}

type EtatDePlongee = Pick<Jeu, 'travelPlan' | 'vessel' | 'possessions' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'> & Partial<CatalogueDeLaPartie>;

/** Ce qui empêche le groupe de plonger en route (`plongeurEnMer`) ; `null` : la fenêtre de plongée s'ouvre. DPG 30 l.107 */
export function refusDePlongerEnMer(s: EtatDePlongee & Pick<Jeu, 'battle' | 'pendingCascade'>): RaisonDuRefus | null {
  if (!plongeurEnMer(s)) return { motif: 'plongeeHorsDeLaMer' };
  return s.battle || s.pendingCascade ? { motif: 'mainTenue' } : null;
}

/** Met à l'eau le véhicule embarqué `p` : ceux du groupe qui sont en état y montent, à ses places. MDG 21 l.31-39 */
function mettreALEau(get: Get, set: SetFn, p: VehiculePossede): Combatant {
  const { catalogue, party } = get(), plan = garanti(get().travelPlan, p.uid, 'traversée de la plongée');
  const aLEau: Combatant = { ...garanti(coqueDuVehicule(p, catalogue), p.uid, 'coque à mettre à l’eau'), camp: 'groupe', crewIds: equipageApte(party, catalogue).slice(0, placesDe(p.vehicleId, catalogue)).map((h) => h.id) };
  set({ travelPlan: { ...plan, aLEau } });
  return aLEau;
}

const placesDe = (vehicleId: string | undefined, cat: Catalogue): number => entreeDe('vehicles', vehicleId, cat)?.bords?.reduce((n, b) => n + b.places, 0) ?? Infinity;

/** Hisse à bord la coque mise à l'eau, dans l'état qu'elle a (`persistHullWounds`). MDG 21 l.31-39 */
function hisserABord(get: Get, set: SetFn, coque: Combatant): void {
  persistHullWounds(get, set, coque);
  const { aLEau: _hissee, ...plan } = garanti(get().travelPlan, coque.id, 'traversée de la plongée');
  set({ travelPlan: plan });
}

/** À la surface, ceux du groupe qui montent dans la coque mise à l'eau ou en descendent, au choix du joueur, à ses places. MDG 21 l.31-39 */
function embarquements(get: Get, coque: Combatant): { key: string; label: PlayerText }[] {
  const { travelPlan, party, catalogue } = get(), abord = coque.crewIds ?? [];
  if (coque !== travelPlan?.aLEau || coque.altitude) return [];
  return equipageApte(party, catalogue).flatMap((h) => (abord.includes(h.id) || abord.length < placesDe(coque.creatureId, catalogue)
    ? [{ key: CLE_DE_MEMBRE + h.id, label: t(abord.includes(h.id) ? 'plongee.descendDeBord' : 'plongee.monteABord', { qui: nomDe(h), coque: nomDe(coque) }) }] : []));
}

const CLE_DE_MEMBRE = 'membre/';

/** Le choix du prochain pas : descendre, tenir sa profondeur, ou remonter ; et qui s'y tient (`embarquements`). DPG 30 l.107-119 */
function etapeDePlongee(get: Get, coque: Combatant): BuiltCascadeStep | undefined {
  const { catalogue, party } = get();
  const altitude = coque.altitude ?? 0, minutes = pasDePlongee(coque, catalogue);
  const qui = (equipageApte(party, catalogue)[0] ?? party[0]).id, mise = coque === get().travelPlan?.aLEau;
  return choiceStep({
    id: idDansLaSequence(get, 'plongeeEnMer'), kind: 'plongeeEnMer', icon: 'action/tenir-la-barre', actorId: qui, meta: { hullId: coque.id },
    label: altitude < 0 ? t('plongee.profondeur', { pieds: -altitude }) : t('plongee.enSurface'),
    options: [
      ...(mise && !coque.crewIds?.length ? [] : [{ key: 'plonger', label: t('plongee.descendre', { pieds: -profondeurSuivante(coque, catalogue) }), detail: t(mise ? 'plongee.pasAuFond' : 'plongee.pas', { minutes }) }]),
      ...embarquements(get, coque),
      ...(altitude < 0 ? [{ key: 'rester', label: t('plongee.rester'), detail: t(mise ? 'plongee.pasAuFond' : 'plongee.pas', { minutes }) }] : []),
      { key: 'remonter', label: t(altitude < 0 ? 'plongee.remonter' : mise ? 'plongee.hisser' : 'plongee.resterEnSurface') },
    ],
    defaultChoice: 'remonter',
  });
}

/** Ouvre la plongée en route (`etapeDePlongee`) de ce qui plonge (`plongeurEnMer`). */
function plongerEnMer(get: Get, set: SetFn): void {
  const refus = refusDePlongerEnMer(get());
  if (refus) return void refuserGeste(get, set, refus);
  const plongeur = garanti(plongeurEnMer(get()), 'plongee', 'coque qui plonge');
  const step = etapeDePlongee(get, 'coque' in plongeur ? plongeur.coque : mettreALEau(get, set, plongeur.embarque));
  if (step) ouvrirLEtape(get, set, step, t('plongee.titre'));
}

/** Les actions que `creerActionsDeLaPlongee` joue. */
export interface ActionsDeLaPlongee {
  /** La plongée du navire de campagne en mer, par pas de dix minutes (`plongee.plongerEnMer`). DPG 30 l.107-119 */
  plongerEnMer: () => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  plongerEnMer: { classe: 'monde', sujets: [] },
} as const satisfies GestesDe<ActionsDeLaPlongee>;

export const creerActionsDeLaPlongee = (get: Get, set: SetFn) => ({ plongerEnMer: () => plongerEnMer(get, set) });

/** Un pas sous l'eau : la route de la coque à son Mouvement de plongée, puis un pas (`pasDePlongee`) au plus, moins quand l'air s'épuise avant, un
 *  Round à la fois sans air. DPG 30 l.115-119 ; MDG 78 l.56-69 */
function faireUnPas(get: Get, set: SetFn, coque: Combatant): BuiltCascadeStep[] {
  const { catalogue } = get(), minutes = reserveEpuisee(get()) ? 1 : pasDeLaReserve(get, pasDePlongee(coque, catalogue)), plan = garanti(get().travelPlan, coque.id, 'traversée de la plongée');
  const { m, avarie } = propulsionEnJeu(get, coque);
  const milles = avarie.bloque ? 0 : (millesDeCroisiere(mApresAvarie(m, avarie), vogueDeNuit(get, coque), catalogue) * minutes) / MINUTES_PER_DAY;
  set({ travelPlan: { ...plan, kmDone: Math.min(plan.km, plan.kmDone + milles) } });
  return avancerLeTrajet(get, minutes, 'plongee');
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    limiteALaBarre: entrepris((get, _set, step) => {
      const coque = coqueDeLEtape(get, step);
      if (!step.result?.success || !coque) return;
      const suite = etapeDeLaLimite(get, coque, 'limiteALaMachine');
      return suite && { insert: [suite] };
    }),
    limiteALaMachine: entrepris((get, _set, step) => {
      const coque = coqueDeLEtape(get, step);
      if (!step.result?.success || !coque) return;
      const suite = choixDeRemonter(get, coque, step.actorId ?? get().party[0].id);
      return suite && { insert: [suite] };
    }),
    choixDeRemonter: (get, set, step) => {
      const coque = coqueDeLEtape(get, step);
      return step.chosen === 'remonter' && coque ? { applique: forcerLaRemontee(get, set, coque) } : undefined;
    },
    plongeeEnMer: (get, set, step) => {
      const coque = coqueDeLEtape(get, step);
      if (!step.chosen || !coque) return;
      if (step.chosen.startsWith(CLE_DE_MEMBRE)) {
        const id = step.chosen.slice(CLE_DE_MEMBRE.length), abord = coque.crewIds ?? [];
        coque.crewIds = abord.includes(id) ? abord.filter((x) => x !== id) : [...abord, id];
        set({ travelPlan: { ...garanti(get().travelPlan, coque.id, 'traversée de la plongée') } });
        const suite = etapeDePlongee(get, coque);
        return suite && { insert: [suite] };
      }
      if (step.chosen === 'remonter') {
        const applique = forcerLaRemontee(get, set, coque);
        if (coque === get().travelPlan?.aLEau) hisserABord(get, set, coque);
        return { applique };
      }
      const applique = step.chosen === 'plonger' ? changerDeProfondeur(get, set, coque, profondeurSuivante(coque, get().catalogue)) : [];
      const suite = etapeDePlongee(get, coque);
      return { applique, insert: [...faireUnPas(get, set, coque), ...(suite ? [suite] : [])] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  crochetsDeCombat: [{
    // DPG 30 l.107, l.111
    id: 'plongee', phase: 'onRoundEnd', order: 85,
    run: ({ get, set, battle, sink }) => {
      const { profondeurs } = battle;
      if (!profondeurs) return;
      poserLesOrdres(set, battle, undefined);
      for (const [id, pieds] of Object.entries(profondeurs)) {
        const coque = inBattleId(battle, id);
        if (!coque || coque.dead) continue;
        const refus = pieds < 0 ? refusDePlonger(get(), coque) : null;
        if (refus) { sink(entreeDeRefus(refus), coque); continue; }
        for (const e of changerDeProfondeur(get, set, coque, pieds)) sink(e, coque);
      }
    },
  }],
} satisfies FragmentDeTables;
