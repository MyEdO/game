import { chargeDuNavireDeCampagne } from '../carriers';
import { noteEvent } from '../evenementDuJour';
import { propulsionEnJeu, effetDuVentDuJour } from '../shipCrew';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { hullShipSize, procedureDeLaVoie, voieEnVigueur } from '../../engine/coque';
import { valeurLiee } from '../../engine/formule';
import { entreeSansObjet } from '../../engine/ops/sansObjet';
import type { Formula } from '../../engine/ops/formules';
import { MINUTES_PER_DAY } from '../../engine/clock';
import { windAdjustedM } from '../../engine/navigationAuVent';
import { foulingEffects } from '../../engine/seaNavigation';
import { hasCondition, poserLEtat, sourceDeLEtat } from '../../engine/conditions';
import { findSeaHazard, findWhirlpool, penaliteDEmpetrement } from '../../engine/seaPerils';
import type { SeaHazardDef } from '../../engine/seaPerils';
import { cargoOverload, modificateursApresUnEvenement, evitementDuPeril, sommeDesModificateurs } from '../../engine/seaVoyage';
import type { SeaEventDef } from '../../engine/seaVoyage';
import { navalMoveMod, contenanceDuNavire } from '../../engine/navalTraits';
import { mApresAvarie } from '../../engine/shipCritical';
import type { PropulsionEnVigueur } from '../../engine/shipCritical';
import { jouerFlowEntier, MAIN_RENDUE } from '../effets/marche';
import { runFlow } from '../effets/effets';
import { lierLaSuite } from '../effets/ops';
import { cloturer } from '../effets/suites';
import type { Combatant } from '../../engine/types';
import type { Cloture } from '../pendings/cloture';
import type { CascadeStep, CascadeTableResult } from '../pendings/cascade';
import type { Get, Set } from '../flowTypes';
import { worldStep, stepDetail } from '../rollSeam';
import { accueilDuMonde, pushStep } from '../cascade';
import { dataLabel } from '../../data/schemas/dataLabel';
import { t } from '../../i18n';
import { coqueParId } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { referentDeScene } from '../navireOps';
import type { PlayerText } from '../../i18n/playerText';
import { entreeDeCompte, entreeDeJalon } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import type { Applique } from '../../engine/faits';
import { meteoDuJour, noteSeaLine, patchSea } from './journal';
import { SEA_BOARD_EVENT_TABLE, CHANCE_D_EMPETREMENT, CHANCE_D_ECHOUAGE } from './tirages';
import { blessuresDeCoqueARestaurer } from './croisiere';
import { damageVesselHull, persistHullWounds } from './coque';
import { detroitTraverse } from './detroit';

/** Le M du jour de la propulsion en vigueur (`propulsionEnJeu`), au vent et aux modificateurs du navire ; `null` : elle ne
 *  meut pas sous ce vent, et rien ne remorque le navire. MDG 13 l.261-299, l.708-716, l.749-754 ; MDG 12 l.72-77, l.248-266, l.293 */
export function effectiveSeaM(get: Get): { m: number | null; propulsion: PropulsionEnVigueur; affaler: boolean } {
  const { travelPlan, vessel, catalogue: cat, gameTime } = get();
  const plan = travelPlan!;
  const sea = plan.sea!;
  const hull = plan.vehicle!;
  const propulsion = propulsionEnJeu(get, hull);
  const { propulsion: { vent }, avarie } = propulsion;
  const croisiere = propulsion.m + navalMoveMod(hull, cat);
  const fouling = foulingEffects(vessel?.fouling?.niveau ?? 0, cat);
  // Forcer le rythme (MDG 13 l.95-107) : le bonus de M du jour n'est acquis que si le Test du jour a été RÉUSSI
  // ('reussite' — posé par la boucle à l'étape Progression).
  const pace = sea.paceToday === 'reussite' ? sea.forcePace ?? 0 : 0;
  // Surcharge de la cale (MDG 12 l.74-76) : −1/−2/−3 M par palier d'Encombrement supplémentaire.
  const overloadM = cargoOverload(chargeDuNavireDeCampagne(get(), cat), contenanceDuNavire(hull.creatureId, hull.upgrades, cat), procedureDeLaVoie(voieEnVigueur(hull, plan, cat), cat), cat).mMod;
  // MDG 13 l.485-487
  const entangleM = empetrementDuNavire(hull, cat)?.penalite.mMod ?? 0;
  // Modificateurs d'événement posés sur le navire (op `navireMod`) : MDG 15 l.151, l.153, l.170
  const modsM = sommeDesModificateurs(vessel?.modificateurs, gameTime, 'm');
  const baseM = croisiere + fouling.mMod + modsM + pace + overloadM + entangleM;
  const cell = effetDuVentDuJour(hull, { heading: sea.heading, ...meteoDuJour(sea) }, cat);
  const mAuVent = windAdjustedM(Math.max(0, baseM), cell, vent);
  return {
    m: avarie.bloque ? 0 : propulsion.remorque ? propulsion.remorque.m : mAuVent === null ? null : mApresAvarie(mAuVent, avarie),
    propulsion,
    affaler: !!cell.affaler && vent === 'voiles',
  };
}

