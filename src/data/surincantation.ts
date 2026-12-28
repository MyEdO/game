import surincantationJson from './surincantation.json';
import { rangeesDe } from './schemas/rangees';
import type * as surincantation from './schemas/defs/magie/surincantation';

/** VDM 02 l.205-215 */
export const SURINCANTATION_VDM = rangeesDe<typeof surincantation>(surincantationJson, 'surincantation');
/** CRB 070 l.81-91 */
export const SURINCANTATION_CRB = rangeesDe<typeof surincantation>(surincantationJson, 'surincantation-crb');
