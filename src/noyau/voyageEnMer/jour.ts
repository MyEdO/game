import type { WorldMap } from '../worldMap';
import type { TravelPlan } from '../devisDeTrajet';
import { baseHoursPerDay } from '../devisDeTrajet';
import { entreeDe, regle } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { propulsionsDuNavire } from '../../engine/shipBuild';
import { RULE_REF } from '../../engine/ruleRefs';
import { MINUTES_PER_DAY } from '../../engine/clock';
import { lighthouseSpotDifficulty, reparationMaritime } from '../../engine/seaNavigation';
import { findWhirlpool } from '../../engine/seaPerils';
import { seJoueAuxRoundsDeCombat } from '../../engine/flowCore';
import type { Combatant } from '../../engine/types';
import type { Suite } from '../pendings/cloture';
import type { CascadeStep } from '../pendings/cascade';
import type { Get, Set } from '../flowTypes';
import { coutureStep, displayStep } from '../etapesSansTest';
import { pousseSi } from '../bandes';
import { idDansLaSequence } from '../rollSeam';
import type { BuiltCascadeStep } from '../stepBrand';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { sourcesDEtats } from '../triggeredEffects';
import { empetrementDuNavire } from './perils';
import { etapeDEquipageOuDuMonde, buildVoyageCrewStep } from './equipage';
import { reparationTemporaireDuNavire } from './reparationTemporaire';
import { buildOverspeedSteps, buildFoulingStep } from './allure';
import { distanceDeReperageDeLEmbuscade, signalDuPortDArrivee, METRES_PAR_MILLE_MARIN, etapeDeLaZoneDeMer, etapesDOrientation } from './orientation';
import type { CrewStepOpts } from './equipage';
import { embuscadeDuLarge } from './abordage';
import type { SeaVoyageState } from './etat';

/** Le navire est dans la zone de mer de son trajet, ou y entre aujourd'hui. SWC 02 l.49 */
const dansLaZoneDeMer = (plan: TravelPlan): boolean => {
  const { kmDone, sea } = plan;
  return sea?.zone !== undefined && kmDone < sea.zone.a && kmDone + millesDuJour(plan) > sea.zone.de;
};

/** Le genre de l'étape où le navire court les risques que ses États ne mettent qu'aux Rounds de combat. MDG 70 l.64, l.108 */
export const ETATS_DU_JOUR = 'mer-etat-du-jour';

/** Les effets de fin de Round des États de `coque` que seuls les Rounds de combat jouent (`seJoueAuxRoundsDeCombat`) : hors bataille, un
 *  jour de route les joue une fois. MDG 70 l.64, l.108 */
export const etatsDuJour = (coque: Combatant | undefined, cat: Catalogue) =>
  (coque ? sourcesDEtats(coque, cat) : []).flatMap(({ effects, stacks }) => {
    const siens = effects.filter((e) => e.trigger === 'onRoundEnd' && seJoueAuxRoundsDeCombat(e.flow));
    return siens.length ? [{ effects: siens, stacks }] : [];
  });

/**
 * Étapes POST-PROGRESSION du jour (crise → embuscade ancrée → signal du port → orientation → extermination →
 * entretien), calculées APRÈS que `applySeaProgress` ait posé `sea.milesToday` du jour (dépendance de
 * l'embuscade/du phare, #275 Ronde 2 cran 3 Décision 2) — appelée par l'applier `'equipage-progression'`
 * (`insert`) ET par `buildSeaDayCascade` quand AUCUN Test de Progression n'a pu s'ouvrir. Fonction de
 * construction : elle rend des étapes et n'ouvre rien. La crise et l'embuscade sans titulaire sont des
 * étapes du monde (`etapeDEquipageOuDuMonde`), que leur applier joue à leur rang, sous le pilote du jour.
 */