// ── Événements de bord (ch.15 l.132-236) — application MÉCANIQUE par `consequence` ──

/** Applique l'événement de bord `event` : le pose au jour (`noteEvent`), puis joue sa conséquence. MDG 15 l.133 */
export function resolveBoardEvent(get: Get, set: Set, event: SeaEventDef, tiree: CascadeTableResult | null | undefined): void {
  // MDG 15 l.89, l.170
  const vessel = get().vessel;
  if (vessel?.modificateurs?.some((m) => m.jusqua === 'evenementDeBord')) set({ vessel: { ...vessel, modificateurs: modificateursApresUnEvenement(vessel.modificateurs) } });
  noteEvent(get, set, { source: { table: SEA_BOARD_EVENT_TABLE, id: event.id }, title: event.label, text: event.desc, ...(tiree ? { jet: { naturel: tiree.roll, effectif: tiree.die } } : {}) });
  if (!event.consequence) return;
  if (!event.infligeUsure || !vessel) {
    jouerFlowEntier(runFlow(get, set, event.consequence, event.label));
    return;
  }
  const avant = blessuresDeCoqueARestaurer(vessel, get().catalogue).current;
  cloturer(get, set, runFlow(get, set, event.consequence, event.label), [{ verbe: 'compterLUsure', avant }]);
}

/** Les Blessures que la coque du navire de campagne a perdues depuis `avant` comptent comme Usure. MDG 15 l.158 */
export function compterLUsure(get: Get, set: Set, avant: number): void {
  const vessel = get().vessel;
  if (!vessel) return;
  const perte = avant - blessuresDeCoqueARestaurer(vessel, get().catalogue).current;
  if (perte > 0) set({ vessel: { ...vessel, usure: (vessel.usure ?? 0) + perte } });
}

/** Le navire HEURTE le péril `hazardId` (op `perilDeMer`) : Dégâts = Indice de Collision du péril + M du
 *  navire, puis la chance d'empêtrement ou d'Échouage que la donnée du péril porte, au dé du monde ; un
 *  modificateur du navire qui l'évite (`navireMod.evite`) l'écarte. Rend les lignes. MDG 13 l.444, l.469-497 ;
 *  MDG 15 l.150, l.171 */
export function heurterLePeril(get: Get, set: Set, coque: Combatant, hazardId: string): EntreeDuJournal[] {
  const hazard = garanti(findSeaHazard(hazardId, get().catalogue), hazardId, 'péril en mer');
  const evite = evitementDuPeril(get().vessel?.modificateurs, get().gameTime, hazard.id);
  if (evite) return [entreeSansObjet(coque, { op: 'perilDeMer', peril: hazard.id, evitePar: dataLabel(evite.label) })];
  garanti(get().travelPlan?.sea, hazardId, 'navire en mer');
  const eff = effectiveSeaM(get);
  // MDG 13 l.444/473-497
  const j = damageVesselHull(get, set, coque, hazard.ic + (eff.m ?? 1), { label: hazard.label });
  const [kind, cible, risque] = hazard.entangleChancePct != null
    ? [CHANCE_D_EMPETREMENT, hazard.entangleChancePct, t('step.empetrement')] as const // MDG 13 l.483
    : [CHANCE_D_ECHOUAGE, hazard.strandChancePct, t('step.echouage')] as const; // MDG 13 l.495, l.497
  if (cible != null) {
    pushStep(set, (rang) => worldStep({
      id: `${kind}-${rang}`, kind, worldOwner: true, icon: 'voyage/vague', label: stepDetail(dataLabel(hazard.label), risque), cible,
      verdict: { reussite: t('seuil.survient'), echec: t('seuil.evite') }, meta: { perilId: hazard.id, hullId: coque.id },
    }), accueilDuMonde);
  }
  return j;
}

/** La chance de l'étape `step` est tombée : son péril pose l'État `id` sur la coque heurtée. MDG 13 l.469-497 */
export function subirLePeril(get: Get, set: Set, step: CascadeStep, id: typeof ECHOUE | typeof EMPETRE_NAVIRE): { applique: Applique } | undefined {
  const coque = coqueParId(get(), String(step.meta?.hullId));
  if (!step.result?.success || !coque || !get().travelPlan?.sea) return undefined;
  const perilId = String(step.meta?.perilId);
  const applique = poserLePerilSurLaCoque(get, set, coque, id, garanti(findSeaHazard(perilId, get().catalogue), perilId, 'péril en mer'));
  noteSeaLine(get, set, applique);
  return { applique };
}

export const ECHOUE = 'echoue';
export const EMPETRE_NAVIRE = 'empetre-navire';

