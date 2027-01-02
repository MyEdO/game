import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../../data/schemas/dataLabel';
import type { EntreeDuJournal } from '../../engine/journal';
import { entreeSansObjet } from '../../engine/ops/sansObjet';
import { chancesDeReperage, findSeaHazard } from '../../engine/seaPerils';
import { evitementDuPeril } from '../../engine/seaVoyage';
import type { Combatant } from '../../engine/types';
import { garanti } from '../../lib/garanti';
import { pushStep } from '../cascade';
import type { Get, Set } from '../flowTypes';
import type { CascadeStep } from '../pendings/cascade';
import type { BuiltCascadeStep } from '../stepBrand';
import { etapeDEquipage, type CrewStepOpts } from './equipage';
import { noteSeaLine } from './journal';
import { etapesDOrientation } from './orientation';
import { heurterLePeril } from './perils';
import { issueDeCrise, rompreEnMer } from './poursuite';
import { EVITEMENT_DU_PERIL, REPERAGE_DU_PERIL } from './tirages';
import { accueilDuMonde } from '../sequenceOuverte';

type Croisement = { applique: EntreeDuJournal[]; insert?: BuiltCascadeStep[] };

/** Le péril `hazardId` est sur la route du navire (op `perilDeMer`) : la vigie a ses chances de le repérer
 *  (`reperageDuPeril`) ; sans vigie, le navire le heurte. Un modificateur du navire qui l'évite (`navireMod.evite`)
 *  l'écarte. Rend les lignes. MDG 66 l.7-17 ; MDG 79 l.71, l.92 */
export function croiserLePeril(get: Get, set: Set, coque: Combatant, hazardId: string): EntreeDuJournal[] {
  const hazard = garanti(findSeaHazard(hazardId, get().catalogue), hazardId, 'péril en mer');
  const evite = evitementDuPeril(get().vessel?.modificateurs, get().gameTime, hazard.id);
  if (evite) return [entreeSansObjet(coque, { op: 'perilDeMer', peril: hazard.id, evitePar: dataLabel(evite.label) })];
  garanti(get().travelPlan?.sea, hazardId, 'navire en mer');
  const guet = reperageDuPeril(get, hazard.id, 0);
  if (!guet) return heurterLePeril(get, set, coque, hazard.id);
  pushStep(set, guet, accueilDuMonde);
  return [];
}

/** La chance de rang `rang` de repérer le péril `perilId` ; `undefined` passé la dernière, ou sans vigie. MDG 66 l.7-17 */
function reperageDuPeril(get: Get, perilId: string, rang: number): BuiltCascadeStep | undefined {
  const chance = chancesDeReperage(get().catalogue)[rang];
  return chance && etapeDuPeril(get, 'perception', REPERAGE_DU_PERIL, perilId, rang, { difficulty: chance.spot, sense: 'vue', distanceVueM: chance.distanceM });
}

const etapeDuPeril = (get: Get, test: string, kind: typeof REPERAGE_DU_PERIL | typeof EVITEMENT_DU_PERIL, perilId: string, rang: number, opts: CrewStepOpts): BuiltCascadeStep | undefined => {
  const { distanceM } = garanti(chancesDeReperage(get().catalogue)[rang], perilId, 'chance de repérer le péril');
  const etape = etapeDEquipage(get, test, kind, stakeRef('voyage', kind, { values: { distance: distanceM } }, get().catalogue), { ...opts, icon: 'voyage/vague' });
  return etape && { ...etape, meta: { ...etape.meta, perilId, chanceDuPeril: rang } };
};

/** L'issue de la vigie : repéré, le péril s'évite à la barre ; sinon la chance suivante, puis le choc. MDG 66 l.7-17 */
export function jouerLeReperage(get: Get, set: Set, step: CascadeStep): Croisement {
  const { perilId, rang } = perilDeLEtape(step);
  const suite = issueDeCrise(step, get().catalogue).success
    ? etapeDuPeril(get, 'manoeuvre', EVITEMENT_DU_PERIL, perilId, rang, { contexte: 'perilDesEaux', difficulty: garanti(chancesDeReperage(get().catalogue)[rang], perilId, 'chance de repérer le péril').avoid })
    : reperageDuPeril(get, perilId, rang + 1);
  return suite ? { applique: [], insert: [suite] } : apresLePeril(get, set, perilId, true);
}

/** L'issue de la barre : ce que la manœuvre manquée rompt (`rompreEnMer`), puis le péril évité ou heurté. MDG 66 l.7-19 ; MDG 70 l.74 */
export function jouerLEvitement(get: Get, set: Set, step: CascadeStep): Croisement {
  const rompu = rompreEnMer(get, set, step);
  const { applique, ...suite } = apresLePeril(get, set, perilDeLEtape(step).perilId, !issueDeCrise(step, get().catalogue).success);
  return { applique: [...rompu, ...applique], ...suite };
}

const perilDeLEtape = (step: CascadeStep) => ({
  perilId: garanti(step.meta?.perilId, step.id, 'péril'), rang: garanti(step.meta?.chanceDuPeril, step.id, 'rang du péril'),
});

/** Le navire a croisé le péril `perilId`, `heurte` ou non : il a dévié, et son navigateur le remet sur sa route. MDG 66 l.19 */
function apresLePeril(get: Get, set: Set, perilId: string, heurte: boolean): Croisement {
  const coque = garanti(get().travelPlan?.vehicle, perilId, 'navire du voyage');
  const applique = heurte ? heurterLePeril(get, set, coque, perilId) : [];
  noteSeaLine(get, set, applique);
  return { applique, insert: etapesDOrientation(get) };
}