export function buildPostProgressionSteps(get: Get): BuiltCascadeStep[] {
  const plan = get().travelPlan!;
  const sea = plan.sea!;
  const worldMap = get().worldMap as WorldMap;
  const route = worldMap?.routes.find((r) => r.id === plan.routeId);
  const out: BuiltCascadeStep[] = [];
  // 6. CRISE en cours (Poursuite MDG 65 l.3 / Tourbillon MDG 67 l.57 ; MDG 72 l.50) : une étape par JOUR, avec ou
  // sans titulaire, sinon la crise reste posée sans jamais resurgir (soft-lock #383).
  if (sea.crisis) {
    const kind = sea.crisis.kind === 'poursuite' ? 'equipage-poursuite' : 'equipage-tourbillon';
    const testTypeId = sea.crisis.kind === 'poursuite' ? 'progression-poursuite' : 'manoeuvre';
    // MDG 67 l.23-25
    const aLaBarre = entreeDe('crewTestTypes', testTypeId, get().catalogue)?.steering;
    const empetre = aLaBarre ? empetrementDuNavire(plan.vehicle!, get().catalogue) : undefined;
    // Le Test d'Évasion d'un Tourbillon (MDG 67 l.55-78) traverse des eaux dangereuses (LDB 10 l.962).
    const evasion = sea.crisis.kind === 'tourbillon' ? garanti(findWhirlpool(sea.crisis.whirlpoolId, get().catalogue), sea.crisis.whirlpoolId, 'tourbillon').evasion : undefined;
    const st = etapeDEquipageOuDuMonde(get, testTypeId, kind, {
      ...(empetre?.penalite.manDR ? { surLeDR: [{ label: empetre.peril.label, famille: 'jet', dr: empetre.penalite.manDR, ref: RULE_REF['echouer-en-mer'] }] } : {}),
      ...(evasion ? { contexte: 'perilDesEaux' as const, difficulty: evasion.difficulty } : {}), // MDG 67 l.72-76
    });
    out.push(st);
    // MDG 69 l.15
    if (aLaBarre) pousseSi(out, reparationTemporaireDuNavire(get, get().travelPlan?.vehicle, st.id));
  }
  // « ÇA VA LÂCHER, CAPITAINE ! » (MDG 62 l.11-32, #443) : la Progression du jour a dépassé M+4
  // (M de conception) → `mer-survitesse`.
  out.push(...buildOverspeedSteps(get));
  // SALISSURES (MDG 62 l.38, #1105) : le Test de la semaine.
  pousseSi(out, buildFoulingStep(get));
  // MDG 69 l.15
  pousseSi(out, reparationTemporaireDuNavire(get, get().travelPlan?.vehicle, `jour-${sea.daysAtSea}`));
  // #212. Embuscade AUTHORÉE à ancrage déterministe : franchissement de l'ancrage ce jour → Test de
  // Perception PUIS abordage (applier `equipage-embuscade`, table `appliers`).
  const ambush = embuscadeDuLarge(sea, route);
  if (ambush) {
    const anchor = Math.max(0, Math.min(1, ambush.at ?? 0.5)) * plan.km;
    if (plan.kmDone + millesDuJour(plan) >= anchor) {
      const distanceVueM = distanceDeReperageDeLEmbuscade(get, ambush);
      const opts: CrewStepOpts = distanceVueM === undefined ? {} : { sense: 'vue', distanceVueM };
      out.push(etapeDEquipageOuDuMonde(get, 'perception', 'equipage-embuscade', opts));
    }
  }
  // MDG 64 l.7
  if (faitRoute(sea)) {
    // 4. Signal du port d'arrivée à portée (dernier jour de mer) → Test de Perception : lumière du phare
    //    (MDG 64 l.33), son du clocher (MDG 64 l.47).
    const signal = signalDuPortDArrivee(get);
    const milesLeft = Math.max(1, plan.km - plan.kmDone - millesDuJour(plan));
    const clocher = signal === 'clocher';
    const spot = signal ? lighthouseSpotDifficulty(milesLeft, clocher, get().catalogue) : null;
    if (spot) {
      const st = buildVoyageCrewStep(get, 'perception', 'equipage-phare', {
        difficulty: spot,
        ...(clocher ? { sense: 'ouie' } : { sense: 'vue', distanceVueM: milesLeft * METRES_PAR_MILLE_MARIN }),
      }); // MDG 64 l.33-47
      pousseSi(out, st);
    }
    // 5. Orientation quotidienne (MDG 64 l.7), + Carte marine (+DR, MDG 80 l.27), ou le Test de la zone de mer où se
    //    trouve le navire (SWC 02 l.49).
    out.push(...(dansLaZoneDeMer(plan) ? [etapeDeLaZoneDeMer(get)] : etapesDOrientation(get)));
    if (etatsDuJour(plan.vehicle, get().catalogue).length)
      out.push(coutureStep({ id: idDansLaSequence(get, ETATS_DU_JOUR, 'travelDay'), kind: ETATS_DU_JOUR, label: t('sv.etatsDuNavire'), icon: 'voyage/navire-a-voile' }));
  }
  // 7. Infestation de la cale : Test étendu d'EXTERMINATION (MDG 73 l.43-49), à la difficulté de l'op `infestation`.
  const infestation = get().vessel?.infestation;
  if (infestation) {
    const st = buildVoyageCrewStep(get, infestation.crewTestType, 'equipage-extermination', { difficulty: infestation.difficulty, extendedDrTarget: infestation.drCible, extendedDrDone: infestation.progres });
    pousseSi(out, st);
  }
  // 9a. Coque endommagée → Test d'équipage d'ENTRETIEN (remplace le Métier à −2 DR, MDG 73 l.61-69), à la Difficulté
  //     de la réparation temporaire (règle maison `mer-reparation-temporaire-reparation-difficulte`, MDG 69 l.13).
  const hull = plan.vehicle!;
  if (hull.wounds.current < hull.wounds.max) {
    const { catalogue } = get();
    const st = buildVoyageCrewStep(get, 'entretien', 'equipage-entretien', {
      difficulty: regle('mer-reparation-temporaire-reparation-difficulte', catalogue),
      surLeDR: [{ label: t('sv.entretienSansMetier'), famille: 'jet', dr: reparationMaritime(catalogue).entretienCrewTestDR, ref: { category: 'regles', id: 'test-equipage-entretien' } }],
    });
    pousseSi(out, st);
  }
  // MDG 67 l.27, MDG 68 l.24, MDG 70 l.21-25
  out.push(coutureStep({ id: 'mer-equipage-au-secours', kind: 'liberation', icon: 'voyage/reparer', label: t('fenetre.recuperation'), meta: { hullId: hull.id } }));
  return out;
}