/** Pose sur la coque de trajet `coque` l'État `id` du péril `peril`, qui en garde la source. MDG 13 l.471, l.483-489 */
function poserLePerilSurLaCoque(get: Get, set: Set, coque: Combatant, id: typeof ECHOUE | typeof EMPETRE_NAVIRE, peril: SeaHazardDef): Applique {
  const a = poserLEtat<string>(coque, id, 1, get().catalogue, { auteur: peril.id, source: { libelle: dataLabel(peril.label) } });
  persistHullWounds(get, set);
  return a;
}

/** Le péril que l'État `id` de la coque `coque` désigne ; `undefined` sans cet État. MDG 13 l.471, l.483-489 */
export function perilDeLEtat(coque: Combatant, id: typeof ECHOUE | typeof EMPETRE_NAVIRE, cat: Catalogue): SeaHazardDef | undefined {
  const perilId = hasCondition(coque, id, cat) ? sourceDeLEtat(coque, id) : null;
  return perilId === null ? undefined : garanti(findSeaHazard(perilId, cat), perilId, 'péril de l’État du navire');
}

/** Le péril où la coque `coque` est empêtrée et les pénalités de sa Taille ; `undefined` si elle ne l'est pas.
 *  MDG 13 l.485-487 */
export function empetrementDuNavire(coque: Combatant, cat: Catalogue): { peril: SeaHazardDef; penalite: { manDR: number; mMod: number } } | undefined {
  const peril = perilDeLEtat(coque, EMPETRE_NAVIRE, cat);
  return peril && { peril, penalite: penaliteDEmpetrement(peril, garanti(hullShipSize(coque, cat), coque.creatureId, 'Taille du navire empêtré')) };
}

/** Un TOURBILLON aspire le navire à la périphérie de sa zone (op `perilDeMer`) : la crise d'évasion s'ouvre,
 *  nommée `label`. Rend les lignes. MDG 13 l.512-535 ; MDG 15 l.136, l.139 */
export function entrerDansLeTourbillon(get: Get, set: Set, whirlpoolId: string, label: string): EntreeDuJournal[] {
  const w = garanti(findWhirlpool(whirlpoolId, get().catalogue), whirlpoolId, 'tourbillon');
  garanti(get().travelPlan?.sea, whirlpoolId, 'navire en mer');
  patchSea(get, set, { crisis: { kind: 'tourbillon', label, whirlpoolId: w.id, need: w.evasion.drCible, progress: 0 } });
  // MDG 13 l.526
  return [entreeDeJalon({ flux: 'tourbillon', moment: 'ouverture', tourbillon: { id: w.id, nom: w.label }, cible: w.evasion.drCible })];
}

/** Le M du Tourbillon qui tient le navire, ou du Détroit qu'il traverse, tombe à 0 : l'un le lâche, l'autre ne pèse plus du
 *  jour ; `false` sans l'un ni l'autre. MDG 10 l.238-242 */
export function apaiserLeCourant(get: Get, set: Set): boolean {
  const tenu = get().travelPlan?.sea?.crisis?.kind === 'tourbillon';
  if (!tenu && !detroitTraverse(get)) return false;
  patchSea(get, set, tenu ? { crisis: undefined } : { detroitDuJour: 'apaise' });
  return true;
}

// ── Services PORTUAIRES (#30 — réparation, carénage, Améliorations, construction) ────────────────
// MDG 12 l.110-166 ; MDG 13 l.637-649 ; MDG 15 l.253

/** `minutes` de travaux passent au chantier, et le journal les compte. */
export function passerLesTravaux(get: Get, minutes: number): EntreeDuJournal {
  get().avancerLeTemps(minutes);
  return entreeDeCompte({ flux: 'voyage', quoi: 'travaux', minutes });
}

/** Les jours `jours` du travail `label` du chantier, réparation ou pose : leurs dés tirés à la porte, ils passent
 *  (`passerLesTravaux`). MDG 15 l.253 ; MDG 12 l.232, l.293 */
export function ouvrirLesTravaux(get: Get, set: Set, jours: Formula, label: PlayerText): void {
  const lie = lierLaSuite(get, set, { verbe: 'passerLesTravaux', duree: { tire: 'duree-des-travaux', de: structuredClone(jours) }, label }); // #2097
  if (lie !== MAIN_RENDUE) cloreLesTravaux(get, set, lie);
}

/** Les travaux d'une durée liée passent, au moins un jour. MDG 15 l.253 ; MDG 12 l.232, l.293 */
export function cloreLesTravaux(get: Get, _set: Set, { duree }: Extract<Cloture, { verbe: 'passerLesTravaux' }>): void {
  const jours = Math.max(1, Math.round(valeurLiee(duree, garanti(referentDeScene(get()), 'groupe', 'référent des travaux du chantier'))));
  get().ecrireAuJournal(passerLesTravaux(get, jours * MINUTES_PER_DAY));
}
