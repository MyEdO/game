/** LE TEST DE LA RAME FORCÉE, à l'aube d'une journée de descente. CRB 032 l.69 */
import { t } from '../i18n';
import { testDeRegle } from '../engine/reglesChiffrees';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { Get } from './flowTypes';
import { mouvementForceALaRame, rameAForcer } from './propulsionDeRiviere';
import { monoStep} from './rollSeam';
import { conditionsTenues } from './soldeDuJet';
import type { BuiltCascadeStep } from './stepBrand';
import { composeRollLabel } from './libellesDeJet';
import type { GroupeDuTest } from './jetDeGroupe';

export const RAME_FORCEE = 'fleuve-forcer-la-rame';

/** Le Test du rameur du jour quand le départ a commandé de forcer la rame : `undefined` sans cet ordre, sans la règle ou sans
 *  avirons ; `groupe` désigne qui rame. CRB 032 l.69 */
export function etapeDeLaRameForcee(get: Get, groupe: () => GroupeDuTest): BuiltCascadeStep | undefined {
  const { travelPlan, catalogue } = get();
  const force = mouvementForceALaRame(catalogue);
  if (!travelPlan?.river?.rameForcee || !force || !rameAForcer(travelPlan.vehicle, catalogue)) return undefined;
  const { difficulty, skill } = testDeRegle('forcer-la-rame', 'forcer', catalogue);
  return monoStep({
    id: RAME_FORCEE, kind: RAME_FORCEE, icon: 'voyage/barge',
    label: composeRollLabel(undefined, t('sv.forcePace'), { skill }, catalogue),
    difficulty, groupe: groupe(), test: { skill }, ligne: { whenHolds: conditionsTenues(get()) },
    stake: stakeRef('voyage', RAME_FORCEE, { values: { reussite: force.reussite, stupefiante: force.stupefiante, condition: refLabel('etats', force.etat, undefined, catalogue) } }, catalogue),
  }, catalogue);
}