/** Le reste du jour, la Progression `step` posée : ses étapes ; à bord d'un navire à moteur, derrière la panne que ce Test a
 *  pu causer. MDG 56 l.117 */
export function resteDuJour(get: Get, step: CascadeStep): { insert?: BuiltCascadeStep[]; suite?: Suite } | undefined {
  const { travelPlan, catalogue } = get();
  const coque = travelPlan?.vehicle;
  if (propulsionsDuNavire(coque?.creatureId, coque?.upgrades, coque?.voie, catalogue).some(({ propulsion }) => propulsion.moteur)) {
    return { suite: [...(step.meta?.apresSuite ?? []), { verbe: 'poursuivreLeJourEnMer' }] };
  }
  const insert = buildPostProgressionSteps(get);
  return insert.length ? { insert } : undefined;
}

/** Les milles du jour du trajet `plan`, l'arrêt de son navire déduit. MDG 56 l.117-158 */
export function millesDuJour({ sea, arretDuJour }: TravelPlan): number {
  const milles = sea?.milesToday ?? 0;
  return arretDuJour ? Math.round(milles * (1 - arretDuJour.perdues / MINUTES_PER_DAY)) : milles;
}

export function phaseDeProgressionDuJour(): BuiltCascadeStep {
  return displayStep({
    id: 'merProgressionApresLesEvenements', kind: 'merProgressionChoix',
    label: t('sv.progression'), icon: 'voyage/ancre', worldOwner: true,
    meta: { construireLaProgression: true },
  });
}

/** Le navire a-t-il voyagé ce jour : ni échoué, ni immobilisé par une avarie, ni à l'ancre. MDG 64 l.7 */
export const faitRoute = ({ causeDuJour }: SeaVoyageState): boolean =>
  !causeDuJour || !(causeDuJour.cause === 'echoue' || causeDuJour.cause === 'avaries' || ('ancre' in causeDuJour && causeDuJour.ancre));

/** Le trajet en cours perd la part `part` des prochaines `minutes`, bornées à l'étape du jour. MDG 70 l.41 ; MDG 56 l.117-158 */
export function perdreLeTempsDuTrajet(get: Get, set: Set, minutes: number, part = 1): void {
  const { travelPlan: plan, worldMap } = get();
  if (!plan) return;
  const { arretDuJour = { minutes: 0, perdues: 0, essais: 0 } } = plan;
  const comptees = Math.max(0, Math.min(minutes, (plan.river ? baseHoursPerDay(worldMap) * 60 : MINUTES_PER_DAY) - arretDuJour.minutes));
  set({ travelPlan: { ...plan, arretDuJour: { ...arretDuJour, minutes: arretDuJour.minutes + comptees, perdues: arretDuJour.perdues + comptees * part } } });
}
