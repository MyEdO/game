/**
 * LES PROBLÈMES DE VÉHICULE du trajet : leur table, l'allure qu'ils laissent au véhicule et ce qu'ils infligent à ses
 * occupants, pour l'allure forcée (`travelFlow.ts`) et la poursuite (`poursuiteComplexe.ts`). EDOC 07 l.253-286
 */
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { hasCondition } from '../engine/conditions';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { applyOps } from '../engine/ops';
import type { TestDesigne } from '../engine/skills';
import { findTableEntry } from '../engine/tables';
import { vehicleProblemDie } from '../engine/travelTables';
import type { Combatant, Difficulty } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { battleRng } from './battleRng';
import type { TableStepDef } from './cascade';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import type { Get, Set } from './flowTypes';
import type { TravelPlan } from './travelFlow';

const VEHICULE_ENDOMMAGE = 'vehicule-endommage';
const VEHICULE_HORS_D_USAGE = 'vehicule-hors-d-usage';

/** Le véhicule du trajet `plan` ne roule qu'au pas. EDOC 07 l.274 */
export const vehiculeAuPas = (plan: TravelPlan, cat: Catalogue): boolean =>
  !!plan.vehicle && hasCondition(plan.vehicle, VEHICULE_ENDOMMAGE, cat);

/** Le véhicule du trajet `plan` ne se conduit plus. EDOC 07 l.268, l.274 */
export const vehiculeHorsDUsage = (plan: TravelPlan, cat: Catalogue): boolean =>
  !!plan.vehicle && hasCondition(plan.vehicle, VEHICULE_HORS_D_USAGE, cat);

/** L'id de la table des Problèmes de véhicule. EDOC 07 l.259-264 */
export const PROBLEMES_DE_VEHICULE = 'problemes-vehicule';

/** La table tirable des Problèmes de véhicule du catalogue lu. EDOC 07 l.259-264 */
export const tableDesProblemes = memoParIdentite((cat: Catalogue) => {
  const rangees = collectionDuCatalogue('problemesVehicule', cat);
  return new Map<string, TableStepDef>(rangees.length ? [[PROBLEMES_DE_VEHICULE, {
    label: t('step.problemeDeVehicule'), die: vehicleProblemDie(cat),
    rows: rangees.map(({ id, min, max }) => ({ id, min, max })),
    lines: (die) => [dataLabel(findTableEntry(rangees, die).label)],
  }]] : []);
});

/** Ce que teste le conducteur d'un attelage forcé. EDOC 07 l.229 */
export const CONDUITE_D_ATTELAGE = { skill: { id: 'conduite-d-attelage' } } as const satisfies TestDesigne;
/** La Difficulté de la reprise de contrôle d'un attelage incontrôlable. EDOC 07 l.284 */
export const DIFFICULTE_DE_REPRISE: Difficulty = 'intermediaire';

/** La rangée `id` des Problèmes de véhicule, et l'entrée qui dit que le véhicule du trajet la subit. */
function problemeDuVehicule(get: Get, id: string) {
  const cat = get().catalogue;
  const vehicule = garanti(get().travelPlan?.vehicle, id, 'véhicule du trajet');
  const rangee = garanti(entreeDe('problemesVehicule', id, cat), id, 'Problème de véhicule');
  const entree = entreeDeDonnee({ category: 'problemesVehicule', id }, { nature: 'problemeDeVehicule', vehicule: nomDe(vehicule) });
  return { vehicule, rangee, entree };
}

/** Ce que la rangée tirée `id` fait d'un véhicule lancé plus vite que la marche, ou `auPas` : la rangée qu'il subit, sauf
 *  `aMaitriser` quand un Test de Conduite l'en garde, et les entrées `dites` avant elle. EDOC 07 l.274-286 */
export function suiteDuProbleme(get: Get, id: string, auPas = false): { subie: string; aMaitriser: boolean; dites: EntreeDuJournal[] } {
  const { rangee, entree } = problemeDuVehicule(get, id);
  const pire = auPas ? rangee.nonMaitriseAuPas : rangee.nonMaitrise ?? rangee.plusViteQueLaMarche;
  return { subie: pire ?? rangee.id, aMaitriser: rangee.nonMaitrise !== undefined, dites: pire ? [entree] : [] };
}

/** Le véhicule du trajet et ses `occupants` subissent la rangée `id`, dite après `avant`. EDOC 07 l.266-286 */
export function infligerLeProbleme(get: Get, set: Set, id: string, occupants: readonly Combatant[], avant: readonly EntreeDuJournal[]): EntreeDuJournal[] {
  const { vehicule, rangee, entree } = problemeDuVehicule(get, id);
  const ctx = { idNeuf: get().forgerUnId, rng: battleRng(), auteurId: null, catalogue: get().catalogue, label: rangee.label };
  const lignes = [...avant, entree, ...applyOps(vehicule, rangee.vehicleOps ?? [], ctx)];
  for (const h of rangee.occupantOps ? occupants : []) lignes.push(...applyOps(h, rangee.occupantOps ?? [], { ...ctx, ...crochetsDeBlessure(get, set) }));
  set({ party: [...get().party], travelPlan: { ...get().travelPlan! } });
  return lignes;
}

/** Le groupe finit à pied le trajet d'un véhicule qui ne se conduit plus. EDOC 07 l.268, l.274 */
export function finirAPied(get: Get, set: Set): void {
  const plan = get().travelPlan;
  if (plan && vehiculeHorsDUsage(plan, get().catalogue)) set({ travelPlan: { ...plan, mode: 'pied', allure: undefined } });
}
