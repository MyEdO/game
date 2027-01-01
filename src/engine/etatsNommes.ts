import type { IdsParEspace } from '../data/schemas/_ids.generated';

/** Les ids STABLES des États que le moteur nomme, typés par l'espace `etats.json` de `IdsParEspace` : un id hors
 *  catalogue ne compile pas. `ConditionInstance.id` reste ouvert à tout État du catalogue. LDB 16 */
export const COND = {
  assourdi: 'assourdi', aTerre: 'a-terre', aveugle: 'aveugle', brise: 'brise',
  empetre: 'empetre', empoisonne: 'empoisonne', enFlammes: 'en-flammes', extenue: 'extenue',
  hemorragique: 'hemorragique', inconscient: 'inconscient', sonne: 'sonne', surpris: 'surpris',
} as const satisfies Record<string, IdsParEspace['etats.json']>;
